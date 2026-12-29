/* Margin v0.4: account UI. Account creation never reads or sends highlights. */
const $=id=>document.getElementById(id);
let serviceUrl='',pendingEmail='';
function message(t){$('status').textContent=t||'';}
function disable(button,disabled){button.disabled=!!disabled;}
async function call(type,additional={}){
  const response=await chrome.runtime.sendMessage({type,...additional});
  if(!response?.ok)throw Error(response?.error||'Account request failed.');
  return response;
}
async function config(){
  const result=await fetch(chrome.runtime.getURL('account-config.json')).then(r=>r.json());
  serviceUrl=String(result.projectUrl||'').replace(/\/$/,'');
}
function show(status){
  $('unconfigured').hidden=!!status.configured;
  $('signed-out').hidden=!status.configured||status.signedIn;
  $('signed-in').hidden=!status.signedIn;
  $('current-email').textContent=status.signedIn?status.email:'';
  if(status.sessionExpired)message('Session expired. Use Refresh session.');
}
async function start(){
  try{await config();const result=await call('MARGIN_ACCOUNT_STATUS');show(result.status);}
  catch(error){message(error.message);}
}
async function ensurePermission(){
  const url=new URL(serviceUrl);
  if(url.protocol!=='https:'||!/^[a-z0-9-]+\.supabase\.co$/i.test(url.hostname))throw Error('Invalid account provider.');
  const allowed=await chrome.permissions.request({origins:[url.origin+'/*']});
  if(!allowed)throw Error('Account network permission was not granted. Local features remain available.');
}
$('email-form').addEventListener('submit',async event=>{
  event.preventDefault();const button=event.currentTarget.querySelector('button');disable(button,true);
  pendingEmail=$('email').value.trim();
  try{
    // The permission prompt is driven by this explicit user interaction.
    await ensurePermission();
    await call('MARGIN_ACCOUNT_REQUEST_CODE',{email:pendingEmail});
    $('code-form').hidden=false;$('code').focus();message('A sign-in code was requested. Check your email.');
  }catch(error){message(error.message);}
  finally{disable(button,false);}
});
$('code-form').addEventListener('submit',async event=>{
  event.preventDefault();const button=event.currentTarget.querySelector('button');disable(button,true);
  try{const response=await call('MARGIN_ACCOUNT_VERIFY_CODE',{email:pendingEmail,code:$('code').value.trim()});
    show(response.status);$('code').value='';message('Signed in. Your highlights remain local.');}
  catch(error){message(error.message);}
  finally{disable(button,false);}
});
$('refresh').addEventListener('click',async()=>{
  try{const r=await call('MARGIN_ACCOUNT_REFRESH');show(r.status);message('Account session refreshed.');}
  catch(error){message(error.message);}
});
$('sign-out').addEventListener('click',async()=>{
  try{const r=await call('MARGIN_ACCOUNT_SIGN_OUT');show(r.status);$('code-form').hidden=true;
    message('Signed out. Your local research library is unchanged.');}
  catch(error){message(error.message);}
});
start();
// Entirely opt-in. The backend refuses cross-account access and checks revision.
$('sync-now').addEventListener('click',async()=>{
  if(!confirm('Synchronize your private Margin library with your account? Your URLs, highlights, notes, folders and local Groups will be uploaded to your private account backup. Existing cloud highlights may be merged into this device.'))return;
  const button=$('sync-now');button.disabled=true;message('Synchronizing…');
  try{
    const r=await call('MARGIN_SYNC');
    message('Library synchronized. Cloud revision '+r.revision+'. Existing local highlights preserved.');
  }catch(error){message(error.message||'Synchronization failed. Local library preserved.');}
  finally{button.disabled=false;}
});
