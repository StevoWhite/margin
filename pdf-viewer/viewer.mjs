/* Margin PDF.js viewer — bundled PDF.js 5.4.394.
   PDF.js (Apache-2.0) is vendored by prepare_pdfjs.py; never loaded from a CDN.
   All annotations are saved through the existing MARGIN_SAVE background queue. */
const $ = id => document.getElementById(id);
const STORE = 'margin.highlights.v1';
const SETTINGS = 'margin.settings.v1';
const systemLight = matchMedia('(prefers-color-scheme: light)');
let appearance = 'system';
function applyAppearance() {
  const light=appearance==='light' || (appearance!=='dark' && systemLight.matches);
  document.documentElement.dataset.theme=light?'light':'dark';
  window.MarginBrand.apply(document.documentElement.dataset.theme,appearance);
}
function setAppearance(settings) {
  appearance=settings?.theme || 'system';
  applyAppearance();
}
systemLight.addEventListener('change',applyAppearance);
applyAppearance();
chrome.storage.local.get(SETTINGS).then(data=>setAppearance(data[SETTINGS])).catch(()=>{});

// Scale the canvas and the selectable text as one element. Resizing never
// replaces the live text nodes, so selections and highlights stay attached.
function fitPage() {
  if ($('zoom').value!=='auto') return;
  const root=$('pages'), page=root.querySelector('.pdf-page');
  if (!page) return;
  const css=getComputedStyle(root);
  const width=root.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight);
  const pageWidth=parseFloat(page.style.width);
  if (!(width>0 && pageWidth>0)) return;
  const factor=Math.min(1,Math.max(0.01,(width-1)/pageWidth));
  const old=Number(page.style.zoom)||1;
  if (Math.abs(old-factor)<0.0001) return;
  const y=root.scrollTop;
  page.style.zoom=String(factor);
  if(y)root.scrollTop=y*factor/old;
}
new ResizeObserver(fitPage).observe($('pages'));
const COLORS = {yellow:'#ffe167',pink:'#f6a6c1',blue:'#a7d8f7',lavender:'#cab8f5'};
const isWebUrl = value => /^https?:\/\//i.test(value || '');
let pdfjs = null, pdfDoc = null, pdfBytes = null, sourceUrl = '', title = '', fileHash = '';
let activePage = 1, pageCount = 0, zoom = 1, activeId = null, annotations = [], isMimeHandler = false;
let renderId = 0, renderTask = null, textNodes = [], pageText = '';
let selectionRange = null, selectionTimer = null, focusTimer = null, searchSequence = 0;
let cachedPageText = new Map(), paintRanges = new Map(), findCursor = {term:'',page:0,offset:-1};
let isLoading = false;
let lastDeletedPdfId = null, pdfDeleteBusy = false, pdfDeleteError = '';
let pdfSearchQuery='',pdfColorOpenId=null,pdfColorBusyId=null;
function normalizeHighlightQuery(value){return String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().trim();}
function pdfMatchedNoteSnippet(note,term){
  const text=String(note||'').replace(/\s+/g,' ').trim();
  const at=Math.max(0,normalizeHighlightQuery(text).indexOf(term));
  const start=Math.max(0,at-35),end=Math.min(text.length,Math.max(start+155,at+term.length+65));
  return 'Note: '+(start?'…':'')+text.slice(start,end)+(end<text.length?'…':'');
}
function pdfMatchesSearch(h){
  if(!pdfSearchQuery)return true;
  return normalizeHighlightQuery([h.quote,h.note,h.section,`page ${h.pdfAnchor?.page||''}`].join(' ')).includes(pdfSearchQuery);
}
function visiblePdfAnnotations(){return sortAnnotations().filter(pdfMatchesSearch);}
function resetPdfSearch(){
  pdfSearchQuery='';$('highlights-search-input').value='';$('highlights-clear').hidden=true;
  $('highlights-search-row').hidden=true;$('highlights-search-button').setAttribute('aria-expanded','false');
}
$('highlights-search-button').addEventListener('click',()=>{
  const open=$('highlights-search-row').hidden;
  if(!open){resetPdfSearch();drawSidebar();return;}
  $('highlights-search-row').hidden=false;
  $('highlights-search-button').setAttribute('aria-expanded','true');
  drawSidebar();$('highlights-search-input').focus();
});
$('highlights-search-input').addEventListener('input',event=>{
  pdfSearchQuery=normalizeHighlightQuery(event.target.value);
  $('highlights-clear').hidden=!event.target.value;
  drawSidebar();
});
$('highlights-clear').addEventListener('click',()=>{
  pdfSearchQuery='';$('highlights-search-input').value='';$('highlights-clear').hidden=true;
  drawSidebar();$('highlights-search-input').focus();
});
$('highlights-search-input').addEventListener('keydown',event=>{
  if(event.key==='Enter'){event.preventDefault();scrollToAnnotation(1);}
  if(event.key==='Escape'){
    event.preventDefault();event.stopPropagation();
    if(event.target.value){event.target.value='';pdfSearchQuery='';$('highlights-clear').hidden=true;drawSidebar();}
    else{resetPdfSearch();drawSidebar();$('highlights-search-button').focus();}
  }
});
// Inline personal commentary on each saved PDF highlight. All persistence is
// routed through the background queue, never written to the storage array here.
const openPdfNotes=new Set(),pdfNoteDrafts=new Map(),pdfNoteDirty=new Set();
const pdfNoteTimers=new Map(),pdfNoteWrites=new Map(),pdfNoteStatuses=new Map();
function pdfNoteStatus(id,message){const element=pdfNoteStatuses.get(id);if(element)element.textContent=message;}
function flushPdfNote(id){
  clearTimeout(pdfNoteTimers.get(id));pdfNoteTimers.delete(id);
  if(!pdfNoteDirty.has(id))return pdfNoteWrites.get(id)||Promise.resolve();
  const value=pdfNoteDrafts.get(id)||'';
  const prior=pdfNoteWrites.get(id)||Promise.resolve();
  pdfNoteStatus(id,'Saving…');
  const task=prior.catch(()=>{}).then(async()=>{
    const result=await chrome.runtime.sendMessage({type:'MARGIN_UPDATE',id,fields:{note:value}});
    if(!result?.ok)throw Error(result?.error||'Could not save note');
    if(pdfNoteDrafts.get(id)===value){pdfNoteDirty.delete(id);pdfNoteStatus(id,'Saved');}
    else pdfNoteStatus(id,'Unsaved changes');
  }).catch(error=>{pdfNoteDirty.add(id);pdfNoteStatus(id,'Save failed — edit or close to retry');
    window.MarginDiagnostics?.report('operation-failed',error,'pdf-note-save');});
  pdfNoteWrites.set(id,task);return task;
}
window.addEventListener('pagehide',()=>{
  for(const id of pdfNoteDirty)flushPdfNote(id);
});
function pdfNoteEditor(h,body,actions){
  const id=h.id;
  const toggle=document.createElement('button');toggle.type='button';toggle.className='pdf-note-toggle';
  toggle.textContent=h.note?'✎ Notes ·':'✎ Notes';
  toggle.setAttribute('aria-expanded',String(openPdfNotes.has(id)));
  toggle.addEventListener('click',()=>{
    if(openPdfNotes.has(id)){openPdfNotes.delete(id);flushPdfNote(id);}
    else openPdfNotes.add(id);
    drawSidebar();
    if(openPdfNotes.has(id))document.querySelector(`[data-pdf-note="${id}"]`)?.focus();
  });
  actions.append(toggle);
  if(!openPdfNotes.has(id))return;
  const wrap=document.createElement('div');wrap.className='pdf-note-editor';
  const textarea=document.createElement('textarea');textarea.className='pdf-note-input';
  textarea.dataset.pdfNote=id;textarea.rows=3;textarea.maxLength=10000;
  textarea.placeholder='Add a thought about this passage…';
  textarea.setAttribute('aria-label','Commentary for PDF highlight');
  textarea.value=pdfNoteDrafts.has(id)?pdfNoteDrafts.get(id):(h.note||'');
  const status=document.createElement('small');status.className='pdf-note-status';
  status.textContent=pdfNoteDirty.has(id)?'Unsaved changes':(h.note?'Saved':'Autosaves as you type');
  pdfNoteStatuses.set(id,status);
  textarea.addEventListener('input',()=>{
    pdfNoteDrafts.set(id,textarea.value);pdfNoteDirty.add(id);
    pdfNoteStatus(id,'Saving…');clearTimeout(pdfNoteTimers.get(id));
    pdfNoteTimers.set(id,setTimeout(()=>flushPdfNote(id),450));
  });
  textarea.addEventListener('blur',()=>{if(pdfNoteDirty.has(id))flushPdfNote(id);});
  textarea.addEventListener('keydown',event=>{if(event.key==='Escape')textarea.blur();});
  wrap.append(textarea,status);body.append(wrap);
}

function pdfColorEditor(h,actions){
  const current=h.color in COLORS?h.color:'yellow';
  const toggle=document.createElement('button');toggle.type='button';toggle.className='pdf-color-toggle';
  const dot=document.createElement('span');dot.className='pdf-color-dot';dot.style.background=COLORS[current];
  toggle.append(dot,document.createTextNode('Color'));
  toggle.title='Change PDF highlight color';
  toggle.setAttribute('aria-label','Change color of PDF highlight: '+(h.quote||'').slice(0,70));
  toggle.setAttribute('aria-expanded',String(pdfColorOpenId===h.id));
  toggle.addEventListener('click',()=>{pdfColorOpenId=pdfColorOpenId===h.id?null:h.id;drawSidebar();});
  actions.append(toggle);
  if(pdfColorOpenId!==h.id)return;
  const options=document.createElement('div');options.className='pdf-color-options';
  options.setAttribute('role','group');options.setAttribute('aria-label','Choose PDF highlight color');
  for(const [color,hex] of Object.entries(COLORS)){
    const button=document.createElement('button');button.type='button';button.className='pdf-color-choice';
    button.style.background=hex;button.title=color[0].toUpperCase()+color.slice(1);
    button.setAttribute('aria-label','Set PDF highlight to '+color);
    button.setAttribute('aria-pressed',String(current===color));
    button.disabled=pdfColorBusyId!==null;
    button.addEventListener('click',async()=>{
      if(pdfColorBusyId||current===color){pdfColorOpenId=null;drawSidebar();return;}
      pdfColorBusyId=h.id;button.disabled=true;pdfDeleteError='';
      try{
        const response=await chrome.runtime.sendMessage({type:'MARGIN_UPDATE',id:h.id,fields:{color}});
        if(!response?.ok)throw Error(response?.error||'Could not update PDF highlight color');
        pdfColorOpenId=null;await loadSaved();
      }catch(error){pdfDeleteError=error?.message||'Could not change PDF highlight color';}
      finally{pdfColorBusyId=null;drawSidebar();}
    });
    options.append(button);
  }
  actions.append(options);
}

function normalizePdfUrl(url) { try { const u=new URL(url); if(/^#page=\d+(?:&.*)?$/i.test(u.hash))u.hash='';return u.href; } catch {return url||'';} }
let noticeTimer;
function notice(message, show = true) {
  clearTimeout(noticeTimer);
  $('notice').textContent = message; $('notice').hidden = !show;
}
function clearNoticeSoon() { noticeTimer=setTimeout(() => notice('', false), 2400); }
function hidePalette() { selectionRange = null; $('palette').hidden = true; }
function byteHex(bytes) { return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join(''); }
const safeTitle = name => String(name || 'Document').replace(/[^\w. -]/g,'_').slice(0,100);
function savedForPage(page) { return annotations.filter(h => h.pdfAnchor?.page === page); }
function sortAnnotations() { return [...annotations].sort((a,b) => (a.pdfAnchor?.page||0)-(b.pdfAnchor?.page||0) || (a.startOffset||0)-(b.startOffset||0)); }
async function loadSaved() {
  if (!isWebUrl(sourceUrl)) return;
  const data = await chrome.storage.local.get(STORE);
  annotations = (Array.isArray(data[STORE]) ? data[STORE] : []).filter(h => h.sourceType === 'pdf' && h.url === sourceUrl);
  drawSidebar(); paint();
}
function drawSidebar() {
  const all=sortAnnotations(),sorted=all.filter(pdfMatchesSearch),list=$('items');
  if(document.activeElement?.classList?.contains('pdf-note-input'))return;
  if (!sorted.some(h => h.id === activeId)) activeId = null;
  list.replaceChildren(); $('count').textContent = all.length;
  $('highlights-search-count').textContent=pdfSearchQuery?`${sorted.length} of ${all.length}`:`${all.length} saved`;
  const footer = $('pdf-footer');
  footer.replaceChildren();
  if (pdfDeleteError || lastDeletedPdfId) {
    const status = document.createElement('span');
    status.textContent = pdfDeleteError || 'Highlight deleted.';
    footer.append(status);
    if (lastDeletedPdfId) {
      const undo = document.createElement('button');
      undo.type = 'button'; undo.className = 'undo-delete'; undo.textContent = 'Undo delete';
      undo.setAttribute('aria-label', 'Restore the most recently deleted PDF highlight');
      undo.disabled = pdfDeleteBusy;
      undo.addEventListener('click', undoPdfDelete);
      footer.append(undo);
    }
  } else {
    footer.textContent = 'Saved locally · Original document unchanged';
  }
  if (!sorted.length) {
    const empty = document.createElement('p'); empty.className = 'side-empty';
    empty.textContent = pdfSearchQuery?'No saved passages match this search.':'Select PDF text and choose a color to save a passage.'; list.append(empty);
  }
  for (const h of sorted) {
    const row = document.createElement('div'); row.className = 'side-item' + (h.id === activeId ? ' active' : '');
    const stripe = document.createElement('span'); stripe.className = 'color-line'; stripe.style.background = COLORS[h.color] || COLORS.yellow;
    const body = document.createElement('div'); body.className = 'side-text';
    const jump = document.createElement('button'); jump.textContent = h.quote?.length > 180 ? h.quote.slice(0,180) + '…' : (h.quote || '(Untitled selection)');
    jump.title = 'Open page and highlight passage'; jump.addEventListener('click', () => focus(h.id));
    const label = document.createElement('small'); label.textContent = `Page ${h.pdfAnchor?.page || '?'} · ${h.color || 'yellow'}`;
    body.append(jump, label);
    if(pdfSearchQuery && normalizeHighlightQuery(h.note).includes(pdfSearchQuery)
        && !normalizeHighlightQuery(h.quote).includes(pdfSearchQuery)){
      const preview=document.createElement('small');preview.className='pdf-search-note';
      preview.textContent=pdfMatchedNoteSnippet(h.note,pdfSearchQuery);
      body.append(preview);
    }
    const actions=document.createElement('div');actions.className='pdf-entry-actions';
    body.append(actions);
    pdfNoteEditor(h,body,actions);
    pdfColorEditor(h,actions);
    const remove = document.createElement('button');
    remove.type = 'button'; remove.className = 'delete-highlight';
    remove.textContent = '×'; remove.title = 'Delete highlight';
    remove.setAttribute('aria-label', 'Delete PDF highlight: ' + (h.quote || '').slice(0, 70));
    remove.disabled = pdfDeleteBusy;
    remove.addEventListener('click', () => deletePdfHighlight(h.id));
    row.append(stripe, body, remove); list.append(row);
  }
  const index = sorted.findIndex(h => h.id === activeId);
  $('position').textContent = sorted.length ? (index < 0 ? '— / ' + sorted.length : `${index+1} / ${sorted.length}`) : '—';
  $('prev').disabled = $('next').disabled = !sorted.length;
}
async function deletePdfHighlight(id) {
  if (pdfDeleteBusy) return;
  pdfDeleteBusy = true;
  const previousId = lastDeletedPdfId;
  lastDeletedPdfId = id;
  pdfDeleteError = '';
  drawSidebar();
  try {
    // Save pending commentary before creating the deletion recovery snapshot.
    await flushPdfNote(id);
    const response = await chrome.runtime.sendMessage({type: 'MARGIN_DELETE', id});
    if (!response?.ok || !response.deleted) throw new Error(response?.error || 'Could not delete PDF highlight.');
    if (activeId === id) activeId = null;
    await loadSaved();
  } catch (error) {
    lastDeletedPdfId = previousId;
    pdfDeleteError = error?.message || 'Could not delete PDF highlight.';
    await loadSaved().catch(() => {});
  } finally {
    pdfDeleteBusy = false;
    drawSidebar();
  }
}

async function undoPdfDelete() {
  if (pdfDeleteBusy || !lastDeletedPdfId) return;
  pdfDeleteBusy = true;
  const id = lastDeletedPdfId;
  pdfDeleteError = '';
  drawSidebar();
  try {
    const response = await chrome.runtime.sendMessage({type: 'MARGIN_RESTORE', id});
    if (!response?.ok || !response.restored) throw new Error(response?.error || 'Could not restore PDF highlight.');
    lastDeletedPdfId = null;
    await loadSaved();
  } catch (error) {
    pdfDeleteError = error?.message || 'Could not restore PDF highlight.';
  } finally {
    pdfDeleteBusy = false;
    drawSidebar();
  }
}

function getTextNodes() {
  const layer = $('pages').querySelector('.textLayer');
  if (!layer) return [];
  const walker = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT);
  const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
  return nodes;
}
function textBetween(range) { return range.toString().replace(/\s+/g,' ').trim(); }
function resolveRange(h) {
  const a = h.pdfAnchor || {};
  if (a.page !== activePage || !textNodes.length) return null;
  if (a.documentHash && fileHash && a.documentHash !== fileHash) return null;
  const startNode = textNodes[a.startSpan], endNode = textNodes[a.endSpan];
  if (startNode && endNode && Number.isInteger(a.startOffset) && Number.isInteger(a.endOffset)
      && a.startOffset <= startNode.length && a.endOffset <= endNode.length) {
    const r = document.createRange();
    try {
      r.setStart(startNode, a.startOffset); r.setEnd(endNode, a.endOffset);
      if (textBetween(r) === (h.quote||'').replace(/\s+/g,' ').trim()) return r;
    } catch {}
  }
  // Fallback to textual context when an updated PDF.js changes span boundaries.
  const exact = h.quote || ''; if (!exact) return null;
  let at = pageText.indexOf(exact), best = null, bestScore = -Infinity;
  while (at >= 0) {
    const prefix = pageText.slice(Math.max(0,at-(h.prefix?.length||0)),at);
    const suffix = pageText.slice(at+exact.length,at+exact.length+(h.suffix?.length||0));
    let score = 0;
    if (h.prefix && prefix.endsWith(h.prefix)) score += 15;
    if (h.suffix && suffix.startsWith(h.suffix)) score += 15;
    if (Number.isInteger(h.startOffset)) score -= Math.abs(h.startOffset-at)/1500;
    if (score > bestScore) { bestScore = score; best = at; }
    at = pageText.indexOf(exact,at+1);
  }
  if (best === null) return null;
  return rangeForGlobal(best,best+exact.length);
}
function rangeForGlobal(start,end) {
  if (start < 0 || end <= start) return null;
  let count=0, startPoint=null, endPoint=null;
  for (const node of textNodes) {
    if (!startPoint && start >= count && start < count+node.length) startPoint=[node,start-count];
    if (endPoint === null && end > count && end <= count+node.length) endPoint=[node,end-count];
    count += node.length;
  }
  if (!startPoint || !endPoint) return null;
  const range=document.createRange(); range.setStart(...startPoint); range.setEnd(...endPoint); return range;
}
function paint() {
  paintRanges.clear();
  const groups = Object.fromEntries(Object.keys(COLORS).map(c=>[c,[]]));
  for (const h of savedForPage(activePage)) {
    const r=resolveRange(h);
    if (r) { paintRanges.set(h.id,r); groups[h.color in groups ? h.color : 'yellow'].push(r); }
  }
  if (!CSS.highlights) return;
  for (const [color,ranges] of Object.entries(groups)) {
    CSS.highlights.delete('margin-'+color);
    if (ranges.length) CSS.highlights.set('margin-'+color,new Highlight(...ranges));
  }
}
async function focus(id) {
  const match=annotations.find(h=>h.id===id); if(!match) return;
  activeId=id;
  if (activePage !== match.pdfAnchor?.page) await renderPage(match.pdfAnchor?.page || 1);
  const range=paintRanges.get(id) || resolveRange(match);
  if (!range) { notice('The saved quote could not be matched on this page. It remains safely in your library.'); drawSidebar(); return; }
  const rect=range.getBoundingClientRect(), container=$('pages'), c=container.getBoundingClientRect();
  container.scrollTo({top:container.scrollTop+rect.top-c.top-container.clientHeight*.35,
    left:Math.max(0,container.scrollLeft+rect.left-c.left-container.clientWidth*.3), behavior:'smooth'});
  if (CSS.highlights) {
    CSS.highlights.set('margin-focus',new Highlight(range));
    clearTimeout(focusTimer);focusTimer=setTimeout(()=>CSS.highlights.delete('margin-focus'),1800);
  }
  drawSidebar();
}
function scrollToAnnotation(direction) {
  const sorted=visiblePdfAnnotations();if (!sorted.length) return;
  const index=sorted.findIndex(h=>h.id===activeId), next=index<0?(direction>0?0:sorted.length-1):(index+direction+sorted.length)%sorted.length;
  focus(sorted[next].id);
}
$('prev').addEventListener('click',()=>scrollToAnnotation(-1));
$('next').addEventListener('click',()=>scrollToAnnotation(1));
function pageOfRange(range) {
  const start=range.startContainer.nodeType===Node.TEXT_NODE?range.startContainer.parentElement:range.startContainer;
  const end=range.endContainer.nodeType===Node.TEXT_NODE?range.endContainer.parentElement:range.endContainer;
  const first=start?.closest('.textLayer'), last=end?.closest('.textLayer');
  return first && first === last ? Number(first.dataset.page)||0 : 0;
}
function showPalette() {
  const selection=window.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount || !selection.toString().trim()) return hidePalette();
  const range=selection.getRangeAt(0).cloneRange();
  if (pageOfRange(range) !== activePage) return hidePalette();
  const rects=range.getClientRects(), rect=rects[rects.length-1]; if(!rect) return hidePalette();
  selectionRange=range;
  $('palette').style.left=Math.max(6,Math.min(innerWidth-245,rect.left))+'px';
  $('palette').style.top=(rect.bottom+52>innerHeight?Math.max(6,rect.top-56):rect.bottom+9)+'px';
  $('palette').hidden=false;
}
$('pages').addEventListener('mouseup',()=>{clearTimeout(selectionTimer);selectionTimer=setTimeout(showPalette,40);});
$('pages').addEventListener('keyup',()=>{clearTimeout(selectionTimer);selectionTimer=setTimeout(showPalette,60);});
$('pages').addEventListener('scroll',()=>{$('palette').hidden=true;},{passive:true});
$('palette').addEventListener('pointerdown',event=>event.preventDefault());
function offsetInNode(node,offset) {
  const idx=textNodes.indexOf(node);
  return idx < 0 ? null : {span:idx,offset};
}
function endpointFromRange(container,offset,atStart) {
  if (container.nodeType===Node.TEXT_NODE) return offsetInNode(container,offset);
  // A selection boundary occasionally lands on an element rather than a text node.
  const inner=document.createRange();inner.selectNodeContents($('pages').querySelector('.textLayer'));
  if (atStart) inner.setEnd(container,offset);else inner.setEnd(container,offset);
  const global=inner.toString().length;
  let running=0;
  for (let i=0;i<textNodes.length;i++) {
    const len=textNodes[i].length;
    if (global<=running+len) return {span:i,offset:global-running};
    running+=len;
  }
  return null;
}
$('palette').querySelectorAll('button[data-color]').forEach(button=>button.addEventListener('click',async()=>{
  const range=selectionRange; if(!range || pageOfRange(range)!==activePage) return;
  const start=endpointFromRange(range.startContainer,range.startOffset,true);
  const end=endpointFromRange(range.endContainer,range.endOffset,false);
  if (!start || !end) return notice('Select passage text inside one PDF page.');
  const quote=textBetween(range); if(!quote) return hidePalette();
  if (!isWebUrl(sourceUrl)) return notice('A local PDF can be read, but reopening annotations requires an online source URL.');
  let global=0;for(let i=0;i<start.span;i++)global+=textNodes[i].length;
  global+=start.offset;
  let globalEnd=0;for(let i=0;i<end.span;i++)globalEnd+=textNodes[i].length;
  globalEnd+=end.offset;
  const payload={sourceType:'pdf',url:sourceUrl,title,quote,color:button.dataset.color,
    startPath:[],endPath:[],startOffset:global,startNodeOffset:start.offset,endNodeOffset:end.offset,
    prefix:pageText.slice(Math.max(0,global-70),global),suffix:pageText.slice(globalEnd,globalEnd+70),
    section:'Page '+activePage,
    pdfAnchor:{page:activePage,documentHash:fileHash,startSpan:start.span,endSpan:end.span,
      startOffset:start.offset,endOffset:end.offset}};
  try {
    const result=await chrome.runtime.sendMessage({type:'MARGIN_SAVE',payload});
    if(!result?.ok) throw Error(result?.error || 'PDF annotation not saved');
    hidePalette();window.getSelection()?.removeAllRanges();await loadSaved();
    activeId=result.highlight?.id||activeId;drawSidebar();
    notice(result.alreadySaved?'Already saved.':'PDF passage saved to Margin.');clearNoticeSoon();
  }catch(error){notice(error.message||'PDF highlight save failed.');}
}));
async function renderPage(pageNumber) {
  if (!pdfDoc || pageNumber<1 || pageNumber>pageCount) return;
  activePage=pageNumber;
  $('page-select').value=String(pageNumber);
  const current=++renderId;
  hidePalette();
  if (renderTask) { try{renderTask.cancel();}catch{} renderTask=null; }
  const root=$('pages');root.replaceChildren();
  const loading=document.createElement('p'); loading.className='render-loading';loading.textContent=`Rendering page ${pageNumber} of ${pageCount}…`;root.append(loading);
  try {
    const pdfPage=await pdfDoc.getPage(pageNumber);if (current!==renderId)return;
    const viewport=pdfPage.getViewport({scale:zoom});
    const scale=Math.min(window.devicePixelRatio||1,2);
    const wrapper=document.createElement('section');wrapper.className='page pdf-page';wrapper.id='page-'+pageNumber;
    wrapper.dataset.page=String(pageNumber);wrapper.style.width=viewport.width+'px';wrapper.style.height=viewport.height+'px';
    wrapper.style.setProperty('--scale-factor',String(viewport.scale));
    wrapper.style.setProperty('--total-scale-factor',String(viewport.scale));
    const canvas=document.createElement('canvas');canvas.className='pdf-canvas';
    canvas.width=Math.max(1,Math.floor(viewport.width*scale));canvas.height=Math.max(1,Math.floor(viewport.height*scale));
    canvas.style.width=viewport.width+'px';canvas.style.height=viewport.height+'px';
    const textLayer=document.createElement('div');textLayer.className='textLayer';textLayer.dataset.page=String(pageNumber);
    wrapper.append(canvas,textLayer);root.replaceChildren(wrapper);fitPage();
    const context=canvas.getContext('2d',{alpha:false});
    renderTask=pdfPage.render({canvasContext:context,viewport,transform:scale===1?null:[scale,0,0,scale,0,0]});
    await renderTask.promise;if(current!==renderId)return;
    const content=await pdfPage.getTextContent();if(current!==renderId)return;
    const layer=new pdfjs.TextLayer({textContentSource:content,container:textLayer,viewport});
    await layer.render();if(current!==renderId)return;
    textNodes=getTextNodes();pageText=textNodes.map(n=>n.data).join('');
    cachedPageText.set(pageNumber,pageText);
    renderTask=null;
    const noText = !pageText.trim();
    paint();drawSidebar();
    if (noText) notice('This page appears to contain no selectable text. Image-only scans require OCR for highlighting.');
    else notice('',false);
  }catch(error) {
    if (current!==renderId) return;
    if(error?.name==='RenderingCancelledException')return;
    notice(`Unable to render page ${pageNumber}: ${error?.message || error}`);
    console.warn('Margin PDF page failure',error);
    throw error;
  }
}
$('page-select').addEventListener('change',()=>renderPage(Number($('page-select').value)).catch(()=>{}));
$('zoom').addEventListener('change',()=>{
  zoom=Number($('zoom').value)||1;
  renderPage(activePage).catch(error=>console.warn('PDF zoom rendering',error));
});
$('page-back').addEventListener('click',()=>renderPage(Math.max(1,activePage-1)).catch(()=>{}));
$('page-forward').addEventListener('click',()=>renderPage(Math.min(pageCount,activePage+1)).catch(()=>{}));
async function findText() {
  if (!pdfDoc) return;
  const needle=$('find').value.trim().toLocaleLowerCase();if(!needle)return;
  const serial=++searchSequence;
  const resuming=findCursor.term===needle;
  const start=resuming?findCursor.page:activePage;
  notice('Searching document text…');
  for(let step=0;step<pageCount;step++) {
    if(serial!==searchSequence)return;
    const page=((start+step-1)%pageCount)+1;
    let text=cachedPageText.get(page);
    if (text===undefined) {
      const p=await pdfDoc.getPage(page),c=await p.getTextContent();
      text=c.items.map(item=>item.str||'').join('');cachedPageText.set(page,text);
    }
    const firstOffset = resuming && page===findCursor.page ? findCursor.offset+1 : 0;
    let foundAt = text.toLocaleLowerCase().indexOf(needle,firstOffset);
    // Wrap within the current page only after later pages have been checked.
    if (foundAt>=0) {
      if (page!==activePage)await renderPage(page);
      if(serial!==searchSequence)return;
      const offset=pageText.toLocaleLowerCase().indexOf(needle,firstOffset);
      findCursor={term:needle,page,offset};
      const range=rangeForGlobal(offset,offset+needle.length);
      if(range && CSS.highlights) {
        CSS.highlights.set('margin-focus',new Highlight(range));
        clearTimeout(focusTimer);focusTimer=setTimeout(()=>CSS.highlights.delete('margin-focus'),2200);
        const rect=range.getBoundingClientRect(),container=$('pages'),c=container.getBoundingClientRect();
        container.scrollTo({top:container.scrollTop+rect.top-c.top-container.clientHeight*.35,behavior:'smooth'});
      }
      notice(`Found on page ${page}.`);clearNoticeSoon();return;
    }
    if(step%25===0)notice(`Searching PDF… ${step+1} / ${pageCount} pages`);
  }
  if (resuming && findCursor.offset >= 0) {
    findCursor={term:'',page:activePage,offset:-1};
    return findText();
  }
  notice('No matching text found.');
}
$('find-next').addEventListener('click',()=>findText().catch(error=>notice(error.message)));
$('find').addEventListener('keydown',event=>{if(event.key==='Enter')findText().catch(error=>notice(error.message));});
$('download').addEventListener('click',()=>{
  if(!pdfBytes)return;
  const url=URL.createObjectURL(new Blob([pdfBytes],{type:'application/pdf'}));
  const a=document.createElement('a');a.href=url;a.download=safeTitle(title)+'.pdf';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
});
$('native').addEventListener('click',async()=>{
  if(isMimeHandler && chrome.mimeHandler?.abortAndFallbackToNativeHandler) {
    try{await chrome.mimeHandler.abortAndFallbackToNativeHandler();}catch(error){notice(error.message);}
  } else notice('Native viewer fallback is available only for an intercepted online PDF.');
});
$('print').addEventListener('click',()=>{
  notice('For complete PDF printing, select Chrome viewer, then Print.');
});
$('manual-file').addEventListener('change',async event=>{
  const file=event.target.files?.[0];if(!file)return;
  $('manual-dialog').close();isMimeHandler=false;sourceUrl='';title=file.name.replace(/\.pdf$/i,'');
  try{await prepare(await file.arrayBuffer());}catch(error){notice(error.message||String(error));}
});
async function prepare(arrayBuffer, initialPage=1) {
  if(isLoading)throw Error('PDF is already opening'); isLoading=true;
  try {
    if(arrayBuffer.byteLength>160_000_000)throw Error('PDF exceeds the 160 MB safety limit. Use Chrome viewer.');
    if(pdfDoc) { try { await pdfDoc.destroy(); } catch {} pdfDoc=null; }
    pdfBytes=new Uint8Array(arrayBuffer); // Retain for Download.
    fileHash=byteHex(await crypto.subtle.digest('SHA-256',pdfBytes));
    if (!pdfjs) {
      // Caught dynamically; missing local dependencies never silently appear as a supported PDF.
      try { pdfjs=await import('./pdf.mjs'); } catch(error) { throw new Error('Bundled PDF.js failed to import (pdf.mjs): '+(error?.message||error)); }
      pdfjs.GlobalWorkerOptions.workerSrc=chrome.runtime.getURL('pdf-viewer/pdf.worker.mjs');
    }
    $('title').textContent=title||'PDF document';
    $('source-url').textContent=sourceUrl||'Local document';
    $('download').disabled=false;
    notice('Loading PDF.js document…');
    const bytesForPdfjs=new Uint8Array(pdfBytes); // PDF.js may transfer/detach this view.
    const task=pdfjs.getDocument({data:bytesForPdfjs,
      cMapUrl:chrome.runtime.getURL('pdf-viewer/cmaps/'),cMapPacked:true,
      wasmUrl:chrome.runtime.getURL('pdf-viewer/wasm/'),
      useSystemFonts:true,isEvalSupported:false,enableXfa:false});
    pdfDoc=await task.promise;pageCount=pdfDoc.numPages;
    cachedPageText.clear();activePage=1;
    const selector=$('page-select');selector.replaceChildren();selector.disabled=false;
    for(let i=1;i<=pageCount;i++){const opt=document.createElement('option');opt.value=String(i);opt.textContent=String(i);selector.append(opt);}
    $('page-count').textContent=`of ${pageCount}`;
    await renderPage(Number.isSafeInteger(initialPage) && initialPage>=1 && initialPage<=pageCount ? initialPage : 1);
    if(isWebUrl(sourceUrl)){
      await loadSaved();
      try{const ready=await chrome.runtime.sendMessage({type:'MARGIN_READY'});
        if(ready?.highlightId)await focus(ready.highlightId);
      }catch(error){console.warn('Margin PDF jump',error);}
    }
    await chrome.storage.local.remove('margin.pdf.lastError.v1').catch(()=>{});
  } finally {isLoading=false;}
}
async function boot() {
  if (!chrome?.mimeHandler?.getStreamInfo) {
    notice('PDF interception requires Chrome 151+. You can preview a local file.');
    $('manual-dialog').showModal();return;
  }
  try {
    const info=await chrome.mimeHandler.getStreamInfo();
    if(!info?.streamUrl)throw Error('Chrome did not supply a PDF stream.');
    isMimeHandler=true;sourceUrl=normalizePdfUrl(info.originalUrl);
    try{title=decodeURIComponent(new URL(sourceUrl).pathname.split('/').pop()||'Document').replace(/\.pdf$/i,'');}
    catch{title='Document';}
    const response=await fetch(info.streamUrl); // ONE fetch. No second request for hashing.
    if(!response.ok)throw Error(`Chrome PDF stream returned ${response.status}`);
    const bytes=await response.arrayBuffer();
    // Honor shared page links without making the fragment part of the library key.
    const pageMatch=String(info.originalUrl||'').match(/#page=(\d+)(?:&|$)/i);
    await prepare(bytes,Number(pageMatch?.[1])||1);
  } catch(error) {
    const reason=String(error?.message||error||'PDF reader failure').slice(0,220);
    console.error('Margin PDF viewer failed:',reason);
    try{await chrome.storage.local.set({'margin.pdf.lastError.v1':{reason,at:Date.now(),version:chrome.runtime.getManifest().version}});}catch{}
    if(isMimeHandler) {
      try{await chrome.mimeHandler.abortAndFallbackToNativeHandler();return;}
      catch(fallbackError){notice('PDF viewer and native fallback failed: '+fallbackError.message);}
    }
    notice('Margin PDF reader failure: '+reason);
  }
}
chrome.storage?.onChanged?.addListener((changes,area)=>{
  if(area==='local' && changes[SETTINGS])setAppearance(changes[SETTINGS].newValue);
  if(area==='local' && changes[STORE]) loadSaved().catch(error=>console.warn('Margin PDF library refresh',error));
});
boot();
