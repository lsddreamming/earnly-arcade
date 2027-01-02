// Turns on the player's camera for body control, in one place for every game that uses it. The picture stays on the device.
// Only one request can be running: a second tap while the camera wakes up never starts a second camera.
const WAIT=8000;
/* video: the element to play in. go: the button that was tapped. note: where to write. live(): is the setup screen still open?
   Resolves with the stream once a real picture has arrived, or null. */
let turn=0;
export async function startCamera({video,go,note,live}){
 const me=++turn,say=t=>{note.textContent=t},end=s=>s?.getTracks().forEach(t=>t.stop()),mine=()=>me===turn&&live();let s=null;
 go.disabled=true;say('Tap Allow if your phone asks.');
 try{if(!navigator.mediaDevices?.getUserMedia)throw{name:'NotAllowedError'};s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:30}}})}
 catch(e){if(me===turn){go.disabled=false;say(e?.name==='NotFoundError'?'No camera found on this device.':"The camera isn't available here. Open this page in Safari or Chrome and tap Allow.")}return null}
 if(!mine()){end(s);return null}
 say('Starting your camera\u2026');video.srcObject=s;video.play().catch(()=>{});const t0=performance.now();let slow=false;
 while(!(video.videoWidth&&(video.readyState>1||performance.now()-t0>2500))){await new Promise(r=>setTimeout(r,80));if(!mine()){end(s);return null}
  // a phone that is slow to wake the camera keeps trying; a tap now starts over cleanly
  if(!slow&&performance.now()-t0>WAIT){slow=true;go.disabled=false;say('Your camera is taking a while. Wait a moment, or tap to try again.')}}
 go.disabled=false;say('');return s}
