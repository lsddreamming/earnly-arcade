import {ORIGIN,STORAGE_KEY,verifyOwner} from './auth.mjs';

const byId=id=>document.getElementById(id);
const studio=byId('studio'),locked=byId('locked'),status=byId('gate-status'),form=byId('composer');
const messages={
  'sign-in':'Sign in with your existing Earnly account, then return here.',
  denied:'This preview is restricted to the confirmed Studio administrator.',
  unavailable:'Could not verify your account. Check your connection and try again.',
  origin:'Open this preview on earnlyarcade.com in Safari or another web browser.'
};
let epoch=0, controller=null, authorized=false;
function clearDraft(){
  form.reset();byId('draft').hidden=true;byId('draft-details').textContent='';byId('draft-prompt').textContent='';updateFormat();
}
function lock(message,clear=true){
  authorized=false;studio.hidden=true;locked.hidden=false;status.textContent=message;
  if(clear)clearDraft();
}
async function check(){
  const current=++epoch;controller?.abort();controller=new AbortController();
  lock('Checking your Earnly account…',false);
  const activeController=controller;
  const timer=setTimeout(()=>activeController.abort(),12000);
  let result='unavailable';
  try{result=await verifyOwner({origin:location.origin,storage:localStorage,signal:controller.signal});}catch{}
  finally{clearTimeout(timer);}
  if(current!==epoch)return;
  if(result!=='owner'){lock(messages[result]||messages.unavailable);return;}
  authorized=true;locked.hidden=true;studio.hidden=false;
}
function kind(){return form.elements.kind.value;}
function updateFormat(){
  byId('format').textContent=kind()==='video'?'LongCat · 480p · ~5 seconds':'FLUX · Image';
  byId('sample').dataset.ratio=byId('ratio').value;
}
form.addEventListener('change',()=>{if(authorized)updateFormat();});
form.addEventListener('submit',event=>{
  event.preventDefault();if(!authorized)return;
  const text=byId('prompt').value.trim();if(!text)return;
  byId('draft-details').textContent=[kind()==='video'?'Video':'Image',byId('ratio').value,byId('style').value].join(' · ');
  byId('draft-prompt').textContent=text;byId('draft').hidden=false;
});
byId('idea').addEventListener('click',()=>{if(authorized)byId('prompt').value='A tiny fictional explorer sails a folded paper boat across a glowing blue lake at sunset.';});
byId('check-again').addEventListener('click',check);
window.addEventListener('storage',event=>{if(event.key===STORAGE_KEY||event.key===null){lock('Account changed. Verifying…');check();}});
window.addEventListener('pagehide',()=>{++epoch;controller?.abort();lock('Checking your Earnly account…');});
window.addEventListener('pageshow',event=>{if(event.persisted)check();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){++epoch;controller?.abort();lock('Checking your Earnly account…',false);}else check();});
if(location.origin==='https://www.earnlyarcade.com')location.replace(ORIGIN+'/studio-owner-preview/');
else check();
