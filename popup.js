const STORE_KEY = 'margin.highlights.v1';
const LABEL_KEY = 'margin.labels.v1';
const FOLDERS_KEY = 'margin.folders.v1';
const SETTINGS_KEY = 'margin.settings.v1';
const GROUPS_KEY = 'margin.groups.v1';
const COLORS = {yellow:'#ffe167',pink:'#f6a6c1',blue:'#a7d8f7',lavender:'#cab8f5'};
const el = id=>document.getElementById(id);
let all = [], labels = {}, folders = [], settings = {}, expanded = new Set(), query = '', sort = 'recent', activeView='library';
const CITE_STYLE_KEY = 'margin.citationStyle.v1';
let citationStyle = 'mla';
let lastDeleted = null, toastTimer;
function quotedTitle(value) { return '“'+String(value||'Untitled source').replace(/[“”]/g,'')+'.”'; }
function sourceTitle(h) {
  let title=String(h.title||'').trim();
  if (!title || title===h.url) {
    try {title=decodeURIComponent(new URL(h.url).pathname.split('/').pop()||'Untitled source').replace(/\.pdf$/i,'');}catch{title='Untitled source';}
  }
  return (title||'Untitled source').replace(/\s+[-–—]\s+Wikipedia$/i,'').trim();
}
function sourceLink(h){
  if(h.sourceType==='pdf' && h.pdfAnchor?.page && !h.url.includes('#'))
    return h.url+'#page='+h.pdfAnchor.page;
  return h.url;
}
function formatCitation(h,style=citationStyle){
  const title=sourceTitle(h),site=domain(h.url).endsWith('wikipedia.org')?'Wikipedia':domain(h.url);
  const date=new Date().toLocaleDateString('en-US',{day:'numeric',month:'long',year:'numeric'});
  const url=sourceLink(h);
  // No author/date/DOI exists in the current annotation schema. Never invent it.
  if(style==='apa')return `${title}. (n.d.). ${site}. Retrieved ${date}, from ${url}`;
  if(style==='chicago')return `${quotedTitle(title)} ${site}. Accessed ${date}. ${url}`;
  return `${quotedTitle(title)} ${site}, ${url}. Accessed ${date}.`;
}
async function copyCitationText(value,message){
  try{await navigator.clipboard.writeText(value);toast(message);}
  catch(error){toast('Clipboard unavailable: '+error.message);}
}
const node = (tag,cls,text) => { const n=document.createElement(tag); if(cls)n.className=cls; if(text!==undefined)n.textContent=text; return n; };
function domain(url) { try { return new URL(url).hostname.replace(/^www\./,'') || 'Local page'; } catch {return 'Other source';} }
function day(t) { const d=new Date(t); return Number.isNaN(d.getTime())?'—':d.toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}); }
function labelFor(key,fallback) { return labels[key] || fallback; }
function toast(message,undoTarget=null) {
  el('toast-message').textContent=message;
  el('toast').hidden=false;
  lastDeleted=typeof undoTarget==='string'?{kind:'highlight',id:undoTarget}:undoTarget;
  el('undo').hidden=!lastDeleted;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>{el('toast').hidden=true;lastDeleted=null;},lastDeleted?12000:3600);
}
async function command(type,data={}) {
  const reply=await chrome.runtime.sendMessage({type,...data});
  if(!reply?.ok) throw Error(reply?.error||'Unable to finish action.');
  return reply;
}
async function read() {
  const data=await chrome.storage.local.get([STORE_KEY,LABEL_KEY,FOLDERS_KEY,SETTINGS_KEY,CITE_STYLE_KEY]);
  all=Array.isArray(data[STORE_KEY])?data[STORE_KEY]:[];
  labels=data[LABEL_KEY]&&typeof data[LABEL_KEY]==='object'?data[LABEL_KEY]:{};
  folders=Array.isArray(data[FOLDERS_KEY])?data[FOLDERS_KEY]:[];
  settings=data[SETTINGS_KEY]||{};
  citationStyle=['mla','apa','chicago'].includes(data[CITE_STYLE_KEY])?data[CITE_STYLE_KEY]:'mla';
  applyTheme();render();
}
function pencil(key,label,container) {
  const btn=node('button','icon-btn');btn.append(lineIcon('pencil',15));
  btn.title='Rename';btn.setAttribute('aria-label',`Rename ${label}`);
  btn.addEventListener('click',()=>{
    const input=node('input','rename');input.value=label;input.maxLength=80;
    container.replaceChildren(input);input.focus();input.select();
    let completed=false;
    async function finish(save) {
      if(completed)return;completed=true;
      const next=input.value.trim().slice(0,80);
      if(save) {
        const value=(!next || next===container.dataset.defaultLabel)?'':next;
        try {
          // Only update the visible label when Chrome confirms the write.
          await command('MARGIN_SET_LABEL',{key,value});
          if(value) labels[key]=value; else delete labels[key];
        } catch(error) {
          toast('Rename failed: '+error.message);
        }
      }
      render();
    }
    input.addEventListener('keydown',e=>{if(e.key==='Enter')finish(true);if(e.key==='Escape')finish(false);});
    input.addEventListener('blur',()=>finish(true));
  });
  return btn;
}
function compare(a,b) {
  if(sort==='oldest') return a.time-b.time;
  if(sort==='title') return a.title.localeCompare(b.title);
  if(sort==='site') return a.site.localeCompare(b.site) || a.title.localeCompare(b.title);
  return b.time-a.time;
}
// A single stroke weight keeps controls legible at toolbar scale.
const shapes = {
  pencil:'M4 16 16.9 3.1a2.83 2.83 0 0 1 4 4L8 20l-5 1ZM14.5 5.5l4 4',
  site:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM2 12h20M12 2C6.7 6.5 6.7 17.5 12 22c5.3-4.5 5.3-15.5 0-20Z',
  article:'M13.5 2.5H6a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6.5-6.5Zm0 0V9H20M8 13h8M8 17h5',
  folder:'M4 5h5l2.5 3H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z',
  next:'m9 5 7 7-7 7',
  note:'M5 3H19a2 2 0 0 1 2 2v10l-6 6H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM15 21v-6h6M7 8h10M7 12h6',
  moon:'M21 13.7A9 9 0 1 1 10.3 3 7.5 7.5 0 0 0 21 13.7Z',
  sun:'M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0ZM12 1.5v2.2M12 20.3v2.2M1.5 12h2.2m16.6 0h2.2M4.6 4.6l1.6 1.6m11.6 11.6 1.6 1.6M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6',
  trash:'M3 6h18M8 6V4h8v2M5 6l1 14h12l1-14M10 10v6M14 10v6'
};
function lineIcon(name, size=16) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  for(const [key,value] of Object.entries({viewBox:'0 0 24 24',width:size,height:size,
    'aria-hidden':'true',fill:'none',stroke:'currentColor','stroke-width':1.75,
    'stroke-linecap':'round','stroke-linejoin':'round'}))svg.setAttribute(key,String(value));
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',shapes[name]);
  svg.append(path);
  return svg;
}
function trashButton(label,handler) {
  const button=node('button','icon-btn folder-trash');
  button.type='button';button.title=label;button.setAttribute('aria-label',label);
  button.append(lineIcon('trash'));button.addEventListener('click',handler);return button;
}
// Keep search expansion separate so clearing the query restores the reader's place.
const collapsedResults = new Set();
function isExpanded(key, searching) {
  return searching ? !collapsedResults.has(key) : expanded.has(key);
}
function searchText(value) {
  return String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase();
}
function groupButton(title,count,key,icon,searching=false) {
  const button=node('button','group-trigger');button.type='button';
  button.dataset.group=key;
  button.setAttribute('aria-expanded',String(isExpanded(key,searching)));
  const arrow=node('span','chevron'), symbol=node('span','group-icon');
  arrow.append(lineIcon('next',13));
  symbol.append(lineIcon(icon,icon==='article'?15:17));
  button.append(arrow,symbol,node('span','group-name',title),node('span','count',String(count)));
  button.addEventListener('click',()=>{
    const state=searching ? collapsedResults : expanded;
    if(state.has(key)) state.delete(key); else state.add(key);
    render();
    const next=[...el('items').querySelectorAll('.group-trigger')].find(b=>b.dataset.group===key);
    next?.focus({preventScroll:true});
  });
  return button;
}
function makeQuote(h,searchOpen=false) {
  const card=node('div','quote-card');card.dataset.id=h.id;
  const line=node('span','color-line');line.style.background=COLORS[h.color]||COLORS.yellow;
  const body=node('div','quote-body');
  const quote=node('button','quote-text clamped',h.quote.trim());quote.type='button';
  quote.title='Open at this highlighted passage';
  quote.addEventListener('click',async()=>{
    quote.disabled=true;
    try { await command('MARGIN_OPEN',{id:h.id});window.close(); }
    catch(error) {toast(error.message);quote.disabled=false;}
  });
  body.append(quote);
  if(h.quote.length>190) {
    const more=node('button','small-action','More');
    more.addEventListener('click',()=>{const clamped=quote.classList.toggle('clamped');more.textContent=clamped?'More':'Less';});
    body.append(more);
  }
  const term=searchText(query).trim();
  const offset=term && h.note ? searchText(h.note).indexOf(term) : -1;
  if (offset>=0 && !searchText(h.quote).includes(term)) {
    const start=Math.max(0,offset-32), end=Math.min(h.note.length,offset+term.length+62);
    const match=(start?'…':'')+h.note.slice(start,end)+(end<h.note.length?'…':'');
    body.append(node('div','matched-note','Note · '+match));
  }
  const actions=node('div','quote-actions');
  actions.append(node('span','when',day(h.savedAt)));
  if (h.note) {
    const noted=node('span','note-indicator');noted.append(lineIcon('note',12),'Note');
    noted.title='This highlight has saved commentary';
    actions.append(noted);
  }
  const dots=node('div','colors');dots.title='Recolor highlight';
  for(const [color,hex] of Object.entries(COLORS)) {
    const dot=node('button','swatch');dot.style.background=hex;dot.title=`Change to ${color}`;
    dot.setAttribute('aria-label',`Recolor ${color}`);dot.setAttribute('aria-pressed',String((h.color||'yellow')===color));
    dot.addEventListener('click',async()=>{
      try {await command('MARGIN_UPDATE',{id:h.id,fields:{color}}); h.color=color;render();}
      catch(error){toast(error.message);}
    });dots.append(dot);
  }
  const del=node('button','small-action','×');del.title='Delete highlight';del.setAttribute('aria-label','Delete highlight');
  del.addEventListener('click',async()=>{
    try {await command('MARGIN_DELETE',{id:h.id}); all=all.filter(x=>x.id!==h.id);render();toast('Highlight removed.',h.id);}
    catch(error){toast(error.message);}
  });
  const folderToggle=node('button','folder-toggle','＋ Folder');folderToggle.type='button';
  folderToggle.title='Add or remove this highlight from personal research folders';
  folderToggle.addEventListener('click',()=>{
    let menu=body.querySelector('.folder-menu');if(menu){menu.remove();return;}
    menu=node('div','folder-menu');
    if(!folders.length){menu.append(node('p','','No folders yet. Use the Folders tab to create one.'));}
    else for(const folder of folders) {
      const label=node('label');const checkbox=node('input');checkbox.type='checkbox';
      checkbox.checked=folder.highlightIds.includes(h.id);
      label.append(checkbox,node('span','',folder.title));menu.append(label);
      checkbox.addEventListener('change',async()=>{
        checkbox.disabled=true;
        try{
          await command('MARGIN_FOLDER',{action:checkbox.checked?'add':'remove',payload:{id:folder.id,highlightId:h.id}});
          folder.highlightIds=checkbox.checked?[...new Set([...folder.highlightIds,h.id])]:folder.highlightIds.filter(id=>id!==h.id);
          toast(checkbox.checked?'Added to '+folder.title:'Removed from '+folder.title);
        }catch(error){checkbox.checked=!checkbox.checked;toast(error.message);}
        finally{checkbox.disabled=false;}
      });
    }
    body.append(menu);
  });
  const cite=node('button','small-action cite-trigger','Cite');cite.type='button';
  cite.title='Copy source link or academic reference';
  cite.setAttribute('aria-label','Citation options for '+sourceTitle(h));
  cite.addEventListener('click',()=>{
    let menu=body.querySelector('.citation-menu');
    if(menu){menu.remove();return;}
    menu=node('div','citation-menu');
    const style=node('select');style.setAttribute('aria-label','Citation format');
    for(const [key,label] of [['mla','MLA'],['apa','APA'],['chicago','Chicago']]) {
      const option=node('option','',label);option.value=key;style.append(option);
    }
    style.value=citationStyle;
    style.addEventListener('change',async()=>{
      citationStyle=style.value;
      try{await chrome.storage.local.set({[CITE_STYLE_KEY]:citationStyle});}
      catch(error){toast('Could not save citation preference: '+error.message);}
    });
    menu.append(style);
    const addAction=(title,fn)=>{
      const button=node('button','',title);button.type='button';
      button.addEventListener('click',async()=>{await fn();menu.remove();});menu.append(button);
    };
    addAction('Copy link',()=>copyCitationText(sourceLink(h),'Source link copied.'));
    addAction('Copy citation',()=>copyCitationText(formatCitation(h,style.value),style.value.toUpperCase()+' citation copied.'));
    addAction('Quote + citation',()=>copyCitationText('“'+h.quote.trim()+'”\n'+formatCitation(h,style.value),'Quote and reference copied.'));
    menu.append(node('div','citation-hint','Automatic reference uses source title and URL; verify author, date and page details before submitting academic work.'));
    body.append(menu);
  });
  actions.append(folderToggle,cite,dots,del);body.append(actions);card.append(line,body);return card;
}
function applyTheme(){
  const mode=settings.theme||'system';
  const resolved=mode==='light'?'light':mode==='dark'?'dark':
    (matchMedia('(prefers-color-scheme:light)').matches?'light':'dark');
  const root=document.documentElement;
  root.dataset.theme=resolved;
  window.MarginBrand.apply(resolved,mode);
  root.dataset.font=settings.font||'system';
  root.dataset.density=settings.density||'default';
  root.dataset.accent=settings.accent||'neutral';
  if(el('dev-console')){
    let style=el('margin-developer-css');
    if(!style){style=document.createElement('style');style.id='margin-developer-css';document.head.append(style);}
    // Prevent network-loading CSS from running even after import of an edited backup.
    const css=String(settings.customCss||'');
    style.textContent=/@import|url\s*\(|expression\s*\(|@font-face/i.test(css)?'':css;
  }
  el('theme').value=mode;
  const quick=el('quick-theme');
  if(quick){quick.replaceChildren(lineIcon(resolved==='dark'?'sun':'moon',18));
    quick.title=resolved==='dark'?'Switch to light mode':'Switch to dark mode';
    quick.setAttribute('aria-label',quick.title);}

}
function currentFilter(h,q){
  return searchText([h.quote,h.note,h.section,h.url,h.title,labels['s:'+domain(h.url)]||'',labels['a:'+h.url]||'']
    .join(' ')).includes(q);
}
function folderPencil(folder) {
  const btn=node('button','icon-btn');btn.append(lineIcon('pencil',15));btn.title='Rename folder';btn.setAttribute('aria-label','Rename '+folder.title);
  btn.addEventListener('click',async()=>{
    const next=prompt('Rename research folder',folder.title);
    if(next===null||next.trim()===folder.title)return;
    try{await command('MARGIN_FOLDER',{action:'rename',payload:{id:folder.id,title:next.trim()}});await read();}
    catch(error){toast(error.message);}
  });return btn;
}
function renderFolders(holder,q) {
  const display=[...folders].sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
  if(!display.length){const empty=node('div','empty');empty.append(node('span','glyph','▣'),node('div','','No research folders yet. Create one to collect passages from different websites and PDFs.'));holder.append(empty);return;}
  let shown=0;
  for(const folder of display){
    const full=all.filter(h=>folder.highlightIds.includes(h.id));
    const matchFolder=searchText(folder.title).includes(q);
    const filtered=q&&!matchFolder?full.filter(h=>currentFilter(h,q)):full;
    if(q&&!matchFolder&&!filtered.length)continue;
    shown++;
    const outer=node('section','site');const key='f:'+folder.id;
    const head=node('div','folder-row');
    head.append(groupButton(folder.title,full.length,key,'folder',Boolean(q)),folderPencil(folder));
    head.append(trashButton('Delete research folder '+folder.title,async()=>{
      if(!confirm(`Delete research folder "${folder.title}"?\n\nIts ${full.length} linked highlight(s) remain saved in your Library. You can Undo this folder deletion.`))return;
      try{
        await command('MARGIN_FOLDER',{action:'delete',payload:{id:folder.id}});
        expanded.delete(key);await read();
        toast('Research folder deleted. Original highlights preserved.',{kind:'folder',id:folder.id});
      }catch(error){toast('Could not delete folder: '+error.message);}
    }));outer.append(head);
    if(isExpanded(key,q)){
      const content=node('div','folder-entries');
      if(!filtered.length)content.append(node('div','folder-empty','No highlights in this folder. Open Library and use ＋ Folder on a passage.'));
      const groups=new Map();
      for(const h of filtered){const url=h.url;if(!groups.has(url))groups.set(url,[]);groups.get(url).push(h);}
      for(const [url,items] of groups){
        content.append(node('div','folder-source-name',labelFor('a:'+url,items[0].title||url)));
        const quotes=node('div','quotes');
        items.sort((a,b)=>sort==='oldest'?a.savedAt-b.savedAt:b.savedAt-a.savedAt)
          .forEach(h=>quotes.append(makeQuote(h)));
        content.append(quotes);
      }
      outer.append(content);
    }
    holder.append(outer);
  }
  if(!shown)holder.append(node('div','empty','No folders or saved passages match that search.'));
}
function setView(view){
  activeView=view;
  for(const candidate of ['library','folders','groups']){
    const button=el('view-'+candidate);
    button.classList.toggle('active',candidate===view);
    button.setAttribute('aria-pressed',String(candidate===view));
  }
  const inGroups=view==='groups';
  el('total').hidden=inGroups;
  if(view!=='folders')el('folder-create-form').hidden=true;
  const headline=el('total')?.parentElement;
  if(headline?.firstChild?.nodeType===Node.TEXT_NODE)headline.firstChild.textContent=inGroups?'Groups':'Your highlights';
  el('search').closest('.search-wrap').hidden=inGroups;
  el('sort').closest('.filters').hidden=inGroups;
  el('groups-root').hidden=view!=='groups';
  el('items').hidden=view==='groups';
  el('sort').disabled=view==='groups';
  if(view==='groups'){
    el('folder-tools').hidden=true;
    el('library-title').textContent='GROUPS';
    MarginGroupsUI.show({container:el('groups-root'),toast,command,all:()=>all,colors:COLORS});
    return;
  }
  el('folder-tools').hidden=view!=='folders';
  el('library-title').textContent=view==='folders'?'FOLDER CONTENTS':'LIBRARY';
  render();
}
function render() {
  el('total').textContent=all.length;
  const holder=el('items');holder.replaceChildren();
  if(activeView==='groups')return;
  const q=searchText(query).trim();
  const filtered=q?all.filter(h=>currentFilter(h,q)):all;
  if(activeView==='groups')return;
  if(activeView==='folders'){renderFolders(holder,q);return;}
  if(!filtered.length) {
    const empty=node('div','empty');empty.append(node('div','',q?'No passages match your search.':'Select text on a webpage and pick a color. Your first highlight will appear here.'));
    holder.append(empty);return;
  }
  const sites=new Map();
  for(const h of filtered) {
    const host=domain(h.url);
    if(!sites.has(host))sites.set(host,{site:host,time:0,title:labelFor('s:'+host,host),items:[]});
    const g=sites.get(host);g.items.push(h);g.time=Math.max(g.time,h.savedAt||0);
  }
  for(const g of [...sites.values()].sort(compare)) {
    const key='s:'+g.site;
    const outer=node('section','site');
    const head=node('div','group-head');
    head.dataset.defaultLabel=g.site;
    head.append(groupButton(g.title,g.items.length,key,'site',Boolean(q)));
    head.append(pencil(key,g.title,head));
    head.append(trashButton('Delete website group '+g.title,async()=>{
      // When a search is active the visible count may be only a subset.
      const total=all.filter(h=>domain(h.url)===g.site).length;
      if(!confirm(`Delete the entire website group "${g.title}"?\n\nThis removes all ${total} saved highlights from ${g.site}, including highlights hidden by search. Their research-folder links will be inactive until restored.\n\nChrome bookmarks will remain. You can Undo this website deletion.`))return;
      try{
        const result=await command('MARGIN_DELETE_SITE',{site:g.site});
        expanded.delete(key);await read();
        toast(`${result.count} website highlights deleted.`,{kind:'site',token:result.token});
      }catch(error){toast('Could not delete website group: '+error.message);}
    }));
    outer.append(head);
    if(isExpanded(key,q)) {
      const content=node('div','group-content');
      const articles=new Map();
      for(const h of g.items) {
        if(!articles.has(h.url))articles.set(h.url,{url:h.url,time:0,site:g.site,title:labelFor('a:'+h.url,h.title||h.url),items:[]});
        const a=articles.get(h.url);a.items.push(h);a.time=Math.max(a.time,h.savedAt||0);
      }
      for(const a of [...articles.values()].sort(compare)) {
        const article=node('section','article');const akey='a:'+a.url;
        const ahead=node('div','article-head');
        ahead.dataset.defaultLabel=a.items[0]?.title||a.url;
        ahead.append(groupButton(a.title,a.items.length,akey,'article',Boolean(q)));
        ahead.append(pencil(akey,a.title,ahead));article.append(ahead);
        if(isExpanded(akey,q)) {
          const quotes=node('div','quotes');
          a.items.sort((x,y)=>sort==='oldest'?(x.savedAt-y.savedAt):(y.savedAt-x.savedAt)).forEach(h=>quotes.append(makeQuote(h)));
          article.append(quotes);
        }
        content.append(article);
      }
      outer.append(content);
    }
    holder.append(outer);
  }
}
el('search').addEventListener('input',e=>{
  query=e.target.value;
  collapsedResults.clear();
  render();
});
el('sort').addEventListener('change',e=>{sort=e.target.value;render();});
el('undo').addEventListener('click',async()=>{
  if(!lastDeleted)return;
  const target=lastDeleted;lastDeleted=null;
  try{
    if(target.kind==='folder'){
      await command('MARGIN_FOLDER',{action:'restore',payload:{id:target.id}});
      expanded.add('f:'+target.id);await read();toast('Research folder and its memberships restored.');
    }else if(target.kind==='site'){
      const result=await command('MARGIN_RESTORE_SITE',{token:target.token});
      await read();toast(`${result.restored} website highlights restored.`);
    }else{
      await command('MARGIN_RESTORE',{id:target.id});await read();toast('Highlight restored.');
    }
  }catch(error){toast('Restore failed: '+error.message,target);}
});
document.addEventListener('keydown',e=>{if(e.key==='/'&&!['INPUT','TEXTAREA'].includes(document.activeElement.tagName)){e.preventDefault();el('search').focus();}});
chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&(changes[STORE_KEY]||changes[LABEL_KEY]||changes[FOLDERS_KEY]||changes[SETTINGS_KEY]))read();});
async function exportJson(filename, data) {
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const uri=URL.createObjectURL(blob);
  const a=node('a');a.href=uri;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(uri),3000);
}
el('export').addEventListener('click',async()=>{
  const data=await chrome.storage.local.get([STORE_KEY,LABEL_KEY,FOLDERS_KEY,GROUPS_KEY]);
  exportJson('margin-backup-'+new Date().toISOString().slice(0,10)+'.json',{format:'margin-local-v1',exportedAt:new Date().toISOString(),highlights:data[STORE_KEY]||[],labels:data[LABEL_KEY]||{},folders:data[FOLDERS_KEY]||[],groups:data[GROUPS_KEY]||[]});
  toast('Backup downloaded.');
});
el('import').addEventListener('click',()=>el('import-file').click());
el('import-file').addEventListener('change',async event=>{
  const file=event.target.files?.[0];event.target.value='';
  if(!file)return;
  try{
    if(file.size>15_000_000)throw Error('Backup exceeds the 15 MB import limit.');
    const backup=JSON.parse(await file.text());
    if(!backup || backup.format!=='margin-local-v1' || !Array.isArray(backup.highlights)) throw Error('Not a valid Margin JSON backup.');
    if(backup.highlights.length>20000)throw Error('Too many highlights in this backup.');
    if(!confirm(`Import up to ${backup.highlights.length} saved passages? Existing highlights will be preserved.`))return;
    const result=await command('MARGIN_IMPORT',{backup});
    await read();
    toast(`${result.added} highlights imported.${result.bookmarkFailures?' Some Chrome bookmarks could not be created.':''}`);
  }catch(error){toast('Import failed: '+error.message);}
});
el('recover-last').addEventListener('click',async()=>{
  try{
    const data=await chrome.storage.local.get('margin.trash.v1');
    const deleted=Array.isArray(data['margin.trash.v1'])?data['margin.trash.v1']:[];
    if(!deleted.length){toast('No recently deleted highlights.');return;}
    const latest=[...deleted].sort((a,b)=>(b.removedAt||0)-(a.removedAt||0))[0];
    await command('MARGIN_RESTORE',{id:latest.id});await read();toast('Last deleted highlight restored.');
  }catch(e){toast('Restore failed: '+e.message);}
});
el('recover-folder').addEventListener('click',async()=>{
  try{
    const data=await chrome.storage.local.get('margin.deletedFolders.v1');
    const trash=Array.isArray(data['margin.deletedFolders.v1'])?data['margin.deletedFolders.v1']:[];
    if(!trash.length){toast('No deleted research folders to recover.');return;}
    const item=[...trash].sort((a,b)=>(b.removedAt||0)-(a.removedAt||0))[0];
    await command('MARGIN_FOLDER',{action:'restore',payload:{id:item.folder.id}});
    expanded.add('f:'+item.folder.id);await read();toast('Research folder restored.');
  }catch(error){toast('Folder recovery failed: '+error.message);}
});
el('recover-site').addEventListener('click',async()=>{
  try{
    const data=await chrome.storage.local.get('margin.lastDeletedSite.v1');
    if(!data['margin.lastDeletedSite.v1']?.token){toast('No recent website deletion to recover.');return;}
    const result=await command('MARGIN_RESTORE_SITE',{token:data['margin.lastDeletedSite.v1'].token});
    await read();toast(`${result.restored} website highlights restored.`);
  }catch(error){toast('Website recovery failed: '+error.message);}
});
el('report').addEventListener('click',()=>{
  exportJson('margin-bug-report.json',{product:'Margin',version:chrome.runtime.getManifest().version,userAgent:navigator.userAgent,createdAt:new Date().toISOString(),description:'Describe the problem here. No saved highlights or browsing history included.'});
  toast('Private diagnostic report downloaded.');
});
async function pageStatus() {
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  if(!tab?.id||!/^https?:/.test(tab.url||'')) {el('page-status').textContent='Webpage highlighting is available. PDF handling requires Chrome 151+.';return;}
  try {
    const answer=await chrome.tabs.sendMessage(tab.id,{type:'MARGIN_PING'});
    if(answer?.ok) {el('page-status').textContent='Active on this page.';el('save-selection').hidden=false;bindSaveSelection(tab.id);return;}
  }catch{}
  el('page-status').textContent='Not active on this page.';
  el('activate-page').hidden=false;
  el('activate-page').addEventListener('click',async()=>{
    try{
      await chrome.scripting.insertCSS({target:{tabId:tab.id},files:['content.css']});
      await chrome.scripting.executeScript({target:{tabId:tab.id},files:['content.js']});
      el('page-status').textContent='Activated.';el('activate-page').hidden=true;el('save-selection').hidden=false;
    }catch(e){el('page-status').textContent=e.message;}
  });
  bindSaveSelection(tab.id);
}
function bindSaveSelection(tabId){
  if (el('save-selection').dataset.bound) return;
  el('save-selection').dataset.bound='yes';
  el('save-selection').addEventListener('click',async()=>{
    try{const result=await chrome.tabs.sendMessage(tabId,{type:'MARGIN_SAVE_SELECTION',color:'yellow'});
      if(!result?.ok)throw Error(result?.error||'No text was selected.');
      toast(result.alreadySaved?'Passage already saved.':(result.bookmarkWarning||'Selected text saved.'));}
    catch(error){toast(error.message);}
  });
}
read().catch(e=>{el('items').textContent='Unable to read local highlights: '+e.message;});pageStatus().catch(()=>{});



el('view-library').addEventListener('click',()=>setView('library'));
el('view-groups').addEventListener('click',()=>setView('groups'));
el('view-folders').addEventListener('click',()=>setView('folders'));
el('create-folder').addEventListener('click',()=>{
  el('folder-create-form').hidden=false;el('folder-create-name').focus();
});
el('cancel-folder').addEventListener('click',()=>el('folder-create-form').hidden=true);
el('folder-create-form').addEventListener('submit',async event=>{
  event.preventDefault();const title=el('folder-create-name').value.trim();if(!title)return;
  try{
    const result=await command('MARGIN_FOLDER',{action:'create',payload:{title}});
    el('folder-create-name').value='';el('folder-create-form').hidden=true;
    expanded.add('f:'+result.folder.id);await read();toast('Research folder created.');
  }catch(error){toast(error.message);}
});
el('quick-theme').addEventListener('click',async()=>{
  const resolved=document.documentElement.dataset.theme;
  try {const result=await command('MARGIN_SETTINGS',{patch:{theme:resolved==='dark'?'light':'dark'}});
    settings=result.settings;applyTheme();}
  catch(error){toast(error.message);}
});
el('theme').addEventListener('change',async event=>{
  try{const result=await command('MARGIN_SETTINGS',{patch:{theme:event.target.value}});settings=result.settings;applyTheme();}
  catch(error){toast(error.message);}
});
matchMedia('(prefers-color-scheme:light)').addEventListener('change',()=>{if((settings.theme||'system')==='system')applyTheme();});
async function initPdfControls(){
  const input=el('pdf-enabled');const status=el('pdf-status');
  try{
    const response=await command('MARGIN_PDF_OPTION');
    if(!response.supported){input.disabled=true;status.textContent='Chrome 151+ required for automatic PDF handling. Other Margin features work normally.';return;}
    input.checked=response.options.enabled!==false;
    if (!response.runtime?.ready) {
      input.disabled=true; input.checked=false;
      status.textContent='PDF reader unavailable: '+(response.runtime?.message||'Bundled PDF.js not detected.');
    } else {
      status.textContent='PDF.js verified as bundled. Enable to test Chrome PDF interception; native viewer remains available.';
    }
    // Surface the last failure after Chrome's native fallback has replaced the PDF page.
    const last=(await chrome.storage.local.get('margin.pdf.lastError.v1'))['margin.pdf.lastError.v1'];
    if(last?.reason)status.textContent+=' Last failure: '+String(last.reason).slice(0,220);
    input.addEventListener('change',async()=>{
      input.disabled=true;
      try{const updated=await command('MARGIN_PDF_OPTION',{enabled:input.checked});input.checked=updated.options.enabled!==false;toast(input.checked?'Margin PDF handling enabled.':'Native Chrome PDF viewer restored.');}
      catch(error){toast(error.message);input.checked=!input.checked;}
      finally{input.disabled=false;}
    });
  }catch(error){input.disabled=true;status.textContent='PDF settings unavailable: '+error.message;}
}
initPdfControls();

// The account page is separate from ordinary highlighting and never blocks local use.
el('account-open').addEventListener('click',()=>chrome.tabs.create({url:chrome.runtime.getURL('account.html')}));
