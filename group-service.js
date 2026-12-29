/* Margin 0.6 group workspaces. Explicit publication only; never sync private highlights.
   All operations execute in the existing background write queue. */
const MarginGroups = (() => {
  const KEY = 'margin.groups.v1';
  const MAX_GROUPS=100, MAX_ITEMS=2000;
  const str=(v,n=160)=>typeof v==='string'?v.slice(0,n):'';
  const uuid=()=>crypto.randomUUID();
  const validId=v=>typeof v==='string' && /^[a-z0-9-]{8,128}$/i.test(v);
  const color=c=>['yellow','pink','blue','lavender'].includes(c)?c:'yellow';
  function cleanEntry(raw){
    if(!raw || !validId(raw.id) || !/^https?:\/\//i.test(raw.url||'') ||
        typeof raw.quote!=='string'||!raw.quote.trim()||raw.quote.length>3000)return null;
    return {id:raw.id,sourceHighlightId:validId(raw.sourceHighlightId)?raw.sourceHighlightId:'',
      url:str(raw.url,8192),title:str(raw.title,250),quote:raw.quote,color:color(raw.color),
      page:Number.isInteger(raw.page)&&raw.page>0?raw.page:null,
      authorId:validId(raw.authorId)?raw.authorId:'local',
      authorName:str(raw.authorName,80)||'Contributor',
      postedAt:Number.isFinite(raw.postedAt)?raw.postedAt:Date.now(),
      note:str(raw.note,10000)};
  }
  function cleanGroup(raw){
    if(!raw||!validId(raw.id)||!str(raw.title,80).trim())return null;
    return {id:raw.id,title:str(raw.title,80).trim(),kind:'local',
      createdAt:Number.isFinite(raw.createdAt)?raw.createdAt:Date.now(),
      updatedAt:Number.isFinite(raw.updatedAt)?raw.updatedAt:Date.now(),
      items:(Array.isArray(raw.items)?raw.items:[]).slice(0,MAX_ITEMS).map(cleanEntry).filter(Boolean)};
  }
  async function list(){
    const raw=(await chrome.storage.local.get(KEY))[KEY];
    return (Array.isArray(raw)?raw:[]).slice(0,MAX_GROUPS).map(cleanGroup).filter(Boolean);
  }
  const pack=groups=>({[KEY]:groups});
  function fromHighlight(h,authorName,authorId,includeNote=false){
    if(!h||!validId(h.id)||!/^https?:\/\//i.test(h.url))throw Error('Saved highlight not available.');
    return cleanEntry({id:uuid(),sourceHighlightId:h.id,url:h.url,title:h.title,quote:h.quote,
      color:h.color,page:h.pdfAnchor?.page||null,authorId:authorId||'local',authorName:authorName||'You',
      postedAt:Date.now(),note:includeNote?h.note||'':''});
  }
  async function handle(message,getAll){
    const action=message.action, p=message.payload||{};
    if(action==='list')return {groups:await list()};
    if(action==='import'){
      const input=p.bundle;
      if(!input||input.format!=='margin-group-exchange-v1'||!input.group)
        throw Error('Not a Margin group exchange file.');
      if(JSON.stringify(input).length>3_000_000)throw Error('Group exchange file is too large.');
      const incoming=cleanGroup(input.group);
      if(!incoming)throw Error('Group exchange has no valid group.');
      const groups=await list(),old=groups.find(g=>g.id===incoming.id);
      if(old){
        const ids=new Set(old.items.map(e=>e.id));
        const additions=incoming.items.filter(e=>!ids.has(e.id));
        if(old.items.length+additions.length>MAX_ITEMS)throw Error('Group item limit reached.');
        old.items.push(...additions);old.updatedAt=Date.now();
        await chrome.storage.local.set(pack(groups));return {group:old,added:additions.length};
      }
      if(groups.length>=MAX_GROUPS)throw Error('Group limit reached.');
      groups.push(incoming);await chrome.storage.local.set(pack(groups));return {group:incoming,added:incoming.items.length};
    }
    if(action==='create'){
      const title=str(p.title,80).trim();if(!title)throw Error('Enter a group name.');
      const groups=await list();if(groups.length>=MAX_GROUPS)throw Error('Group limit reached.');
      const group={id:uuid(),title,kind:'local',createdAt:Date.now(),updatedAt:Date.now(),items:[]};
      groups.push(group);await chrome.storage.local.set(pack(groups));return {group};
    }
    const groups=await list(),group=groups.find(g=>g.id===p.groupId);
    if(!group)throw Error('Group not found.');
    if(action==='export')return {bundle:{format:'margin-group-exchange-v1',version:1,
      exportedAt:new Date().toISOString(),group}};
    if(action==='rename'){
      const title=str(p.title,80).trim();if(!title)throw Error('Enter a group name.');
      group.title=title;group.updatedAt=Date.now();
    }else if(action==='delete'){
      await chrome.storage.local.set(pack(groups.filter(g=>g.id!==group.id)));
      return {deleted:true};
    }else if(action==='add'){
      if(group.items.length>=MAX_ITEMS)throw Error('This group is full.');
      const all=await getAll();const h=all.find(x=>x.id===p.highlightId);
      if(!h)throw Error('The selected highlight was not found in your library.');
      let identity=(await chrome.storage.local.get('margin.groups.authorId.v1'))['margin.groups.authorId.v1'];
      if(!validId(identity)){
        identity=uuid();await chrome.storage.local.set({'margin.groups.authorId.v1':identity});
      }
      const old=group.items.find(e=>e.sourceHighlightId===h.id && e.authorId===identity);
      if(old)return {group,alreadyShared:true};
      const entry=fromHighlight(h,str(p.authorName,80).trim()||'You',identity,p.includeNote===true);
      group.items.push(entry);group.updatedAt=Date.now();
    }else if(action==='remove'){
      group.items=group.items.filter(x=>x.id!==p.itemId);group.updatedAt=Date.now();
    }else throw Error('Unsupported group operation.');
    await chrome.storage.local.set(pack(groups));return {group};
  }
  return {handle,list,cleanGroup};
})();
