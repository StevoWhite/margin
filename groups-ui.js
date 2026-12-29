/* Margin 0.6: private Groups inside the popup. No network unless user explicitly uses shared Groups. */
const MarginGroupsUI=(()=>{
  const E=(tag,cls='',text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  let local=[],remote=[],selected=null,detail=null,groupFilter='all',sort='recent',term='',chosenAuthor='',initialized=false,seq=0;
  let services=null,canUseCloud=false,cloudConfigured=false;
  const safeUrl=url=>{try{const u=new URL(url);return ['http:','https:'].includes(u.protocol)?u.href:null;}catch{return null;}};
  const site=url=>{try{return new URL(url).hostname.replace(/^www\./,'');}catch{return '';}};
  const fmt=ts=>{const d=new Date(ts);return Number.isNaN(+d)?'':d.toLocaleDateString();};
  async function cmd(type,action,payload={}){
    const r=await chrome.runtime.sendMessage({type,action,payload});
    if(!r?.ok)throw Error(r?.error||'Group operation failed.');return r;
  }
  const localCmd=(action,payload)=>cmd('MARGIN_GROUP_LOCAL',action,payload);
  const cloudCmd=(action,payload)=>cmd('MARGIN_GROUP_CLOUD',action,payload);
  function notify(msg){services?.toast?.(msg);}
  function button(label,click,cls='group-action'){
    const b=E('button',cls,label);b.type='button';b.addEventListener('click',async()=>{b.disabled=true;
      try{await click();}catch(error){notify(error.message||'Group error');}finally{b.disabled=false;}});return b;
  }
  function row(parent,...children){const r=E('div','mg-row');r.append(...children);parent.append(r);return r;}
  function download(filename,obj){
    const blob=new Blob([JSON.stringify(obj,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=E('a');a.href=url;a.download=filename;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),15000);
  }
  function createLabelInput(placeholder,max=80){const i=E('input','mg-input');i.placeholder=placeholder;i.maxLength=max;return i;}
  async function refresh(){const r=await localCmd('list');local=r.groups||[];}
  async function refreshRemote(){
    const state=await chrome.runtime.sendMessage({type:'MARGIN_ACCOUNT_STATUS'});
    cloudConfigured=!!state?.status?.configured;
    canUseCloud=!!state?.status?.signedIn && cloudConfigured;
    if(!canUseCloud){
      remote=[];initialized=true;return false;
    }
    const r=await cloudCmd('list');remote=r.result?.groups||[];initialized=true;return true;
  }
  function authorizeStatus(parent){
    const p=E('p','mg-muted', 'Shared Groups require an optional Margin account and an activated collaboration service. Local Groups work without either.');
    parent.append(p);
    parent.append(button('Account settings',()=>chrome.tabs.create({url:chrome.runtime.getURL('account.html')})));
  }
  function entryList(holder,entries,localMode){
    let available=[...entries];
    if(chosenAuthor)available=available.filter(e=>e.authorId===chosenAuthor);
    if(term.trim())available=available.filter(e=>(e.quote+' '+e.title+' '+e.url+' '+(e.authorName||'')).toLowerCase().includes(term.toLowerCase()));
    available.sort((a,b)=>sort==='oldest'?(new Date(a.postedAt)-new Date(b.postedAt)):(new Date(b.postedAt)-new Date(a.postedAt)));
    if(!available.length){holder.append(E('p','mg-muted','No contributions match this filter.'));return;}
    for(const e of available){
      const card=E('article','mg-entry');const accent=E('span','mg-accent');accent.style.background=services?.colors?.[e.color]||'#ffe167';
      const body=E('div','mg-entrybody'); const source=E('button','mg-quote',e.quote);source.title='Open source';
      source.addEventListener('click',async()=>{
        const own=localMode && e.sourceHighlightId && services?.all?.().some(h=>h.id===e.sourceHighlightId);
        try{if(own){await services.command('MARGIN_OPEN',{id:e.sourceHighlightId});window.close();}
          else{const url=safeUrl(e.url);if(url)await chrome.tabs.create({url:(e.page&&!url.includes('#')?url+'#page='+e.page:url)});}}
        catch(err){notify(err.message);}
      });
      body.append(source);
      const meta=E('div','mg-meta',`${e.authorName||'Contributor'} · ${site(e.url)}${e.page?' · p. '+e.page:''} · ${fmt(e.postedAt)}`);
      body.append(meta);
      if(e.note){const note=E('p','mg-note',e.note);body.append(note);}
      const actions=E('div','mg-entry-actions');
      actions.append(button('Copy link',async()=>{const url=safeUrl(e.url);if(url){await navigator.clipboard.writeText(url);notify('Source link copied.');}}));
      if(localMode || (detail?.group?.ownerId===detail?.userId || detail?.userId===e.authorId)){
        actions.append(button('Remove',async()=>{
          if(!confirm('Remove this passage from the group? Your private library is unaffected.'))return;
          if(localMode)await localCmd('remove',{groupId:selected.id,itemId:e.id});
          else await cloudCmd('remove',{groupId:selected.id,itemId:e.id});
          await reloadDetail();notify('Passage removed from group.');}));
      }
      body.append(actions);card.append(accent,body);holder.append(card);
    }
  }
  async function reloadDetail(){
    if(!selected)return render();
    if(selected.kind==='local'){
      await refresh();selected=local.find(g=>g.id===selected.id)||null;
      detail=selected?{group:selected,items:selected.items,members:[]}:null;
    }else{
      const r=await cloudCmd('detail',{groupId:selected.id});
      detail=r.result||null;
      if(detail?.group)selected={...selected,title:detail.group.title};
      const a=await chrome.runtime.sendMessage({type:'MARGIN_ACCOUNT_STATUS'});
      detail.userId=a?.status?.userId||'';
    }
    render();
  }
  function groupList(holder){
    const header=E('div','mg-head');header.append(E('span','mg-overline','PRIVATE RESEARCH SPACES'));
    holder.append(header);
    const actions=E('div','mg-row');holder.append(actions);
    actions.append(button('+ New local group',async()=>{
      const title=prompt('Name your research group');if(!title?.trim())return;
      const r=await localCmd('create',{title:title.trim()});await refresh();selected=local.find(x=>x.id===r.group.id);detail={group:selected,items:[],members:[]};render();
    }));
    actions.append(button('Import exchange',async()=>document.getElementById('mg-import').click()));
    const picker=E('input');picker.type='file';picker.accept='application/json,.json';picker.id='mg-import';picker.hidden=true;
    picker.addEventListener('change',async()=>{
      const file=picker.files?.[0];picker.value='';if(!file)return;
      try{if(file.size>3_000_000)throw Error('Exchange file exceeds 3 MB.');
        const bundle=JSON.parse(await file.text());
        if(!confirm('Import this shared research collection into Margin? The passages will remain separate from your private library.'))return;
        const result=await localCmd('import',{bundle});await refresh();selected=local.find(g=>g.id===result.group.id);
        detail={group:selected,items:selected.items,members:[]};render();notify(result.added+' contributions imported.');
      }catch(err){notify(err.message);}
    });holder.append(picker);
    holder.append(E('p','mg-muted','Local Groups work offline. Export a group exchange file to share selected passages with a trusted collaborator; importing merges entries without overwriting private highlights.'));
    for(const g of local){
      const a=button(`${g.title}  ·  ${g.items.length} passages`,async()=>{
        selected=g;detail={group:g,items:g.items,members:[]};groupFilter='all';chosenAuthor='';term='';render();},'mg-group-row');
      holder.append(a);
    }
    holder.append(E('div','mg-section-title','SHARED GROUPS'));
    if(canUseCloud)row(holder,
      button('Refresh shared groups',async()=>{const ok=await refreshRemote();render();notify(ok?'Shared groups refreshed.':'Sign in to access shared groups.');}),
      button('+ Create',async()=>{
        const title=prompt('Shared group title');if(!title?.trim())return;
        const name=prompt('Display name for your contributions');if(!name?.trim())return;
        const r=await cloudCmd('create',{title:title.trim(),displayName:name.trim()});
        await refreshRemote();selected={id:r.result.id,kind:'cloud'};await reloadDetail();
      }),
      button('Join by code',async()=>{
        const code=prompt('Enter your private group invitation code');if(!code?.trim())return;
        const name=prompt('Name other members will see');if(!name?.trim())return;
        const r=await cloudCmd('join',{code:code.trim(),displayName:name.trim()});
        await refreshRemote();selected={id:r.result.id,kind:'cloud'};await reloadDetail();
      })
    );
    if(!canUseCloud)authorizeStatus(holder);
    else if(!remote.length)holder.append(E('p','mg-muted','No shared Groups yet. Create one or join with a private invitation code.'));
    else for(const g of remote){holder.append(button(`${g.title} · ${g.itemCount||0} passages · ${g.memberCount||1} members`,async()=>{
      selected={...g,kind:'cloud'};chosenAuthor='';term='';await reloadDetail();},'mg-group-row'));}
  }
  function groupDetail(holder){
    if(!selected||!detail){selected=null;groupList(holder);return;}
    row(holder,button('← Groups',()=>{selected=null;detail=null;render();}));
    holder.append(E('h2','mg-title',selected.title));
    holder.append(E('p','mg-muted',selected.kind==='local'
      ?'Local group · export/import to exchange contributions'
      :'Shared group · only members can see explicitly shared passages'));
    const bar=E('div','mg-row');holder.append(bar);
    if(selected.kind==='local'){
      bar.append(button('Export exchange',async()=>{
        const r=await localCmd('export',{groupId:selected.id});
        download('margin-group-'+selected.id.slice(0,8)+'.json',r.bundle);notify('Group exchange file exported.');}));
      bar.append(button('Rename',async()=>{
        const title=prompt('Rename group',selected.title);if(title===null||!title.trim())return;
        await localCmd('rename',{groupId:selected.id,title:title.trim()});await reloadDetail();}));
      bar.append(button('Delete',async()=>{
        if(!confirm('Delete this local group and its shared copies? Original private highlights are unaffected. Export first if you need these contributions.'))return;
        await localCmd('delete',{groupId:selected.id});selected=null;detail=null;await refresh();render();}));
    }else{
      bar.append(button('Refresh',reloadDetail));
      bar.append(button('Invite',async()=>{
        const r=await cloudCmd('invite',{groupId:selected.id});
        await navigator.clipboard.writeText(r.result.code);notify('Private invitation code copied (expires in 14 days).');}));
      bar.append(button('Leave / delete',async()=>{
        const owner=detail?.group?.ownerId===detail?.userId;
        if(!confirm(owner?'Delete this shared group for every member? This cannot be undone.':'Leave this shared group?'))return;
        await cloudCmd(owner?'deleteGroup':'leave',{groupId:selected.id});selected=null;detail=null;
        await refreshRemote();render();}));
    }
    const add=E('div','mg-add');
    const select=E('select','mg-select');select.setAttribute('aria-label','Choose a saved highlight to share');
    const placeholder=E('option','', 'Choose a saved highlight…');placeholder.value='';select.append(placeholder);
    for(const h of [...(services?.all?.()||[])].sort((a,b)=>b.savedAt-a.savedAt).slice(0,2000)){
      const opt=E('option','',`${(h.title||site(h.url)).slice(0,30)} · ${h.quote.slice(0,70)}`);
      opt.value=h.id;select.append(opt);
    }
    add.append(select);
    const name=selected.kind==='local'?createLabelInput('Contributor name (optional)',80):null;
    if(name)add.append(name);
    const noteLabel=E('label','mg-note-toggle');const noteInput=E('input');noteInput.type='checkbox';
    noteLabel.append(noteInput,E('span','','Include my private note with this passage'));add.append(noteLabel);
    add.append(button('Share selected passage',async()=>{
      if(!select.value)throw Error('Choose a highlight first.');
      if(selected.kind==='local')await localCmd('add',{groupId:selected.id,highlightId:select.value,
        authorName:name.value||'You',includeNote:noteInput.checked});
      else await cloudCmd('share',{groupId:selected.id,highlightId:select.value,includeNote:noteInput.checked});
      await reloadDetail();notify('Passage added to group.');
    }));
    holder.append(add);
    const entries=detail.items||[],filterBox=E('div','mg-filters');
    const authors=E('select','mg-select');const everyone=E('option','','All members');everyone.value='';authors.append(everyone);
    for(const [id,label] of new Map(entries.map(e=>[e.authorId,e.authorName||'Contributor'])).entries()){
      const o=E('option','',label);o.value=id;authors.append(o);
    }
    authors.value=chosenAuthor;
    authors.addEventListener('change',()=>{chosenAuthor=authors.value;render();});filterBox.append(authors);
    const dateSort=E('select','mg-select');for(const [value,label] of [['recent','Newest first'],['oldest','Oldest first']]){
      const o=E('option','',label);o.value=value;dateSort.append(o);}dateSort.value=sort;
    dateSort.addEventListener('change',()=>{sort=dateSort.value;render();});filterBox.append(dateSort);
    const search=createLabelInput('Filter by source or text',160);search.value=term;
    search.addEventListener('input',()=>{term=search.value;
      // Filter the entries without destroying focus or resetting the current text input.
      const area=holder.querySelector('.mg-results');if(area){area.replaceChildren();entryList(area,entries,selected.kind==='local');}
    });filterBox.append(search);holder.append(filterBox);
    const result=E('div','mg-results');entryList(result,entries,selected.kind==='local');holder.append(result);
  }
  function render(){
    if(!services?.container)return;
    const holder=services.container;
    holder.replaceChildren();
    try{if(selected)groupDetail(holder);else groupList(holder);}
    catch(error){holder.append(E('p','mg-muted',error.message));}
  }
  async function initialize(context){services=context;await refresh();render();}
  async function show(context){services=context;
    try{
      await refresh();
      const state=await chrome.runtime.sendMessage({type:'MARGIN_ACCOUNT_STATUS'});
      cloudConfigured=!!state?.status?.configured;
      canUseCloud=!!state?.status?.signedIn && cloudConfigured;
      if(canUseCloud){try{await refreshRemote();}catch(error){notify('Shared Groups could not refresh: '+error.message);}}
      render();
    }catch(error){notify(error.message);}
  }
  return {show,render,refresh,initialize};
})();
