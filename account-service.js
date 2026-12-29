/* Margin v0.4 Account Foundation — no annotation uploads.
   Supabase Auth REST API, configured through account-config.json (public key only).
   Never include a service-role key. Session data is local to the extension. */
const MarginAccount = (() => {
  // IndexedDB belongs to the extension origin; unlike chrome.storage.local,
  // it is not exposed through the content-script storage API.
  const DB_NAME='margin.account.identity.v1';
  const STORE='sessions';
  let dbPromise;
  function openDB(){
    if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
      const req=indexedDB.open(DB_NAME,1);
      req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE);};
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(Error('Local account session storage is unavailable.'));
    }).catch(error=>{dbPromise=null;throw error;});
    return dbPromise;
  }
  async function getSession(){
    const db=await openDB();return new Promise((resolve,reject)=>{
      const req=db.transaction(STORE,'readonly').objectStore(STORE).get('current');
      req.onsuccess=()=>resolve(req.result||null);
      req.onerror=()=>reject(Error('Cannot read the local account session.'));
    });
  }
  async function putSession(value){
    const db=await openDB();return new Promise((resolve,reject)=>{
      const req=db.transaction(STORE,'readwrite').objectStore(STORE).put(value,'current');
      req.onsuccess=()=>resolve();req.onerror=()=>reject(Error('Cannot save the account session.'));
    });
  }
  async function clearSession(){
    const db=await openDB();return new Promise((resolve,reject)=>{
      const req=db.transaction(STORE,'readwrite').objectStore(STORE).delete('current');
      req.onsuccess=()=>resolve();req.onerror=()=>reject(Error('Cannot clear the account session.'));
    });
  }
  let serial=Promise.resolve();
  const exclusive=fn=>{ const p=serial.then(fn);serial=p.catch(()=>{});return p; };
  const text=(s,max=100)=>typeof s==='string'?s.slice(0,max):'';
  function cleanEmail(email) {
    const e=text(email,254).trim().toLowerCase();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))throw Error('Enter a valid email address.');
    return e;
  }
  async function config() {
    let raw={};
    try{const response=await fetch(chrome.runtime.getURL('account-config.json'));
      if(response.ok)raw=await response.json();}
    catch{};
    const url=text(raw.projectUrl,250).replace(/\/$/,'');
    const key=text(raw.publishableKey,1024);
    let valid=false;
    try{const p=new URL(url);
      valid=p.protocol==='https:' && /^[a-z0-9-]+\.supabase\.co$/i.test(p.hostname) &&
        p.pathname==='/' && !p.search && !p.hash &&
        (key.startsWith('sb_publishable_') || (key.startsWith('eyJ') && key.split('.').length===3)) &&
        !/service_role|sb_secret_/i.test(key);
    }catch{}
    return valid?{configured:true,url,key}:{configured:false};
  }
  async function current(){return getSession();}
  function publicStatus(session,configured){
    const signedIn=!!(session?.userId && session?.refreshToken);
    return {configured:!!configured,signedIn,email:signedIn?text(session.email,254):'',
      userId:signedIn?text(session.userId,128):'',
      sessionExpired:signedIn && Number(session.expiresAt||0)<=Date.now()};
  }
  async function request(api,path,payload,token=''){
    const abort=new AbortController();const timeout=setTimeout(()=>abort.abort(),15000);
    try{
      const response=await fetch(api.url+'/auth/v1/'+path,{
        method:'POST',signal:abort.signal,cache:'no-store',
        headers:{'content-type':'application/json','apikey':api.key,
          ...(token?{authorization:'Bearer '+token}:{})},
        body:JSON.stringify(payload)});
      let body={};try{body=await response.json();}catch{}
      if(!response.ok){
        const code=text(body.error_code||body.code,50);
        if(response.status===429)throw Error('Too many attempts. Try again later.');
        if(response.status===401||response.status===403)throw Error('Account service rejected this request. Check its configuration.');
        throw Error(code==='otp_expired'?'The email code expired. Request another.':
          code==='otp_disabled'?'Email sign-in is disabled on the account service.':
          'Account request failed ('+response.status+(code?', '+code:'')+').');
      }
      return body;
    }catch(error){if(error?.name==='AbortError')throw Error('Account service timed out.');throw error;}
    finally{clearTimeout(timeout);}
  }
  function sessionFrom(data,email){
    if(typeof data?.access_token!=='string'||typeof data?.refresh_token!=='string'||
      typeof data?.user?.id!=='string'||!data.user.id)throw Error('Account service did not return a valid session.');
    return {email:text(data.user?.email||email,254),userId:text(data.user.id,128),
      accessToken:data.access_token,refreshToken:data.refresh_token,
      expiresAt:Date.now()+Math.max(1,Number(data.expires_in)||3600)*1000-30000};
  }
  async function handle(message){return exclusive(async()=>{
    const action=message.type;
    const api=await config();
    if(action==='MARGIN_ACCOUNT_STATUS')return {status:publicStatus(await current(),api.configured)};
    if(action==='MARGIN_ACCOUNT_SIGN_OUT'){
      const old=await current();await clearSession();
      // Attempt server token invalidation without compromising local sign-out.
      if(api.configured && old?.accessToken)
        request(api,'logout',{},old.accessToken).catch(()=>{});
      return {status:publicStatus(null,api.configured)};
    }
    if(!api.configured)throw Error('Margin account service is not configured in this build. Your local library is unaffected.');
    if(action==='MARGIN_ACCOUNT_REQUEST_CODE'){
      const email=cleanEmail(message.email);
      await request(api,'otp',{email,create_user:true});return {sent:true};
    }
    if(action==='MARGIN_ACCOUNT_VERIFY_CODE'){
      const email=cleanEmail(message.email),code=text(message.code,12).trim();
      if(!/^\d{6,8}$/.test(code))throw Error('Enter the email verification code.');
      const data=await request(api,'verify',{email,token:code,type:'email'});
      const session=sessionFrom(data,email);await putSession(session);
      return {status:publicStatus(session,true)};
    }
    if(action==='MARGIN_ACCOUNT_REFRESH'){
      const old=await current();if(!old?.refreshToken)throw Error('Sign in to connect your account.');
      try{
        const data=await request(api,'token?grant_type=refresh_token',{refresh_token:old.refreshToken});
        const session=sessionFrom(data,old.email);await putSession(session);
        return {status:publicStatus(session,true)};
      }catch(error){if(/401|403|rejected/i.test(error.message))await clearSession();throw error;}
    }
    throw Error('Unsupported account operation.');
  });}
  // Credentials never leave the background service worker. Group networking is
  // performed here, with automatic refresh if the short-lived access token expired.
  async function withAuthorized(work){return exclusive(async()=>{
    const api=await config();if(!api.configured)throw Error('Account provider not configured. Local Groups still work.');
    let session=await current();if(!session?.refreshToken)throw Error('Sign in through Account to access shared Groups.');
    if(Number(session.expiresAt||0)<Date.now()+45000){
      const data=await request(api,'token?grant_type=refresh_token',{refresh_token:session.refreshToken});
      session=sessionFrom(data,session.email);await putSession(session);
    }
    return work({url:api.url,key:api.key,accessToken:session.accessToken,userId:session.userId});
  });}
  return {handle,withAuthorized};
})();
