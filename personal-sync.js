/* Margin v0.6 opt-in personal backup synchronization; authenticated background only. */
const MarginPersonalSync=(()=>{
  async function rpc(action,payload={}){
    return MarginAccount.withAuthorized(async(api)=>{
      const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),30000);
      try{
        const response=await fetch(api.url+'/rest/v1/rpc/margin_personal_rpc',{
          method:'POST',headers:{'content-type':'application/json','apikey':api.key,
            authorization:'Bearer '+api.accessToken},body:JSON.stringify({p_action:action,p_payload:payload}),
          cache:'no-store',signal:controller.signal});
        const raw=await response.text();let result;
        try{result=JSON.parse(raw);}catch{result={};}
        if(!response.ok)throw Error('Cloud sync failed ('+response.status+'): '+
          String(result.message||'Service not deployed or permission denied.').slice(0,150));
        return result;
      }finally{clearTimeout(timeout);}
    });
  }
  return {rpc};
})();
