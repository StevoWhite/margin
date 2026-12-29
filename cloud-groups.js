/* Margin shared Groups: authenticated RPC, never automatic library uploads. */
const MarginCloudGroups=(()=>{
  async function handle(message){
    const action=String(message.action||'');
    if(!['list','create','join','detail','invite','rename','deleteGroup','leave','share','remove'].includes(action))
      throw Error('Unknown shared group action.');
    let payload=message.payload||{};
    if(action==='share'){
      // Resolve a saved local ID inside the service worker, not from arbitrary caller data.
      const all=await chrome.storage.local.get('margin.highlights.v1');
      const h=(Array.isArray(all['margin.highlights.v1'])?all['margin.highlights.v1']:[])
        .find(h=>h.id===payload.highlightId);
      if(!h)throw Error('Saved highlight not found.');
      payload={groupId:payload.groupId,originId:h.id,url:h.url,title:h.title,
        quote:h.quote,color:h.color||'yellow',page:h.pdfAnchor?.page||null,
        note:payload.includeNote===true?String(h.note||'').slice(0,10000):''};
    }
    return MarginAccount.withAuthorized(async(api)=>{
      const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20000);
      try{
        const r=await fetch(api.url+'/rest/v1/rpc/margin_group_rpc',{
          method:'POST',headers:{'content-type':'application/json','apikey':api.key,
            authorization:'Bearer '+api.accessToken},body:JSON.stringify({p_action:action,p_payload:payload}),
          signal:controller.signal,cache:'no-store'});
        const raw=await r.text();let data;
        try{data=JSON.parse(raw);}catch{data={};}
        if(!r.ok)throw Error('Shared group request failed ('+r.status+'): '+
          String(data.message||data.hint||'Check account permissions or deployment.').slice(0,150));
        return {result:data};
      }catch(e){if(e.name==='AbortError')throw Error('Group service timed out.');throw e;}
      finally{clearTimeout(timeout);}
    });
  }
  return {handle};
})();
