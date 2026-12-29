importScripts('account-service.js');
importScripts('group-service.js');
importScripts('cloud-groups.js');
importScripts('personal-sync.js');
// Margin v0.3.2 correction preview. Local-first: Chrome bookmarks are pointers, annotations are stored separately.
const STORE_KEY = 'margin.highlights.v1'; // Preserve the v0.2.2 data format.
const FOLDER_TITLE = 'Margin — Highlighted Pages';
const TRASH_KEY = 'margin.trash.v1';
const FOLDERS_KEY = 'margin.folders.v1';
const SETTINGS_KEY = 'margin.settings.v1';
importScripts('toolbar.js');
const FOLDER_TRASH_KEY = 'margin.deletedFolders.v1';
const SITE_TRASH_KEY = 'margin.lastDeletedSite.v1';
let writeQueue = Promise.resolve();
function queueWrite(work) { const pending = writeQueue.then(work); writeQueue = pending.catch(() => {}); return pending; }
function isWebUrl(url) { try { return ['http:', 'https:'].includes(new URL(url).protocol) && url.length < 8192; } catch { return false; } }
async function getAll() { const data = await chrome.storage.local.get(STORE_KEY); return Array.isArray(data[STORE_KEY]) ? data[STORE_KEY] : []; }
async function bookmark(url, title) {
  if (!isWebUrl(url)) return;
  const existing = await chrome.bookmarks.search({url});
  if (existing.some(item => item.url === url)) return;
  const folders = await chrome.bookmarks.search({title:FOLDER_TITLE});
  let folder = folders.find(item => !item.url && item.title === FOLDER_TITLE);
  if (!folder) folder = await chrome.bookmarks.create({title:FOLDER_TITLE});
  await chrome.bookmarks.create({parentId:folder.id,title:String(title||url).slice(0,180),url});
}
const MAX_NOTE_CHARS = 10000;
const validColor = (color) => ['yellow','pink','blue','lavender'].includes(color) ? color : 'yellow';
const plainString = (value,max=200) => typeof value==='string' ? value.slice(0,max) : '';
function cleanSectionState(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const result = {};
  for (const field of ['key','heading','panelId','panelSelector','controlLabel','controlSelector','tabLabel','hash','sectionLabel','containerSelector']) {
    if (typeof raw[field] === 'string') result[field] = raw[field].slice(0,field==='key'?300:240);
  }
  return Object.keys(result).length ? result : null;
}
function cleanPdfAnchor(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const page = Math.max(1,Math.min(200000,Math.trunc(Number(raw.page)||1)));
  const clean = {page};
  for (const field of ['documentHash','prefix','suffix']) clean[field]=plainString(raw[field],field==='documentHash'?128:100);
  for (const field of ['startSpan','endSpan','startOffset','endOffset']) {
    const value=Number(raw[field]);
    if (Number.isSafeInteger(value) && value>=0 && value<1e7) clean[field]=value;
  }
  return clean;
}
const validSignature = h => `${h.url}\u0000${h.sectionState?.key||''}\u0000${h.pdfAnchor?.page||''}\u0000${h.startOffset}\u0000${h.quote}\u0000${validColor(h.color)}`;

async function save(payload) {
  if (!payload || !isWebUrl(payload.url) || typeof payload.quote !== 'string') throw Error('Invalid webpage or selection.');
  if (!payload.quote.trim() || payload.quote.length > 3000) throw Error('Select up to 3,000 characters.');
  const all = await getAll();
  // Re-selecting a nearly identical passage in the SAME color should improve
  // that saved highlight, not create a second annotation. Different colors are
  // intentionally independent (two color layers can share the same passage).
  // Use source-relative character offsets, not arbitrary matching quote text,
  // so repeated phrases elsewhere on the page remain separate highlights.
  const sameContext = h => h.url === payload.url &&
    (h.sourceType || 'web') === (payload.sourceType === 'pdf' ? 'pdf' : 'web') &&
    (h.sectionState?.key || '') === (payload.sectionState?.key || '') &&
    (h.pdfAnchor?.page || '') === (payload.pdfAnchor?.page || '') &&
    validColor(h.color) === validColor(payload.color);
  const overlap = h => {
    if (!Number.isInteger(h.startOffset) || h.startOffset < 0 ||
        !Number.isInteger(payload.startOffset) || payload.startOffset < 0) return 0;
    const left=Math.max(h.startOffset,payload.startOffset);
    const right=Math.min(h.startOffset+h.quote.length,payload.startOffset+payload.quote.length);
    return Math.max(0,right-left);
  };
  const previous = all.find(h => sameContext(h) && (
    validSignature(h) === validSignature(payload) ||
    overlap(h) >= Math.max(1,Math.min(h.quote.length,payload.quote.length)*0.65)
  ));
  if (previous) {
    // Exact re-save is a no-op. Broader or corrected selections replace the
    // old anchor in-place; ID and folder memberships are stable.
    if(previous.quote===payload.quote && previous.startOffset===payload.startOffset)
      return {alreadySaved:true,highlight:previous};
    const next={...previous,
      quote:payload.quote,prefix:plainString(payload.prefix,70),suffix:plainString(payload.suffix,70),
      startPath:cleanPath(payload.startPath),endPath:cleanPath(payload.endPath),
      startOffset:payload.startOffset,
      startNodeOffset:Number.isInteger(payload.startNodeOffset)?payload.startNodeOffset:0,
      endNodeOffset:Number.isInteger(payload.endNodeOffset)?payload.endNodeOffset:0,
      section:plainString(payload.section,160),sectionState:cleanSectionState(payload.sectionState),
      pdfAnchor:cleanPdfAnchor(payload.pdfAnchor),color:validColor(payload.color)};
    await chrome.storage.local.set({[STORE_KEY]:all.map(h=>h.id===previous.id?next:h)});
    return {alreadySaved:false,updated:true,highlight:next};
  }
  const h = {
    id:crypto.randomUUID(),url:payload.url,title:String(payload.title||payload.url).slice(0,250),
    quote:payload.quote,prefix:String(payload.prefix||'').slice(-70),suffix:String(payload.suffix||'').slice(0,70),
    startPath:cleanPath(payload.startPath),
    endPath:cleanPath(payload.endPath),
    startOffset:Number.isInteger(payload.startOffset)?payload.startOffset:-1,
    startNodeOffset:Number.isInteger(payload.startNodeOffset)?payload.startNodeOffset:0,
    endNodeOffset:Number.isInteger(payload.endNodeOffset)?payload.endNodeOffset:0,
    savedAt:Date.now(),color:validColor(payload.color),section:plainString(payload.section,160),
    sectionState:cleanSectionState(payload.sectionState),sourceType:payload.sourceType==='pdf'?'pdf':'web',
    pdfAnchor:cleanPdfAnchor(payload.pdfAnchor)
  };
  await chrome.storage.local.set({[STORE_KEY]:[...all,h]});
  let bookmarkWarning = null;
  try { await bookmark(payload.url,payload.title); } catch (error) {
    bookmarkWarning = 'Passage saved, but Chrome could not create its bookmark: '+(error?.message || 'Unknown error');
  }
  return {alreadySaved:false,highlight:h,bookmarkWarning};
}
async function update(id, fields) {
  const all = await getAll(); const match = all.find(h=>h.id===id);
  if (!match) throw Error('Highlight not found.');
  if (Object.hasOwn(fields||{},'color')) match.color = validColor(fields.color);
  if (Object.hasOwn(fields||{},'note')) {
    if (typeof fields.note !== 'string' || fields.note.length > MAX_NOTE_CHARS)
      throw Error('A note must be plain text of 10,000 characters or fewer.');
    if ((match.note || '') !== fields.note) {
      match.note = fields.note;
      match.noteUpdatedAt = Date.now();
    }
  }
  await chrome.storage.local.set({[STORE_KEY]:all});
  return {highlight:match};
}
async function remove(id) {
  const all = await getAll(); const match=all.find(h=>h.id===id);
  if (!match) return {deleted:false};
  // Remove and record the undo entry in one storage operation; a failed write
  // must not discard an annotation without keeping its recovery copy.
  const data = await chrome.storage.local.get(TRASH_KEY);
  const trashed = Array.isArray(data[TRASH_KEY])?data[TRASH_KEY]:[];
  await chrome.storage.local.set({
    [STORE_KEY]:all.filter(h=>h.id!==id),
    [TRASH_KEY]:[...trashed.filter(h=>h.id!==id),{...match,removedAt:Date.now()}].slice(-50)
  });
  return {deleted:true};
}
async function restore(id) {
  const data=await chrome.storage.local.get(TRASH_KEY);
  const trash=Array.isArray(data[TRASH_KEY])?data[TRASH_KEY]:[];
  const match=trash.find(h=>h.id===id);
  if (!match) throw Error('The deleted highlight is no longer in local undo history.');
  const all=await getAll();
  const {removedAt,...restored}=match;
  await chrome.storage.local.set({[STORE_KEY]:all.some(h=>h.id===id)?all:[...all,restored], [TRASH_KEY]:trash.filter(h=>h.id!==id)});
  return {restored:true};
}
const LABEL_KEY = 'margin.labels.v1';
const URL_MAX = 8192;
function cleanPath(path) {
  return Array.isArray(path) && path.length <= 100 && path.every(n=>Number.isInteger(n) && n>=0 && n<100000)
    ? path : [];
}
function cleanLabels(raw) {
  const out = Object.create(null);
  if (!raw || typeof raw!=='object' || Array.isArray(raw)) return out;
  for (const [key,value] of Object.entries(raw)) {
    if (!/^[sa]:https?:|^s:[^\s]{1,180}$/.test(key) || key.length>8300 ||
        typeof value!=='string' || value.length>80) continue;
    if (value.trim()) out[key]=value.trim();
  }
  return out;
}
function cleanImportEntry(h) {
  if (!h || typeof h.id !== 'string' || h.id.length>128 || !h.id ||
      !isWebUrl(h.url) || typeof h.quote !== 'string' || !h.quote.trim() || h.quote.length>3000) return null;
  return {
    id:h.id, url:h.url, title:String(h.title||h.url).slice(0,250), quote:h.quote,
    prefix:String(h.prefix||'').slice(-70), suffix:String(h.suffix||'').slice(0,70),
    startPath:cleanPath(h.startPath), endPath:cleanPath(h.endPath),
    startOffset:Number.isInteger(h.startOffset)?h.startOffset:-1,
    startNodeOffset:Number.isInteger(h.startNodeOffset)?h.startNodeOffset:0,
    endNodeOffset:Number.isInteger(h.endNodeOffset)?h.endNodeOffset:0,
    savedAt:Number.isFinite(h.savedAt)?h.savedAt:Date.now(),color:validColor(h.color),
    section:plainString(h.section,160),
    note:plainString(h.note,MAX_NOTE_CHARS),noteUpdatedAt:Number.isFinite(h.noteUpdatedAt)?h.noteUpdatedAt:0,
    sectionState:cleanSectionState(h.sectionState),sourceType:h.sourceType==='pdf'?'pdf':'web',
    pdfAnchor:cleanPdfAnchor(h.pdfAnchor)
  };
}
async function importBackup(backup) {
  if (!backup || backup.format!=='margin-local-v1' || !Array.isArray(backup.highlights) || backup.highlights.length>20000)
    throw Error('Invalid or oversized Margin backup.');
  const existing=await getAll(), ids=new Set(existing.map(h=>h.id));
  const existingById=new Map(existing.map(h=>[h.id,h]));
  const locations=new Set(existing.map(validSignature));
  const incoming=[];const idRemap=new Map();
  const existingBySig=new Map(existing.map(h=>[validSignature(h),h.id]));
  for (const raw of backup.highlights) {
    const h=cleanImportEntry(raw);
    if (!h) continue;
    const signature=validSignature(h);
    if (locations.has(signature)) {
      const retainedId=existingBySig.get(signature);
      idRemap.set(h.id,retainedId);
      // Importing a backup must not silently discard commentary just because
      // the quote and its anchor are already in this library.
      const retained=existingById.get(retainedId);
      if (retained && !retained.note && h.note) {
        retained.note=h.note;
        retained.noteUpdatedAt=h.noteUpdatedAt || Date.now();
      }
      continue;
    }
    if (ids.has(h.id)) { const old=h.id;h.id=crypto.randomUUID();idRemap.set(old,h.id); }
    incoming.push(h);ids.add(h.id);locations.add(signature);existingBySig.set(signature,h.id);
  }
  const labelsData=await chrome.storage.local.get(LABEL_KEY);
  const previousLabels=cleanLabels(labelsData[LABEL_KEY]);
  const labels={...cleanLabels(backup.labels),...previousLabels};
  // Serialized with SAVE, DELETE, RESTORE, and SET_LABEL to avoid stale reads.
  // If storage runs out of space, this throws before any replacement is committed.
  const existingFolders=await getFolders();
  const backupFolders=Array.isArray(backup.folders)?backup.folders:[];
  const folderIds=new Set(existingFolders.map(f=>f.id));
  const folders=[...existingFolders];
  for(const raw of backupFolders.slice(0,1000)) {
    const f=cleanFolder(raw);
    if(!f)continue;
    const mappedIds=[...new Set(f.highlightIds.map(id=>idRemap.get(id)||id))].filter(id=>ids.has(id));
    if(folderIds.has(f.id)) {
      const original=folders.find(x=>x.id===f.id);
      if(original) original.highlightIds=[...new Set([...original.highlightIds,...mappedIds])];
    } else {f.highlightIds=mappedIds;folders.push(f);folderIds.add(f.id);}
  }
  // Backups can preserve local Groups without pushing any of their content online.
  const previousGroups=await MarginGroups.list();
  const groupMap=new Map(previousGroups.map(g=>[g.id,g]));
  for(const raw of (Array.isArray(backup.groups)?backup.groups:[]).slice(0,100)){
    const group=MarginGroups.cleanGroup(raw);if(!group)continue;
    const old=groupMap.get(group.id);
    if(!old){groupMap.set(group.id,group);continue;}
    const ids=new Set(old.items.map(e=>e.id));
    for(const entry of group.items){if(!ids.has(entry.id)&&old.items.length<2000){old.items.push(entry);ids.add(entry.id);}}
  }
  await chrome.storage.local.set({[STORE_KEY]:[...existing,...incoming],[LABEL_KEY]:labels,
    [FOLDERS_KEY]:folders,'margin.groups.v1':[...groupMap.values()]});
  let bookmarkFailures=0;
  const unique=new Map(incoming.map(h=>[h.url,h.title]));
  for (const [url,title] of unique) { try {await bookmark(url,title);} catch {bookmarkFailures++;} }
  return {added:incoming.length,skipped:backup.highlights.length-incoming.length,bookmarkFailures};
}
function cleanFolder(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const title=plainString(raw.title,80).trim();
  if(!title || !/^[a-zA-Z0-9-]{8,128}$/.test(raw.id||''))return null;
  return {id:raw.id,title,createdAt:Number.isFinite(raw.createdAt)?raw.createdAt:Date.now(),
    updatedAt:Number.isFinite(raw.updatedAt)?raw.updatedAt:Date.now(),
    highlightIds:[...new Set(Array.isArray(raw.highlightIds)?raw.highlightIds.filter(id=>typeof id==='string'&&id.length<=128):[])].slice(0,20000)};
}

// Browser bookmark records are intentionally independent of Margin's source groups.
// A website-group deletion removes saved highlights, never native Chrome bookmarks.
function siteDomain(url) {
  try { return new URL(url).hostname.replace(/^www\./,''); } catch { return ''; }
}
async function deleteSite(site) {
  if (typeof site !== 'string' || !site || site.length > 255) throw Error('Invalid website group.');
  const all = await getAll();
  const deleted = all.filter(h => siteDomain(h.url) === site);
  if (!deleted.length) throw Error('No saved highlights remain in this website group.');
  // The complete recovery snapshot is written atomically with the deletion.
  // If it cannot fit in local storage, the operation fails without deleting data.
  const snapshot = {token:crypto.randomUUID(),site,removedAt:Date.now(),highlights:deleted};
  await chrome.storage.local.set({
    [STORE_KEY]:all.filter(h => siteDomain(h.url) !== site),
    [SITE_TRASH_KEY]:snapshot
  });
  return {deleted:true,count:deleted.length,token:snapshot.token};
}
async function restoreSite(token) {
  const data=await chrome.storage.local.get(SITE_TRASH_KEY);
  const snapshot=data[SITE_TRASH_KEY];
  if (!snapshot || typeof snapshot.token !== 'string' ||
      (token && token !== snapshot.token) || !Array.isArray(snapshot.highlights))
    throw Error('The most recent deleted website group is no longer available for Undo.');
  const all=await getAll();
  const ids=new Set(all.map(h=>h.id));
  const signatures=new Set(all.map(validSignature));
  const restored=[];
  for (const h of snapshot.highlights) {
    if (!h || !isWebUrl(h.url) || siteDomain(h.url) !== snapshot.site ||
        typeof h.id !== 'string' || ids.has(h.id) || signatures.has(validSignature(h))) continue;
    restored.push(h); ids.add(h.id); signatures.add(validSignature(h));
  }
  await chrome.storage.local.set({
    [STORE_KEY]:[...all,...restored],
    [SITE_TRASH_KEY]:null
  });
  return {restored:restored.length,site:snapshot.site};
}
async function getFolders() {
  const data=await chrome.storage.local.get(FOLDERS_KEY);
  return Array.isArray(data[FOLDERS_KEY])?data[FOLDERS_KEY].map(cleanFolder).filter(Boolean):[];
}
async function folderAction(action,payload) {
  const folders=await getFolders();
  if(action==='create') {
    const title=plainString(payload?.title,80).trim();
    if (!title)throw Error('Enter a folder name.');
    if(folders.length>=1000)throw Error('Folder limit reached.');
    const folder={id:crypto.randomUUID(),title,createdAt:Date.now(),updatedAt:Date.now(),highlightIds:[]};
    folders.push(folder);await chrome.storage.local.set({[FOLDERS_KEY]:folders});return {folder};
  }
  if (action === 'restore') {
    const data=await chrome.storage.local.get(FOLDER_TRASH_KEY);
    const trash=Array.isArray(data[FOLDER_TRASH_KEY])?data[FOLDER_TRASH_KEY]:[];
    const item=trash.find(x=>x?.folder?.id===payload?.id);
    const recovered=cleanFolder(item?.folder);
    if(!recovered)throw Error('Deleted folder not found in recovery history.');
    if(folders.some(f=>f.id===recovered.id))throw Error('A folder with this ID already exists.');
    await chrome.storage.local.set({
      [FOLDERS_KEY]:[...folders,recovered],
      [FOLDER_TRASH_KEY]:trash.filter(x=>x?.folder?.id!==recovered.id)
    });
    return {restored:true,folder:recovered};
  }
  const folder=folders.find(f=>f.id===payload?.id);
  if(!folder)throw Error('Folder not found.');
  if(action==='rename'){
    const title=plainString(payload?.title,80).trim();if(!title)throw Error('Folder name required.');
    folder.title=title;folder.updatedAt=Date.now();
  } else if(action==='delete'){
    // Preserve name, ID, timestamps and every membership, even if a highlight
    // is temporarily deleted. Deleting a folder never deletes highlights.
    const data=await chrome.storage.local.get(FOLDER_TRASH_KEY);
    const existing=Array.isArray(data[FOLDER_TRASH_KEY])?data[FOLDER_TRASH_KEY]:[];
    const trash=[...existing.filter(x=>x?.folder?.id!==folder.id),
      {folder,removedAt:Date.now()}].slice(-20);
    await chrome.storage.local.set({
      [FOLDERS_KEY]:folders.filter(f=>f.id!==folder.id),
      [FOLDER_TRASH_KEY]:trash
    });
    return {deleted:true,folderId:folder.id};
  } else if(action==='add'||action==='remove') {
    const id=plainString(payload?.highlightId,128);
    if(!id)throw Error('Choose a highlight.');
    if(action==='add' && !(await getAll()).some(h=>h.id===id)) throw Error('Highlight was deleted.');
    folder.highlightIds=action==='add'?[...new Set([...folder.highlightIds,id])]:folder.highlightIds.filter(h=>h!==id);
    folder.updatedAt=Date.now();
  } else throw Error('Unsupported folder action.');
  await chrome.storage.local.set({[FOLDERS_KEY]:folders});return {folder};
}
function cleanSettings(raw) {
  const value=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
  const select=(field,options,fallback) => options.includes(value[field])?value[field]:fallback;
  return {
    theme:select('theme',['system','light','dark'],'system'),
    font:select('font',['system','serif','mono','inter'],'system'),
    density:select('density',['default','compact','spacious'],'default'),
    sidebarPosition:select('sidebarPosition',['right','left'],'right'),
    accent:select('accent',['neutral','slate','warm'],'neutral'),
    customCss:plainString(value.customCss,12000)
  };
}
async function setSettings(patch) {
  const data=await chrome.storage.local.get(SETTINGS_KEY);
  const old=cleanSettings(data[SETTINGS_KEY]);
  const candidate=cleanSettings({...old,...(patch||{})});
  // CSS network features can disclose user browsing data; reject them in the local-only studio.
  if (/\b(?:@import|url\s*\(|expression\s*\(|@font-face)\b/i.test(candidate.customCss)) throw Error('External resources and imported CSS are disabled.');
  await chrome.storage.local.set({[SETTINGS_KEY]:candidate});return {settings:candidate};
}
// Check the actual vendored PDF.js assets before letting Chrome intercept PDFs.
// This prevents a missing/partial dependency from trapping every PDF in fallback.
const PDF_RUNTIME_MIN_BYTES = 100_000;
let pdfRuntimeCache = null;
async function pdfRuntimeStatus(force = false) {
  if (!force && pdfRuntimeCache && Date.now()-pdfRuntimeCache.at < 5000) return pdfRuntimeCache.result;
  const files = {};
  for (const name of ['pdf.mjs','pdf.worker.mjs']) {
    let size=0, status='missing';
    try {
      const response=await fetch(chrome.runtime.getURL('pdf-viewer/'+name),{cache:'no-store'});
      if(response.ok) {
        size=(await response.arrayBuffer()).byteLength;
        status=size>=PDF_RUNTIME_MIN_BYTES?'ok':'incomplete';
      }
    } catch { status='missing'; }
    files[name]={status,size};
  }
  const ready=Object.values(files).every(file=>file.status==='ok');
  const missing=Object.entries(files).filter(([,file])=>file.status!=='ok').map(([name])=>name);
  const result={ready,files,missing,message:ready?'PDF.js engine and worker are bundled.':
    'PDF.js runtime is missing or incomplete: '+missing.join(', ')+'. Reinstall the complete Margin extension ZIP.'};
  pdfRuntimeCache={at:Date.now(),result};
  return result;
}
function reportPdfSetupFailure(message) {
  if (typeof marginDiagnosticRecord==='function')
    marginDiagnosticRecord({kind:'operation-failed',operation:'pdf-runtime-preflight',
      name:'MissingPdfRuntime',message},'background').catch(()=>{});
}
async function pdfOption(message) {
  if(!chrome.mimeHandler?.getMimeHandlerOptions) {
    return {supported:false,runtime:{ready:false,message:'Chrome 151+ is required for automatic PDF handling.'}};
  }
  const runtime=await pdfRuntimeStatus(message?.enabled===true);
  const mime='application/pdf';
  let options=await chrome.mimeHandler.getMimeHandlerOptions(mime);
  if(!runtime.ready) {
    // An older build may have opted in. Disable before it can intercept further PDFs.
    if(options.enabled!==false) {
      await chrome.mimeHandler.setMimeHandlerOptions(mime,{enabled:false});
      options=await chrome.mimeHandler.getMimeHandlerOptions(mime);
      await chrome.storage.local.set({'margin.pdf.optIn.v1':false});
    }
    if(message?.enabled===true) reportPdfSetupFailure(runtime.message);
    if(message?.enabled===true) throw Error(runtime.message);
    return {supported:true,options,runtime};
  }
  if(message?.enabled!==undefined) {
    const enabled=!!message.enabled;
    await chrome.mimeHandler.setMimeHandlerOptions(mime,{enabled});
    await chrome.storage.local.set({'margin.pdf.optIn.v1':enabled});
    options=await chrome.mimeHandler.getMimeHandlerOptions(mime);
  }
  return {supported:true,options,runtime};
}

async function setLabel(key,value) {
  if (typeof key!=='string' || key.length>8300 ||
     !(key.startsWith('s:') || key.startsWith('a:')) ||
     typeof value!=='string' || value.length>80) throw Error('Invalid source label.');
  const data=await chrome.storage.local.get(LABEL_KEY);
  const labels=cleanLabels(data[LABEL_KEY]);
  if (value.trim()) labels[key]=value.trim(); else delete labels[key];
  await chrome.storage.local.set({[LABEL_KEY]:labels});
  return {updated:true};
}
async function open(id) {
  const item=(await getAll()).find(h=>h.id===id);
  if (!item) throw Error('Highlight not found.');
  if (!isWebUrl(item.url)) throw Error('This source cannot be opened.');
  // Establish the pending destination BEFORE the source page begins loading.
  // Creating the final URL first could allow MARGIN_READY to beat the session write.
  const tab=await chrome.tabs.create({url:'about:blank',active:true});
  if (tab.id==null) throw Error('Chrome did not return a tab ID.');
  const key=`margin.jump.${tab.id}`;
  try {
    await chrome.storage.session.set({[key]:{id,at:Date.now()}});
    await chrome.tabs.update(tab.id,{url:item.url});
  } catch (error) {
    await chrome.storage.session.remove(key).catch(()=>{});
    throw error;
  }
  return {opened:true};
}
function sameNavigationTarget(a,b) {
  if (!isWebUrl(a) || !isWebUrl(b)) return false;
  try {
    const x=new URL(a),y=new URL(b);
    return x.origin===y.origin && x.pathname===y.pathname && x.search===y.search;
  } catch {return false;}
}
async function ready(sender) {
  if (sender.tab?.id==null) return {};
  const key=`margin.jump.${sender.tab.id}`;
  const data=(await chrome.storage.session.get(key))[key];
  if (!data) return {};
  if (!Number.isFinite(data.at) || Date.now()-data.at>=45000) {
    await chrome.storage.session.remove(key);return {};
  }
  const h=(await getAll()).find(item=>item.id===data.id);
  if (!h) {await chrome.storage.session.remove(key);return {};}
  // Don't let an intermediate redirect, a wrong tab document or unrelated
  // loaded website consume the pending jump before the real destination opens.
  const matches=sameNavigationTarget(sender.tab.url||'',h.url) ||
    sameNavigationTarget(sender.url||'',h.url) ||
    (h.sourceType==='pdf' && typeof sender.url==='string' &&
      sender.url.startsWith(chrome.runtime.getURL('pdf-viewer/viewer.html')));
  if (!matches) return {};
  await chrome.storage.session.remove(key);
  return {highlightId:data.id};
}
// A text-only experimental reader must not silently become the default for all PDFs.
// The user can explicitly enable it in Tools; the preference then remains theirs.
if (chrome.runtime.onInstalled?.addListener) {
  chrome.runtime.onInstalled.addListener(async ({reason}) => {
    if (reason!=='install' && reason!=='update') return;
    if (!chrome.mimeHandler?.setMimeHandlerOptions) return;
    const prefKey='margin.pdf.optIn.v1';
    try {
      const data=await chrome.storage.local.get(prefKey);
      const runtime=await pdfRuntimeStatus(true);
      if (data[prefKey]!==true || !runtime.ready) {
        await chrome.mimeHandler.setMimeHandlerOptions('application/pdf',{enabled:false});
        if (!runtime.ready) {
          await chrome.storage.local.set({[prefKey]:false});
          reportPdfSetupFailure(runtime.message);
        }
      }
    } catch(error) {console.warn('Margin: PDF opt-in setup unavailable',error);}
  });
}

chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  if (!message || !String(message.type||'').startsWith('MARGIN_')) return false;
  if (String(message.type||'').startsWith('MARGIN_ACCOUNT_')) {
    // Never expose account session operations to webpage content scripts.
    if (!sender.url?.startsWith(chrome.runtime.getURL(''))) { reply({ok:false,error:'Account commands are available only from Margin pages.'});return false; }
    MarginAccount.handle(message).then(data=>reply({ok:true,...data}),error=>reply({ok:false,error:error.message||'Account error'}));
    return true;
  }
  if (message.type==='MARGIN_GROUP_LOCAL') {
    // Group operations are private extension-page commands, never exposed to content scripts.
    if (!sender.url?.startsWith(chrome.runtime.getURL(''))) {
      reply({ok:false,error:'Group commands require a Margin extension page.'});return false;
    }
    const action=message.action;
    const readOnly=action==='list'||action==='export';
    const job=readOnly?MarginGroups.handle(message,getAll):queueWrite(()=>MarginGroups.handle(message,getAll));
    Promise.resolve(job).then(result=>reply({ok:true,...result}),error=>reply({ok:false,error:error.message||'Group error'}));
    return true;
  }
  if (message.type==='MARGIN_GROUP_CLOUD') {
    if (!sender.url?.startsWith(chrome.runtime.getURL(''))) {
      reply({ok:false,error:'Group commands require a Margin extension page.'});return false;
    }
    MarginCloudGroups.handle(message).then(result=>reply({ok:true,...result}),error=>
      reply({ok:false,error:error.message||'Shared Group request failed.'}));
    return true;
  }
  if (message.type==='MARGIN_SYNC') {
    if (!sender.url?.startsWith(chrome.runtime.getURL(''))) {
      reply({ok:false,error:'Sync is only available from Margin pages.'});return false;
    }
    const job=(async()=>{
      const remote=await MarginPersonalSync.rpc('pull');
      if(remote.backup){
        await queueWrite(()=>importBackup(remote.backup));
      }
      const data=await chrome.storage.local.get([STORE_KEY,LABEL_KEY,FOLDERS_KEY,'margin.groups.v1']);
      const backup={format:'margin-local-v1',exportedAt:new Date().toISOString(),
        highlights:data[STORE_KEY]||[],labels:data[LABEL_KEY]||{},
        folders:data[FOLDERS_KEY]||[],groups:data['margin.groups.v1']||[]};
      const uploaded=await MarginPersonalSync.rpc('push',{
        expectedRevision:Number(remote.revision)||0,backup});
      return {revision:uploaded.revision,restored:remote.backup?.highlights?.length||0};
    })();
    job.then(r=>reply({ok:true,...r}),e=>reply({ok:false,error:e.message||'Sync failed'}));
    return true;
  }
  let job;
  switch(message.type) {
    case 'MARGIN_SAVE':job=queueWrite(()=>save(message.payload));break;
    case 'MARGIN_UPDATE':job=queueWrite(()=>update(message.id,message.fields));break;
    case 'MARGIN_DELETE':job=queueWrite(()=>remove(message.id));break;
    case 'MARGIN_DELETE_SITE':job=queueWrite(()=>deleteSite(message.site));break;
    case 'MARGIN_RESTORE_SITE':job=queueWrite(()=>restoreSite(message.token));break;
    case 'MARGIN_RESTORE':job=queueWrite(()=>restore(message.id));break;
    case 'MARGIN_IMPORT':job=queueWrite(()=>importBackup(message.backup));break;
    case 'MARGIN_SET_LABEL':job=queueWrite(()=>setLabel(message.key,message.value));break;
    case 'MARGIN_FOLDER':job=queueWrite(()=>folderAction(message.action,message.payload));break;
    case 'MARGIN_SETTINGS':job=queueWrite(()=>setSettings(message.patch));break;
    case 'MARGIN_PDF_OPTION':job=pdfOption(message);break;
    case 'MARGIN_OPEN':job=open(message.id);break;
    case 'MARGIN_SCHEME_CHANGED':
      job=MarginToolbar.changed(sender);
      break;
    case 'MARGIN_SCHEME_HINT':
      job=MarginToolbar.fallback(message.light);
      break;
    case 'MARGIN_READY':
      MarginToolbar.fallback(message.systemLight);
      job=ready(sender);
      break;
    default:return false;
  }
  Promise.resolve(job).then(result=>reply({ok:true,...result}),error=>reply({ok:false,error:error?.message||'Unknown error'}));
  return true;
});
