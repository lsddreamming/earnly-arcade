// Private practice shell. Only explicitly opted-in local beta career progress can persist.
const $ = id => document.getElementById(id);
const hud = $('hud'), menu = $('menu'), form = $('settings');
let scene = $('scene'); const ctx = $('radar').getContext('2d');
let compatibilityMode=false;
let guidance, renderer, game, world, cars, driveAudio, lastFrame, lastHud, stopped = false, noticeTimer, frameProfile;
let practiceWorlds,practiceFactory,rendererFactory,rendererOptions;
let careerMode=false, careerPinned=null, careerStorage=null, careerSavedSnapshot=null;
let quoteSaveStatus=null;
let betaHistoryMarked=false;
const saveMessages=Object.freeze({
  disabled:'Saving is off. Reloading starts over.',
  empty:'Saving on this device after each mission or car change.',
  loaded:'Welcome back! Your car is at Dock Gate.',
  saved:'Saved on this device.',
  unchanged:'Saved on this device.',
  unavailable:'Can’t save here. Reloading starts over.',
  'read-error':'Local test save could not be verified. Further progress is session-only.',
  invalid:'Existing local test save is invalid or incompatible. It is preserved; progress is session-only.',
  'invalid-save':'Local test progress could not be saved. Existing data was preserved.',
  conflict:'Local test save changed. Further progress is session-only. Reload to use the current save.',
  quota:'Local test save quota unavailable. Existing data preserved; progress may be lost on reload.',
  'write-error':'Local test save failed. Existing data not intentionally overwritten; progress may be lost on reload.',
});
function showSaveStatus(status) {
  setText('career-save-status',saveMessages[status]||'Session-only test progress.');
  $('career-save-status').classList.toggle('warning',!['empty','loaded','saved','unchanged','disabled'].includes(status));
}
function checkGarageSave() {
  const status=careerStorage?.check() ?? 'disabled';
  if(status!=='current') showSaveStatus(status);
  return status;
}
function persistCareer() {
  if (!careerStorage) return;
  const raw=game.exportCareerSave();
  if(raw===null||raw===careerSavedSnapshot) return;
  const status=careerStorage.save(raw);
  // A failed write is not claimed as a saved snapshot. Retrying the same
  // terminal state is unnecessary; the adapter latches unsafe storage errors.
  careerSavedSnapshot=raw;
  showSaveStatus(status);
  return status;
}
const GARAGE_WAYPOINT="garage";
const ORIENTATION_ID="MIS-HB-01";
const RACE_ID="RACE-HB-01";
// Keep the requested race while navigating to the garage for a Scout.
// A manually selected garage waypoint stays at the garage after a car swap.
const needsScout = () => careerPinned===RACE_ID && game.state.carId!=='CAR-001';
const garagePinned = () => careerPinned===GARAGE_WAYPOINT || needsScout();
const DRIFT_ID="PRACTICE-DRIFT";
const SPRINT_ID="PRACTICE-SPRINT";
const contractIds=Object.freeze([ORIENTATION_ID,"MIS-HB-02","MIS-HB-03","MIS-HB-04","MIS-HB-05","MIS-DT-01","MIS-DT-02"]);
const coarse = matchMedia('(any-pointer: coarse)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const settings = {
  time: 'day', weather: 'clear', quality: coarse.matches ? 'performance' : 'balanced',
  guidance: 'on', units: 'metric', touch: 'auto', steering: 'stick', volume: '0.65', tireEffects: 'auto',
};
const touchEnabled = () => settings.touch === 'on' || (settings.touch === 'auto' && coarse.matches);
const bars = Array.from({length: 20}, () => $('bars').appendChild(document.createElement('i')));
const routes = [...document.querySelectorAll('[data-route]')];
const pads = [...document.querySelectorAll('[data-hold]')];
const keyMap = {
  KeyW: 'throttle', ArrowUp: 'throttle', KeyS: 'brake', ArrowDown: 'brake',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'handbrake',
};
const keys = new Set(), pointers = new Map();
// BEGIN SHARED THUMB STEERING — also reused verbatim by the owner's chat test.
function makeThumbSteering(pad,knob,enabled=()=>true) {
  let pointer=null,value=0;
  const dead=.12;
  const clamp=n=>Math.max(-1,Math.min(1,n));
  function visual(fraction=0,travel=0) {
    knob.style.transform='translate(-50%, -50%) translateX('+Math.round(fraction*travel)+'px)';
    pad.classList.toggle('held',pointer!==null);
  }
  function update(event) {
    const box=pad.getBoundingClientRect();
    const travel=Math.max(1,Math.min(box.width,box.height)*.32);
    const fraction=clamp((event.clientX-box.left-box.width*.5)/travel);
    // Bend speed is proportional beyond a short neutral deadzone. Vertical
    // motion does not steer; touch can slide beyond the ring without losing it.
    value=Math.sign(fraction)*Math.max(0,(Math.abs(fraction)-dead)/(1-dead));
    visual(fraction,travel);
  }
  function release() {
    const old=pointer;pointer=null;value=0;visual();
    if(old!==null)try{if(pad.hasPointerCapture?.(old))pad.releasePointerCapture(old)}catch{}
  }
  pad.addEventListener('pointerdown',event=>{
    if(!enabled()||pointer!==null||event.button!==0||!Number.isFinite(event.clientX))return;
    event.preventDefault();pointer=event.pointerId;
    try{pad.setPointerCapture(event.pointerId)}catch{}
    update(event);
  });
  pad.addEventListener('pointermove',event=>{
    if(pointer===null||event.pointerId!==pointer||!Number.isFinite(event.clientX))return;
    if(!enabled()){release();return}
    event.preventDefault();update(event);
  });
  function end(event){if(pointer!==null&&event.pointerId===pointer)release()}
  for(const name of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(name,end);
  pad.addEventListener('contextmenu',event=>event.preventDefault());
  return {get value(){return value},release,end};
}
// END SHARED THUMB STEERING
let thumbSteering=null;
// BEGIN SHARED DRIVE PEDALS — reused verbatim in the chat test.
function makeDrivePedals(gas,drift,brake,enabled=()=>true) {
  const active=new Map();
  const pads={throttle:gas,handbrake:drift,brake};
  function values(){
    const modes=Array.from(active.values(),p=>p.mode);
    const stopping=modes.includes('brake');
    // The touch-only drift pedal co-applies throttle. Brake takes priority.
    return {throttle:+(!stopping&&(modes.includes('throttle')||modes.includes('handbrake'))),
      handbrake:+(!stopping&&modes.includes('handbrake')),brake:+stopping};
  }
  function visual(){
    const v=values();
    for(const [name,pad] of Object.entries(pads))pad.classList.toggle('held',!!v[name]);
  }
  function inside(pad,e){
    if(!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return false;
    const r=pad.getBoundingClientRect?.();
    return !!r&&e.clientX>=r.left&&e.clientX<=r.left+r.width&&e.clientY>=r.top&&e.clientY<=r.top+r.height;
  }
  function move(event){
    const p=active.get(event.pointerId);
    if(!p)return;
    if(!enabled()){release();return}
    // Only the two adjacent acceleration zones can exchange a captured
    // thumb. The separately positioned brake never activates from a swipe.
    if(p.origin==='brake')return;
    const next=inside(drift,event)?'handbrake':inside(gas,event)?'throttle':p.mode;
    if(next!==p.mode){event.preventDefault();p.mode=next;visual()}
  }
  function end(event){
    const p=active.get(event.pointerId);
    if(!p)return;
    active.delete(event.pointerId);visual();
    try{const pad=pads[p.origin];if(pad.hasPointerCapture?.(event.pointerId))pad.releasePointerCapture(event.pointerId)}catch{}
  }
  function release(){
    const previous=[...active];active.clear();visual();
    for(const [id,p] of previous)try{const pad=pads[p.origin];if(pad.hasPointerCapture?.(id))pad.releasePointerCapture(id)}catch{}
  }
  for(const [name,pad] of Object.entries(pads)){
    pad.addEventListener('pointerdown',event=>{
      if(!enabled()||event.button!==0||active.has(event.pointerId))return;
      event.preventDefault();active.set(event.pointerId,{origin:name,mode:name});
      try{pad.setPointerCapture(event.pointerId)}catch{}
      visual();
    });
    pad.addEventListener('pointermove',move);
    for(const type of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(type,end);
    pad.addEventListener('contextmenu',event=>event.preventDefault());
  }
  return {get value(){return values()},move,end,release};
}
// END SHARED DRIVE PEDALS
let drivePedals=null;


let soundOn = false, soundPending = false, soundRevision = 0, audioLoading = true;
let inspecting = false, inspectionAngle = 'side';
const inspectionAngles = Object.freeze({front:Math.PI,side:Math.PI/2,rear:0});
const currentCar = () => cars.find(car=>car.id === game.state.carId) || cars[0];

function setText(id, value) {
  if ($(id).textContent !== value) $(id).textContent = value;
}
function toast(text) {
  clearTimeout(noticeTimer);
  setText('notice', text);
  $('notice').hidden = false;
  noticeTimer = setTimeout(() => $('notice').hidden = true, 1900);
}
function formatTime(seconds) {
  return Math.floor(seconds/60) + ':' + String(Math.floor(seconds%60)).padStart(2,'0');
}
function distance(metres) {
  return settings.units === 'metric' ? Math.round(metres) + ' m' : Math.round(metres / .3048) + ' ft';
}

const activityEntries = career => [...career.entries,...(career.race?[career.race]:[])];
const completedContracts = career => career.completed.filter(id=>contractIds.includes(id)).length;
const nextContract = career => career.entries.find(entry=>entry.status==='available');

function drivingTip(m) {
  if(!m?.contract || m.id!==ORIENTATION_ID) return 'Use gas, steering and brake while moving.';
  // Navigation handles brake timing, including the approach and overshoots.
  if(m.index===2) {
    if(m.hold) return 'Wait for the bar to fill';
    return touchEnabled() ? 'Full stop inside the gold ring' : 'S brakes · Stop inside the gold ring';
  }
  if(!touchEnabled()) return 'W gas · A/D steer · S brake';
  return settings.steering==='buttons' ? 'Hold Gas · Steer with ‹ ›' : 'Hold Gas · Slide the left stick';
}

function visibleContacts(career) {
  if(!careerMode||!career||game.state.mission) return [];
  // Combine multiple contacts at the same node; the pinned contact wins.
  const nodes=new Map();
  for(const e of activityEntries(career)) {
    if(e.status==='locked'||(e.status==='completed'&&!e.repeatable)) continue;
    const old=nodes.get(e.startId);
    const pinned=e.id===careerPinned && !needsScout();
    nodes.set(e.startId,{x:e.x,z:e.z,startId:e.startId,eligible:e.eligible||!!old?.eligible,pinned:pinned||!!old?.pinned});
  }
  return [...nodes.values()];
}
function drivingSettings() {
  // Cosmetic only. Keep the actual drift/traction state and HUD feedback
  // even when a driver opts out of tire smoke, dust and skid trails.
  const driftEffects=settings.tireEffects==='on'||(settings.tireEffects==='auto'&&!reducedMotion.matches);
  const view={...settings,coastalAmbience:true,driftEffects};
  return careerMode&&!game.state.mission ? {...view,contacts:visibleContacts(game.career)} : view;
}
const sc = value => Number(value).toLocaleString('en-US')+' Street Cash';

function drawMap(state, cue, contract=null, offers=[], dealer=null, raceOffer=null) {
  // North up. Keep the current destination inside the rim, including after detours.
  const cp = state.checkpoint || contract;
  const scale = 182 / Math.max(246, cp ? Math.hypot(cp.x-state.x, cp.z-state.z) : 0);
  ctx.setTransform(1,0,0,1,248,248);
  ctx.fillStyle = '#102231';
  ctx.fillRect(-248,-248,496,496);
  ctx.save();
  ctx.scale(scale,-scale);
  ctx.translate(-state.x,-state.z);
  for (const layer of [world.water, world.buildings]) {
    ctx.fillStyle = layer === world.water ? '#07526b' : '#273e51';
    for (const {x,z,w,d} of layer) ctx.fillRect(x-w/2,z-d/2,w,d);
  }
  ctx.strokeStyle = '#7c98ac';
  ctx.lineCap = 'round';
  for (const {a,b,width} of world.roads) {
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.stroke();
  }
  if (cue && cue.points.length > 1) {
    // Constant screen width at every minimap zoom. Keep markers above the line.
    const [first,...rest] = cue.points;
    ctx.beginPath();
    ctx.moveTo(first.x,first.z);
    for (const p of rest) ctx.lineTo(p.x,p.z);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 17/scale;
    ctx.strokeStyle = '#062635';
    ctx.stroke();
    ctx.lineWidth = 10/scale;
    ctx.strokeStyle = '#52ffe0';
    ctx.stroke();
  }
  const dot = (x,z,r,color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x,z,r/scale,0,2*Math.PI);
    ctx.fill();
  };
  for (const n of world.nodes) {
    dot(n.x,n.z,9,'#041526');
    dot(n.x,n.z,5,'#aaf7ed');
  }
  // Location-based career contacts, not completion checkpoints.
  const shown=new Set();
  for(const offer of offers) {
    if(offer.status==='locked' || (offer.status==='completed'&&!offer.repeatable) || shown.has(offer.startId)) continue;
    shown.add(offer.startId);
    dot(offer.x,offer.z,12,'#093145');
    dot(offer.x,offer.z,8,'#62d9ff');
  }
  for (const opponent of state.opponents || []) {
    dot(opponent.x,opponent.z,10,'#101321');
    dot(opponent.x,opponent.z,7,'#c5a5ff');
  }
  if (cp?.parking) {
    // Scaled-up oriented bay icon remains readable on the overview minimap.
    const w=12/scale,l=20/scale,c=state.mission?.aligned?'#52ffe0':'#ffce67';
    ctx.save();ctx.translate(cp.x,cp.z);ctx.rotate(-cp.parking.heading);
    ctx.fillStyle='#051421';ctx.fillRect(-w,-l,2*w,2*l);
    ctx.strokeStyle=c;ctx.lineWidth=4/scale;ctx.strokeRect(-w,-l,2*w,2*l);
    ctx.beginPath();ctx.moveTo(0,-l*.45);ctx.lineTo(0,l*.62);
    ctx.moveTo(-w*.55,l*.07);ctx.lineTo(0,l*.62);ctx.lineTo(w*.55,l*.07);ctx.stroke();
    ctx.restore();
  } else if (cp && contract?.id!==RACE_ID && !(dealer && contract?.id===dealer.id)) {
    dot(cp.x,cp.z,22,contract?'#62d9ff80':'#ffce6780');
    dot(cp.x,cp.z,14,contract?'#62d9ff':'#ffce67');
    dot(cp.x,cp.z,6,'#463418');
  }
  if(dealer&&!state.mission) {
    // Outline preserves the co-located cyan freight contact, even when pinned.
    const x=dealer.x,z=dealer.z,w=(contract?.id===dealer.id?20:12)/scale;
    ctx.strokeStyle='#102231';ctx.lineWidth=6/scale;ctx.strokeRect(x-w,z-w,2*w,2*w);
    ctx.strokeStyle='#b6b0ff';ctx.lineWidth=3/scale;ctx.strokeRect(x-w,z-w,2*w,2*w);
  }
  if(raceOffer && raceOffer.status!=='locked' && !state.mission) {
    // A violet diamond is distinct from cyan contact dots, including shared Dock Gate.
    const x=raceOffer.x,z=raceOffer.z,w=(contract?.id===RACE_ID?25:17)/scale;
    ctx.beginPath(); ctx.moveTo(x,z+w);ctx.lineTo(x+w,z);ctx.lineTo(x,z-w);ctx.lineTo(x-w,z);ctx.closePath();
    ctx.strokeStyle='#102231';ctx.lineWidth=6/scale;ctx.stroke();
    ctx.strokeStyle='#c5a5ff';ctx.lineWidth=3/scale;ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#051421';
  ctx.beginPath();
  ctx.arc(0,-219,20,0,2*Math.PI);
  ctx.fill();
  ctx.fillStyle = '#e1f9ff';
  ctx.font = 'bold 27px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('N',0,-209);
  ctx.rotate(state.heading);
  ctx.beginPath();
  ctx.moveTo(0,-30);
  ctx.lineTo(20,21);
  ctx.lineTo(0,12);
  ctx.lineTo(-20,21);
  ctx.closePath();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#051421';
  ctx.stroke();
  ctx.fillStyle = 'white';
  ctx.fill();
}

function updateHud() {
  const s = game.state, m = s.mission, cp = s.checkpoint;
  // Static pedal outlines reinforce the nearby precision-parking prompt.
  // Never alter input, focus, timing, layout, or the keyboard-only view.
  const parkingPrompt = m?.kind === 'parking' && m.status === 'active' &&
    cp?.parking && Math.hypot(s.x-cp.x,s.z-cp.z)<=cp.radius &&
    !menu.open && !inspecting && touchEnabled() && settings.guidance === 'on'
      ? m.instruction : '';
  const pressPedal = parkingPrompt === 'Roll forward into bay' || parkingPrompt === 'Tap Gas to stop'
    ? 'throttle' : parkingPrompt === 'Reverse into bay' || parkingPrompt === 'Brake to a stop'
    ? 'brake' : '';
  const releasePedal = parkingPrompt === 'Release Gas and coast' ? 'throttle'
    : parkingPrompt === 'Release Rev and coast' || parkingPrompt === 'Release Rev, then tap Gas' ? 'brake' : '';
  for (const pad of pads) {
    pad.classList.toggle('parking-press',pad.dataset.hold===pressPedal);
    pad.classList.toggle('parking-release',pad.dataset.hold===releasePedal);
  }
  const v = Math.abs(s.speed);
  setText('speed', String(Math.round(v*(settings.units === 'metric' ? 3.6 : 3600/1609.344))));
  setText('unit', settings.units === 'metric' ? 'km/h' : 'mph');
  const warning = s.collision ? 'Impact' : s.drift > .2 && Math.abs(s.speed)>4 ? 'Drifting' : s.offroad ? 'Off road' : '';
  $('drive-status').classList.toggle('warn', !!warning);
  const turboInstalled=game.workshop?.parts.turbo===true;
  $('turbo-status').hidden=!turboInstalled;
  if(turboInstalled){setText('turbo-status',s.turboActive?'TURBO · BOOST':'TURBO · READY');$('turbo-status').classList.toggle('boost',!!s.turboActive);}
  setText('drive-status', warning || (s.turboActive?'Turbo active':s.speed < -.1 ? 'Reverse' : s.brake > 0 ? 'Brake' : currentCar().name));
  bars.forEach((bar,i) => bar.classList.toggle('lit', i < Math.round(v / (currentCar().speedLimit+(game.workshop?.parts.turbo?7:0)) * bars.length)));

  setText('district', world.districtNames?.[s.district] || (s.district === 'HB' ? 'Harbor District' : 'Downtown City'));
  const separation = n => Math.hypot(s.x - n.x,s.z - n.z);
  const nearest = world.nodes.reduce((a,b) => separation(a) < separation(b) ? a : b);
  setText('landmark', (separation(nearest) < 25 ? '' : 'Near ') + nearest.name);
  const driftRun=m?.kind==='drift',sprintRun=m?.kind==='sprint';
  $('task').classList.toggle('active', !!cp||driftRun);
  $('hold').hidden = !cp?.requiresStop&&!driftRun&&!sprintRun;
  $('hold').value = driftRun?Math.min(1,m.score/m.goal):sprintRun?(m.status==='complete'?1:(m.index-1)/m.total):m?.hold ?? 0;
  $('hold').setAttribute('aria-label',driftRun?'Drift challenge progress':sprintRun?'Sprint checkpoint progress':'Time stopped');
  const racing = m?.kind === 'race', freight=m?.kind==='freight', parcel=m?.kind==='parcel', parking=m?.kind==='parking', discovery=m?.kind==='discovery';
  const timedPractice=freight||parcel||parking||driftRun||sprintRun;
  const guidedActivity=timedPractice||discovery;
  const cargoText = freight ? ({empty:'Pickup',sealed:'Cargo sealed',damaged:'Cargo damaged',delivered:'Delivered'}[m.cargo]||'Freight') : '';
  const recoverLabel = (m?.contract || racing || guidedActivity) && m.status === 'active' ? (m?.contract&&!racing?'End contract and invalidate run (R)':racing?'End race and invalidate run (R)':driftRun?'End drift challenge (R)':sprintRun?'End sprint (R)':parcel?'End and invalidate parcel run (R)':parking?'End and invalidate parking run (R)':discovery?'End discovery run (R)':'End freight and invalidate run (R)') : 'Recover car (R)';
  if ($('recover').title !== recoverLabel) {
    $('recover').title = recoverLabel;
    $('recover').setAttribute('aria-label',recoverLabel);
  }
  // Let beginners read the controls while parked. The two tips retire at the
  // first turn and first completed stop, independent of time spent reading.
  const intro=m?.contract && m.id===ORIENTATION_ID;
  const cue = cp && !m.reentry && settings.guidance === 'on' ? guidance(s, world) : null;
  $('qualification').hidden = !cue?.alignment && (!cp || racing || guidedActivity || (intro ? m.index>2 : m.elapsed>7));
  if(!$('qualification').hidden) setText('qualification',cue?.alignment || drivingTip(m));
  if(driftRun){
    setText('distance','');
    $('bearing').style.visibility='hidden';
    setText('task-label','Drift Rush · '+Math.max(0,Math.ceil(m.limit-m.elapsed))+'s');
    setText('target',m.score+' / '+m.goal+' pts · ×'+m.combo.toFixed(1));
    setText('instruction',m.instruction);
  } else if (cp) {
    setText('distance',' · ' + distance(cue?.metres ?? separation(cp)));
    $('bearing').style.visibility = cue ? 'visible' : 'hidden';
    const aim = cue?.aim ?? cp;
    const bearing = parking && cp.parking && separation(cp)<=cp.radius ? cp.parking.heading-s.heading : Math.atan2(aim.x - s.x,aim.z - s.z) - s.heading;
    $('bearing').style.transform = 'rotate(' + bearing + 'rad)';
    setText('task-label', racing ? (m.contract?'Pier Loop · AI · Lap ':m.title+' · Lap ') + m.lap + '/' + m.laps + ' · ' + m.place + '/4 · ' + formatTime(m.elapsed) : sprintRun ? 'Sprint · Gate '+m.index+'/'+m.total+' · '+Math.max(0,Math.ceil(m.limit-m.elapsed))+'s' : freight ? cargoText + ' · ' + m.index + '/' + (m.total-1) + ' · ' + Math.max(0,Math.ceil(m.limit-m.elapsed)) + 's' : parcel ? 'Parcels ' + m.parcels + '/3 · ' + Math.max(0,Math.ceil(m.limit-m.elapsed)) + 's' : discovery ? 'Landmarks '+m.discoveries+'/2 · Explore' : parking ? 'Bays ' + m.parked + '/2 · ' + Math.max(0,Math.ceil(m.limit-m.elapsed)) + 's' : m.contact + ' · ' + m.index + '/' + (m.contract ? m.total-1 : m.total) + ' · ' + formatTime(m.elapsed));
    if(intro) setText('task-label','First mission · '+m.index+' of '+(m.total-1));
    setText('target', cp.name);
    const objective = m.hold ? 'Wait for the bar to fill' : cp.requiresStop ? 'Stop in the gold ring' : 'Drive through the gold ring';
    setText('instruction', intro && (!cue || m.hold || separation(cp)<15) ? (m.reentry || objective) : parking ? (m.hold?'Hold still — aligned':separation(cp)<=cp.radius?m.instruction:[m.instruction,cue?.text].filter(Boolean).join(' · ')) : guidedActivity ? (m.hold?'Hold still':m.instruction)+(cue?.text && !m.hold ? ' · '+cue.text:'') : m.reentry || cue?.text || objective);
  } else if (!careerMode) {
    setText('distance','');
    $('bearing').style.visibility = 'visible';
    $('bearing').style.transform = 'rotate(35deg)';
    setText('task-label', (world.cityName||'Bayglass Coast')+' · Free roam');
    setText('target',game.workshop?'Drift · Sprint · Garage':'Choose a practice route');
    setText('instruction',game.workshop?'Tap here to choose an event or upgrade':world.cityId==='meridian'?'Explore Pulse and Aurora':'Explore Harbor and Downtown');
  }
  const career=careerMode ? game.career : null;
  const dealer=career?.dealer;
  const pinned=!m && (garagePinned()&&dealer
    ? {...dealer,startId:dealer.id,startName:dealer.name,title:'Pier Garage'}
    : (career?activityEntries(career):[]).find(e=>e.id===careerPinned && e.status!=='locked' && (e.status!=='completed'||e.repeatable)));
  if(career?.wallet) setText('session-tag',sc(career.wallet.balance));
  else if(game.workshop)setText('session-tag',game.workshop.credits+' Tuning Credits');
  let contactCue=null;
  if(career && !m) {
    const open=touchEnabled()?'Tap here':'Click or press M';
    setText('task-label','Missions · '+completedContracts(career)+'/'+contractIds.length);
    if(pinned) {
      const waypoint={...pinned,id:pinned.startId,name:pinned.startName,radius:9,requiresStop:true};
      if(!pinned.eligible && settings.guidance==='on') contactCue=guidance({...s,checkpoint:waypoint,mission:{status:'active',hold:0,instruction:'Reach contact'}},world);
      setText('target',pinned.title);
      setText('distance',pinned.eligible?'':' · '+distance(contactCue?.metres??separation(pinned)));
      const action=needsScout()?' to choose Scout':careerPinned===GARAGE_WAYPOINT?' to open menu':careerPinned===RACE_ID?' to race':' to start';
      setText('instruction',pinned.eligible?open+action:pinned.nearby?pinned.explanation:(contactCue?.text||'Drive to '+pinned.startName));
      $('bearing').style.visibility=contactCue?'visible':'hidden';
      const aim=contactCue?.aim||pinned;
      $('bearing').style.transform='rotate('+(Math.atan2(aim.x-s.x,aim.z-s.z)-s.heading)+'rad)';
    } else {
      const next=nextContract(career);
      setText('distance','');
      setText('target','Free drive');
      setText('instruction',open+' for '+(next?.title||'events and cars'));
      $('bearing').style.visibility='hidden';
    }
  }
  drawMap(s, cue||contactCue, pinned||null,m?[]:career?.entries||[],dealer,career?.race);
}

function held(action) {
  for (const key of keys) if (keyMap[key] === action) return 1;
  for (const pad of pointers.values()) if (pad.dataset.hold === action) return 1;
  return drivePedals?.value[action] || 0;
}
function release() {
  keys.clear();
  pointers.clear();
  thumbSteering?.release();
  drivePedals?.release();
  for (const pad of pads) pad.classList.remove('held');
}
function controls() {
  return {
    throttle: held('throttle'), brake: held('brake'),
    steer: (held('right') - held('left')) || thumbSteering?.value || 0, handbrake: held('handbrake'),
  };
}

function harborAdvice({dealer,wallet,entries,race}) {
  if(dealer.quote) return '';
  if(dealer.owned) return 'Select either car while parked. Pier Loop requires the Scout.';
  const gap=dealer.price-wallet.balance;
  if(gap<=0) return dealer.eligible?'You can afford Harbor. Preview the price before confirming.':
    'You can afford Harbor. Stop at Pier Garage to preview the purchase.';
  const tip=race.status==='locked'?'Complete First Freight to unlock Pier Loop.':
    entries.some(e=>e.reward>0 && e.status==='completed')?'Replay a mission to earn more.':
    entries.some(e=>e.reward>0)?'Try another mission.':'Improve your best finish in Pier Loop.';
  return 'Earn '+sc(gap)+' more for Harbor. '+tip;
}
function updateDealerMenu() {
  if(!careerMode) return;
  const career=game.career, {wallet,dealer}=career;
  if(!wallet||!dealer) return;
  const active=!!game.state.mission, quote=dealer.quote;
  const selected=game.state.carId;
  const harbor=cars.find(c=>c.id==='CAR-002'),scout=cars.find(c=>c.id==='CAR-001');
  setText('wallet-total',sc(wallet.balance)+' · '+wallet.owned.length+' / 2 cars owned');
  setText('dealer-location',active?'Return to free roam to visit Pier Garage.':dealer.eligible?'Parked at Pier Garage':dealer.nearby?dealer.explanation:distance(dealer.distance)+' to Pier Garage · Stop at the violet square.');
  $('dealer-waypoint').disabled=active||dealer.eligible;
  $('dealer-waypoint').setAttribute('aria-pressed',String(garagePinned()));
  function stats(car) {
    const top=settings.units==='metric'?Math.round(car.speedLimit*3.6)+' km/h':Math.round(car.speedLimit*3600/1609.344)+' mph';
    return 'Top speed '+top+' · Handling '+car.stats.handling+' · Acceleration '+car.stats.acceleration;
  }
  setText('dealer-scout-stats',stats(scout));setText('dealer-harbor-stats',stats(harbor));
  setText('dealer-harbor-price',dealer.owned?'Owned':sc(dealer.price));
  $('dealer-scout').disabled=active||!dealer.eligible||selected==='CAR-001'||!!quote;
  $('dealer-scout').setAttribute('aria-pressed',String(selected==='CAR-001'));
  $('dealer-harbor').disabled=active||!!quote||(dealer.owned?(!dealer.eligible||selected==='CAR-002'):!dealer.canBuy);
  $('dealer-harbor').setAttribute('aria-pressed',String(selected==='CAR-002'));
  setText('dealer-scout',selected==='CAR-001'?'Driving Scout':'Select Scout');
  setText('dealer-harbor',dealer.owned?(selected==='CAR-002'?'Driving Harbor':'Select Harbor'):'Check price');
  setText('dealer-availability',harborAdvice(career));
  $('dealer-confirmation').hidden=!quote;
  $('dealer-confirm').disabled=!quote;
  $('dealer-cancel').disabled=!quote;
  const scope=quoteSaveStatus==='current'?'':' This purchase lasts for this session only.';
  setText('dealer-quote',quote?'Buy Bayline Harbor for '+sc(quote.price)+'? Balance after purchase: '+sc(quote.after)+'.'+scope:'');
}
function expireGarageQuote(message) {
  if(!careerMode || !menu.open || !game.cancelQuote()) return;
  setText('dealer-message',message);
  updateDealerMenu();
}
function chooseGarageCar(id) {
  if(!careerMode||!menu.open||game.state.mission) return;
  if(game.selectOwnedCar(id)) {
    setText('career-message','');
    if(needsScout()) setText('career-message','Pier Loop requires the Bayline Scout.');
    setText('dealer-message','Now driving '+currentCar().name+'.');
    persistCareer();
    release();frameProfile?.discontinuity();
    try { renderer.render(game.state,drivingSettings()); } catch(error){fail(error);return;}
    updateHud();updateCareerMenu();
  } else { setText('dealer-message','Stop at Pier Garage and choose an owned car.');updateDealerMenu(); }
}
const missionTips={
  'MIS-HB-01':'Follow the gold rings. Stop when the game says Stop. Take your time!',
  'MIS-HB-02':'Pick up the box. Deliver it without crashing in 60 seconds.',
  'MIS-HB-03':'Pick up 3 packages. Bring them to the garage in 75 seconds.',
  'MIS-HB-04':'Park in both spaces. Point your car the way the arrows face.',
  'MIS-HB-05':'Stop at the lookout and the plaza. Take your time!',
  'MIS-DT-01':'Follow the rings around town. Stop at the marked places.',
  'MIS-DT-02':'Pick up the boxes. Get to Civic Circle in 75 seconds.',
  'RACE-HB-01':'Race 3 cars. Finish 2 laps in 4 minutes.'
};
function showNextMission(career) {
  const button=$('quick-mission');
  button.hidden=true;
  if(game.state.mission) {
    setText('activity-title',game.state.mission.id===ORIENTATION_ID?'First mission':game.state.mission.title);
    return;
  }
  if(garagePinned()){
    setText('activity-title','Pier Garage');
    setText('brief',career.dealer.eligible?'Choose a car or buy a new one.':'Stop at the purple square to change cars.');
    button.hidden=false;
    button.textContent=career.dealer.eligible?'Choose a car':'Drive to garage';
    button.onclick=()=>{if(career.dealer.eligible) openGarage(); else resume();};
    return;
  }
  const next=activityEntries(career).find(e=>e.id===careerPinned)||nextContract(career);
  if(!next){
    setText('activity-title','All missions done!');
    setText('brief','Pick a race or replay a mission below.');
    return;
  }
  const first=next.id===ORIENTATION_ID;
  setText('activity-title',first?'First mission':next.title);
  setText('brief',next.eligible?missionTips[next.id]:'Drive to '+next.startName+'. Stop there and tap the goal at the top.');
  button.hidden=false;
  button.textContent=next.eligible?(first?'Start first mission':next.id===RACE_ID?'Start race':'Start mission'):'Show route to '+next.startName;
  button.onclick=()=>chooseContract(next.id);
}
function openGarage(){
  $('career-garage').open=true;
  $('career-garage-title').focus();
  $('career-garage').scrollIntoView({block:'start'});
}
function updateCareerMenu() {
  if(!careerMode) return;
  const career=game.career;
  const hasMission=!!game.state.mission;
  showNextMission(career);
  $('mission-list').hidden=hasMission;
  $('career-garage').hidden=hasMission;
  setText('career-progress',completedContracts(career)+' / '+contractIds.length+' missions done');
  for(const entry of career.entries) {
    const button=$('contract-'+entry.id);
    const locked=entry.status==='locked';
    const spent=entry.status==='completed'&&!entry.repeatable;
    button.disabled=hasMission||locked||spent;
    button.setAttribute('aria-pressed',String(entry.id===careerPinned));
    const status=locked?'Locked · '+entry.explanation:spent?'Done':hasMission?'Finish your drive first':
      entry.eligible?'Start now':entry.nearby?entry.explanation:'Show route to '+entry.startName+' · '+distance(entry.distance);
    const prize=entry.reward>0?'Earn '+sc(entry.reward):'Play again for fun';
    setText('contract-info-'+entry.id,locked||spent||hasMission?status:status+' · '+prize+' · '+missionTips[entry.id]);
  }
  const race=career.race;
  if(race) {
    const card=$('contract-'+RACE_ID);
    card.disabled=hasMission||race.status==='locked';
    card.setAttribute('aria-pressed',String(careerPinned===RACE_ID && !needsScout()));
    const status=race.status==='locked'?'Finish First Freight to unlock this race.':hasMission?'Finish your drive first':
      game.state.carId!=='CAR-001'?'Choose the Scout at Pier Garage.':race.eligible?'Start race':'Show route to Dock Gate';
    setText('contract-info-'+RACE_ID,card.disabled?status:status+' · 2 laps · 3 other cars · 4 minutes.'+
      (race.bestPlace?' Best place: '+race.bestPlace+'.':'')+(race.reward?' Win up to '+sc(race.reward)+'.':' Play again for fun.'));
  }
  $('clear-contract').disabled=hasMission||!careerPinned;
  updateDealerMenu();
}
function chooseContract(id) {
  if(!careerMode||!menu.open||game.state.mission) return;
  const entry=activityEntries(game.career).find(e=>e.id===id);
  if(!entry||entry.status==='locked'||(entry.status==='completed'&&!entry.repeatable)) return;
  if(id===RACE_ID&&game.state.carId!=='CAR-001') {
    careerPinned=RACE_ID;
    setText('career-message','Pier Loop requires the Bayline Scout. Select it at Pier Garage.');
    if(game.career.dealer?.eligible) {updateCareerMenu();openGarage();}
    else resume();
    return;
  }
  if(entry.eligible) {
    const pendingQuote=game.career.dealer?.quote;
    if(game.acceptContract(id)) {
      if(pendingQuote) setText('dealer-message','Purchase cancelled.');
      careerPinned=null;
      setText('career-message','');
      resume();
      if(entry.id!==ORIENTATION_ID) toast(entry.id===RACE_ID?'Offline AI · Pier Loop':entry.contact+' · '+entry.title);
      return;
    }
    setText('career-message',entry.id===RACE_ID?'Cannot enter yet. Stop at Dock Gate in the Scout.':'Cannot accept yet. Stop at the contact and try again.');
    updateCareerMenu();
    return;
  }
  careerPinned=id;
  resume();
}
function updateCityChoices() {
  const future=world.cityId==='meridian';
  $('city-select').hidden=careerMode;
  $('city-bayglass').setAttribute('aria-pressed',String(!future));
  $('city-meridian').setAttribute('aria-pressed',String(future));
  for(const route of routes) route.hidden=careerMode||(route.dataset.route===DRIFT_ID?!game.workshop:route.dataset.route===SPRINT_ID?!game.workshop?.sprintAvailable:future&&route.dataset.route!==RACE_ID);
  setText('race-route-detail',future?'Pulse · 2 laps · 4 min limit · 3 AI rivals':'Harbor · 2 laps · 4 min limit · 3 visible AI rivals');
  setText('race-route-name',future?'Meridian Circuit (unranked)':'Pier Loop (unranked)');
  setText('practice-description',future?'Race three AI rivals or explore both futuristic districts in free roam. Unranked local practice; no rewards. Recovery invalidates the race.':'Choosing a route restarts you at its first marker. Pier Loop, First Freight, Pier Pickup and Crane Row Precision are unranked local practice, without career prerequisites or rewards. Recovery invalidates these activities.');
  if(game.workshop)setText('practice-description','First clears per city: Drift Rush 450 TC, Cross-City Sprint 350 TC, circuit 250–400 TC. Spend at the garage. No accounts or real rewards.');
  setText('inspect-location',(future?'Pulse Gate':'Dock Gate')+' · Local test drive');
  updateWorkshop();
}
function chooseCity(id){
  if(careerMode||stopped||!menu.open||!practiceWorlds?.[id]||world===practiceWorlds[id])return;
  release();silenceSound();frameProfile?.discontinuity();
  try{
    const next=practiceWorlds[id], nextGame=practiceFactory(next);
    renderer.dispose();
    renderer=rendererFactory(scene,next,rendererOptions);
    game=nextGame;world=next;
    settings.time=id==='meridian'?'night':'day';
    settings.weather=id==='meridian'?'rain':'clear';
    lastFrame=lastHud=undefined;
    menu.close();
    applySettings();
    if(!stopped)pause();
  }catch(error){fail(error);}
}
function updateWorkshop(){
  const shop=game.workshop;
  $('tuning-garage').hidden=$('garage-jump').hidden=!shop;
  menu.classList.toggle('workshop',!!shop);
  if(!shop)return;
  setText('garage-jump','Performance garage · '+shop.credits+' TC');
  setText('tuning-status','Parts are per car. Installing returns you to the city start. Free roam only.');
  setText('test-drive-note','Both cars can drift and race in unranked practice. Parts are specific to each car. Changing cars or installing parts starts from the city gate.');
  setText('tuning-balance',shop.credits+' TC · '+currentCar().name);
  setText('tuning-record',(shop.bestDriftTime?'Drift best: '+formatTime(shop.bestDriftTime):'Drift Rush · 450 TC')+' · '+(shop.bestSprintTime?'Sprint best: '+formatTime(shop.bestSprintTime):'Sprint · 350 TC'));
  for(const [id,price] of [['turbo',450],['drift',300],['brakes',250]]){
    const button=$('tune-'+id),installed=shop.parts[id];
    button.disabled=!!game.state.mission||installed||shop.credits<price;
    button.setAttribute('aria-pressed',String(installed));
    setText('tune-'+id,installed?'Installed':shop.credits<price?'Need '+(price-shop.credits)+' TC':'Install · '+price+' TC');
  }
  for(const [id,price] of [['factory',0],['midnight',0],['electric',120],['violet',180],['pearl',200]]){
    const button=$('paint-'+id),owned=shop.ownedPaints.includes(id),selected=shop.paintId===id;
    button.disabled=!!game.state.mission||(!owned&&shop.credits<price);
    button.setAttribute('aria-pressed',String(selected));
    setText('paint-status-'+id,selected?'Selected':owned?'Owned':shop.credits<price?'Need '+(price-shop.credits)+' TC':price+' TC');
  }
  for(const [id,price] of [['blue',0],['off',0],['violet',100],['red',100],['green',120]]){
    const button=$('neon-'+id),owned=shop.ownedNeons.includes(id),selected=shop.neonId===id;
    button.disabled=!!game.state.mission||(!owned&&shop.credits<price);
    button.setAttribute('aria-pressed',String(selected));
    setText('neon-status-'+id,selected?'Selected':owned?'Owned':shop.credits<price?'Need '+(price-shop.credits)+' TC':price+' TC');
  }
}
function applyNeon(id){
  if(careerMode||!menu.open||!game.workshop||!game.selectNeon(id))return;
  release();
  try{renderer.render(game.state,drivingSettings());}catch(error){fail(error);return;}
  updateWorkshop();updateHud();
  setText('tuning-status',id==='off'?'Underglow switched off.':'Underglow applied. Looks best at night!');
}
function applyPaint(id){
  if(careerMode||!menu.open||!game.workshop||!game.selectPaint(id))return;
  release();
  try{renderer.render(game.state,drivingSettings());}catch(error){fail(error);return;}
  updateWorkshop();updateHud();
  setText('tuning-status','Paint applied. Inspect your car or resume!');
}
function installPart(id){
  if(careerMode||!menu.open||!game.workshop||!game.install(id))return;
  release();frameProfile?.discontinuity();
  try{renderer.render(game.state,drivingSettings());}catch(error){fail(error);return;}
  updateWorkshop();updateVehicleChoices();updateHud();
  setText('tuning-status','Part installed. Resume and feel the difference!');
}
function updateVehicleChoices() {
  const s = game.state, selected = s.carId === 'CAR-002' ? 'CAR-002' : 'CAR-001';
  const canChoose = !s.mission;
  for (const [id,button] of [['CAR-001',$('drive-scout')],['CAR-002',$('drive-harbor')]]) {
    button.disabled = !canChoose;
    button.setAttribute('aria-pressed',String(id===selected));
  }
  $('inspect-car').disabled = !canChoose;
  const c=currentCar();
  setText('vehicle-status',c.name + (canChoose?' · Ready for test drive':' · Return to free roam to switch'));
  setText('vehicle-stats','Provisional F-class ratings — speed '+c.stats.speed+', acceleration '+c.stats.acceleration+', handling '+c.stats.handling+', braking '+c.stats.braking+', off-road traction '+c.stats.offroad_traction+'.');
}
// Keep this tab's mute switch separate from local career progress.
const muteKey='earnly-street-racing:muted';
let muted=false, soundTimer, warmContext;
try { muted=sessionStorage.getItem(muteKey)==='1'; } catch { /* Memory only. */ }
function showSound(status) {
  $('sound-toggle').setAttribute('aria-pressed',String(!muted));
  setText('sound-toggle',muted?'Turn sound on':'Mute sound');
  setText('sound-status',status || (muted?'Sound is off.':audioLoading?'Getting sound ready…':
    !driveAudio?'Sound is unavailable. You can still drive.':'Sound starts when you drive.'));
}
function silenceSound() {
  clearTimeout(soundTimer);
  if (warmContext) {
    try { warmContext.close()?.catch(()=>{}); } catch { /* optional audio */ }
    warmContext=undefined;
  }
  soundRevision++;
  soundOn=soundPending=false;
  try { driveAudio?.silence(); } catch { /* optional audio */ }
}
async function startDrivingSound() {
  if (muted || stopped || inspecting || document.hidden || menu.open || soundOn || soundPending) return;
  // If the optional module is still downloading, unlock a silent context
  // inside the tap. Hand it to the mixer only if this drive is still active.
  if (!driveAudio) {
    if (audioLoading && !warmContext) {
      try {
        const Audio=window.AudioContext || window.webkitAudioContext;
        if (Audio) {
          warmContext=new Audio();
          warmContext.resume()?.catch(()=>{});
        }
      } catch { silenceSound(); }
    }
    return;
  }
  const revision=++soundRevision;
  soundPending=true;
  // A browser can leave an interrupted resume unresolved indefinitely.
  soundTimer=setTimeout(()=>{
    if (revision===soundRevision && soundPending) silenceSound();
  },4000);
  let ok=false;
  try { ok=await driveAudio.enable(); } catch { /* Driving still works. */ }
  if (revision!==soundRevision) return;
  clearTimeout(soundTimer);
  soundPending=false;
  soundOn=ok===true && !muted && !stopped && !document.hidden && !menu.open && !inspecting;
  if (!soundOn) {
    silenceSound();
    showSound('No sound yet. Tap Gas to try again.');
  } else showSound();
}
function toggleSound() {
  if (stopped || inspecting || !menu.open || document.hidden) return;
  muted=!muted;
  try {
    if(muted) sessionStorage.setItem(muteKey,'1');
    else sessionStorage.removeItem(muteKey);
  } catch { /* Memory only. */ }
  silenceSound();
  showSound();
}
function chooseVehicle(id) {
  if (careerMode || !menu.open || !game.selectCar(id)) return;
  release();
  frameProfile?.discontinuity();
  try { renderer.render(game.state,drivingSettings()); } catch (error) { fail(error); return; }
  updateVehicleChoices();
  updateHud();
  resume();
  toast(id==='CAR-002'?'Bayline Harbor · Unowned test drive':'Bayline Scout · Practice');
}
function drawInspection() {
  renderer.render(game.state,{...settings,inspectAngle:inspectionAngles[inspectionAngle],inspectFit:true});
  for (const angle of Object.keys(inspectionAngles)) $('inspect-'+angle).setAttribute('aria-pressed',String(angle===inspectionAngle));
}
function startInspection() {
  if (careerMode || !menu.open || game.state.mission) return;
  silenceSound();
  release();
  frameProfile?.discontinuity();
  game.reset();
  inspecting=true;
  inspectionAngle='side';
  menu.close();
  hud.hidden=true;
  $('inspection').hidden=false;
  setText('inspect-name',currentCar().name);
  try { drawInspection(); } catch(error) { fail(error); return; }
  $('inspect-exit').focus?.();
}
function endInspection() {
  if (!inspecting) return;
  release();
  inspecting=false;
  $('inspection').hidden=true;
  hud.hidden=false;
  try { renderer.render(game.state,drivingSettings()); } catch(error) { fail(error); return; }
  lastFrame = lastHud = undefined;
  updateHud();
  pause();
  $('inspect-car').focus?.();
}
function pause() {
  silenceSound();
  if (menu.open || stopped || inspecting) return;
  $('notice').hidden=true;
  release();
  frameProfile?.discontinuity();
  const m = game.state.mission;
  const finished = m && m.status !== 'active';
  const race = m?.kind === 'race', freight=m?.kind==='freight', parcel=m?.kind==='parcel', parking=m?.kind==='parking', discovery=m?.kind==='discovery';
  setText('menu-title', finished ? race ? (m.status === 'complete' ? 'Race finished' : 'Race invalid or unfinished') : (m.status === 'complete' ? 'Route complete' : 'Route failed') : 'Paused');
  setText('resume', finished ? 'Keep driving' : 'Resume');
  if(!careerMode) setText('brief', finished
    ? m.title + ' · ' + formatTime(m.elapsed) + ' · ' + (race ? (m.status === 'complete' ? 'Place ' + m.place + ' of 4. ' : '') + m.instruction + ' Unranked practice; no rewards.' : m.status === 'complete' ? (freight?m.instruction+' No rewards.':parcel?'Three parcels handed in. No rewards.':parking?'Both bays parked. No rewards.':discovery?'Both shoreline landmarks discovered. No rewards.':'All markers reached.') : m.instruction)
    : (m ? m.instruction + '. ' : '') + (race ? 'Follow the gold marker. Race three non-contact 3D AI rivals; violet dots mark them on the minimap. Time limit: 4 minutes. Recovery invalidates the race.' : m?.id==='MIS-DT-02' ? 'Load boxes at Market Square, cross Skybridge and pass Neon Avenue. Stop at Civic Circle within 75 seconds. Loaded impacts or recovery end the run. No rewards.' : freight ? 'Collect the crate, follow the marked route and stop at the warehouse. Avoid impacts with cargo aboard. 60-second limit; recovery invalidates the run. No rewards.' : parcel ? 'Collect all three parcels in order, then stop at Pier Garage to hand them in. 75-second limit; recovery invalidates the run. No rewards.' : parking ? 'Park fully inside both marked bays, with the nose facing the arrow. Stop and hold for 0.75 seconds at each. 90-second limit; recovery invalidates the run. No rewards.' : discovery ? 'Explore the shoreline. Stop at Seawall Lookout and Ferry Plaza and hold still at each. No time limit or rewards. Recovery invalidates the run.' : 'Use the throttle, steering and brake while moving. Follow the gold marker.'));
  if(!careerMode&&game.workshop){
    const receipt=m?.tuningReceipt;
    if(m?.kind==='drift'){
      setText('menu-title',finished?(m.status==='complete'?'Drift challenge complete!':'Drift challenge ended'):'Drift Rush paused');
      setText('brief',m.score+' / '+m.goal+' points · '+formatTime(m.elapsed)+' · Best combo ×'+m.bestCombo.toFixed(1)+'. '+m.instruction+(receipt?' '+(receipt.delta?'Earned '+receipt.delta+' TC!':'Award already claimed in this city.'):''));
    }else if(m?.kind==='sprint'){
      setText('menu-title',finished?(m.status==='complete'?m.medal+' medal!':'Sprint ended'):'Cross-City Sprint paused');
      setText('brief',(m.status==='complete'?'All 5 gates cleared':('Gate '+m.index+' / '+m.total))+' · '+formatTime(m.elapsed)+' · '+m.instruction+(receipt?' '+(receipt.delta?'Earned '+receipt.delta+' TC!':'Award already claimed in this city.'):'')+(finished?'':' Gold ≤55s · Silver ≤70s · Bronze ≤90s.'));
    }else if(m?.kind==='race'&&finished&&receipt){
      setText('brief',m.title+' · Place '+m.place+' of 4 · '+formatTime(m.elapsed)+' · '+(receipt.delta?'Earned '+receipt.delta+' TC!':'Award already claimed in this city.'));
    }
  }
  updateCityChoices();
  for (const route of routes) route.classList.toggle('selected', route.dataset.route === m?.id);
  $('retry').hidden = !m || !!m.contract;
  if(careerMode) {
    setText('career-message','');
    setText('dealer-message','');
    if(m?.contract) {
      const career=game.career,receipt=career.wallet?.receipt;
      const completion=m.kind==='race'?'Offline AI race complete · Place '+m.place+' of 4 · '+formatTime(m.elapsed)+' · '+m.instruction+' · ':'Mission done! ';
      const complete=receipt?.contractId===m.id&&receipt.delta>0
        ? completion+'earned '+sc(receipt.delta)+' · balance '+sc(receipt.balance)+'.'
        : completion+'No extra cash this time.';
      const next=nextContract(career);
      const after=m.id===ORIENTATION_ID?' Next up is First Freight at Pier Garage.':
        m.id==='MIS-HB-02'?' You unlocked Pier Pickup and the Pier Loop race!':
        next?' Next up is '+next.title+' at '+next.startName+'.':'';
      const failed=m.instruction+(!race&&!m.instruction.includes('Return to')&&!m.instruction.includes('Retry from')?' Return to the contact to try again.':'')+' Try again to earn cash.';
      const active=m.id===ORIENTATION_ID ? (game.state.checkpoint?.requiresStop?'Stop in the gold ring. Wait for the bar to fill.':'Drive through the next gold ring.') : m.instruction;
      setText('brief',finished?(m.status==='complete'?complete+after:failed):active);
    }
    updateCareerMenu();
  }
  $('roam').hidden = !m || finished || !!m.contract;
  $('reset').hidden = !!finished;
  setText('reset', m && !finished ? (race?'End race':'End mission') : 'Reset car');
  updateVehicleChoices();
  updateWorkshop();
  showSound();
  for(const panel of menu.querySelectorAll('details')) panel.open=false;
  menu.showModal();
  menu.scrollTop = 0;
}
function resume() {
  if(!betaHistoryMarked){window.EarnlyPlayHistory?.mark('earnlyStreetRacing');betaHistoryMarked=true;}
  silenceSound();
  if(careerMode&&game.cancelQuote()) setText('dealer-message','Purchase cancelled.');
  const m = game.state.mission;
  if (m && m.status !== 'active') game.cancelMission();
  release();
  menu.close();
  void startDrivingSound();
  document.activeElement?.blur();
  lastFrame = lastHud = undefined;
  updateHud();
}
function recover() {
  silenceSound();
  const invalidates = (game.state.mission?.contract || ['race','freight','parcel','parking','discovery','drift','sprint'].includes(game.state.mission?.kind)) && game.state.mission.status === 'active';
  if(careerMode&&game.cancelQuote()) setText('dealer-message','Purchase cancelled.');
  game.reset();
  if (invalidates) {
    if (menu.open) menu.close();
    pause();
    return;
  }
  resume();
  toast(careerMode?'Recovery complete':game.state.checkpoint ? 'Back at the last marker' : 'Back at '+world.nodes[0].name);
}
function applySettings() {
  for (const [key, value] of Object.entries(settings)) form.elements.namedItem(key).value = value;
  const touch = touchEnabled();
  release();
  hud.classList.toggle('touch', touch);
  hud.classList.toggle('digital-steering', settings.steering==='buttons');
  try {
    renderer.resize();
    if(inspecting) drawInspection();
    else renderer.render(game.state,drivingSettings());
  } catch(error) { fail(error); return; }
  updateHud();
}

function bindControls() {
  thumbSteering=makeThumbSteering($('steer-stick'),$('steer-knob'),()=>
    !stopped&&!inspecting&&!menu.open&&settings.steering==='stick');
  // Retry on a real driving gesture after an interruption or slow module load.
  const pedal=name=>pads.find(pad=>pad.dataset.hold===name);
  for (const event of ['pointerdown','pointerup'])
    pedal('throttle').addEventListener(event,startDrivingSound);
  drivePedals=makeDrivePedals(pedal('throttle'),pedal('handbrake'),pedal('brake'),()=>
    !stopped&&!inspecting&&!menu.open);
  // Pointer capture is primary; window release/move handles browsers losing capture.
  window.addEventListener('pointermove',event=>drivePedals.move(event));
  for(const name of ['pointerup','pointercancel'])window.addEventListener(name,event=>{
    thumbSteering.end(event);drivePedals.end(event);
    const pad=pointers.get(event.pointerId);
    if(pad){pointers.delete(event.pointerId);pad.classList.toggle('held',[...pointers.values()].includes(pad))}
  });
  for (const pad of pads.filter(p=>['left','right'].includes(p.dataset.hold))) {
    pad.addEventListener('pointerdown', event => {
      event.preventDefault();
      if (menu.open || inspecting || stopped || event.button !== 0) return;
      try{pad.setPointerCapture(event.pointerId)}catch{}
      pointers.set(event.pointerId,pad);
      pad.classList.add('held');
    });
    for (const event of ['pointerup','pointercancel','lostpointercapture']) {
      pad.addEventListener(event, e => {
        pointers.delete(e.pointerId);
        pad.classList.toggle('held', [...pointers.values()].includes(pad));
      });
    }
    pad.addEventListener('contextmenu', e => e.preventDefault());
  }
  window.addEventListener('keydown', e => {
    if (stopped || e.altKey || e.metaKey || e.ctrlKey || menu.open) return;
    if (inspecting) { if (e.code==='Escape') {e.preventDefault();endInspection();} return; }
    if (keyMap[e.code]) {
      if (e.code === 'Space' && document.activeElement?.matches('button:focus-visible')) return;
      e.preventDefault();
      if (!e.repeat) { keys.add(e.code); void startDrivingSound(); }
      return;
    }
    if (e.repeat) return;
    switch (e.code) {
      case 'KeyR': recover(); break;
      case 'KeyU': $('dashboard').click(); break;
      case 'KeyM':
      case 'Escape': e.preventDefault(); pause(); break;
    }
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  function interrupt() {
    // The purchase menu is already paused, including across a page restore.
    expireGarageQuote('Purchase cancelled. Preview the price again to continue.');
    pause();
  }
  window.addEventListener('blur', interrupt);
  window.addEventListener('pagehide', event => {
    interrupt();
    if (!event.persisted) { try { driveAudio?.dispose(); } catch { /* optional audio */ } }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) interrupt(); });
  menu.addEventListener('cancel', e => { e.preventDefault(); resume(); });
  $('task').onclick = $('pause').onclick = pause;
  $('sound-toggle').onclick = toggleSound;
  $('recover').onclick = $('reset').onclick = recover;
  $('resume').onclick = () => {
    if(careerMode && !betaHistoryMarked && !game.state.mission && careerPinned===ORIENTATION_ID) careerPinned=null;
    resume();
  };
  $('roam').onclick = () => { game.cancelMission(); resume(); };
  $('retry').onclick = () => { if (!careerMode && game.state.mission && game.startMission(game.state.mission.id)) resume(); };
  for(const id of [...contractIds,RACE_ID]) $('contract-'+id).onclick=()=>chooseContract(id);
  $('clear-contract').onclick=()=>{ if(careerMode&&!game.state.mission){careerPinned=null;setText('career-message','Route removed.');updateCareerMenu();} };
  $('dealer-waypoint').onclick=()=>{if(careerMode&&menu.open&&!game.state.mission){careerPinned=GARAGE_WAYPOINT;resume();}};
  $('dealer-scout').onclick=()=>chooseGarageCar('CAR-001');
  $('dealer-harbor').onclick=()=>{
    if(!careerMode||!menu.open||game.state.mission) return;
    if(game.career.dealer.owned) chooseGarageCar('CAR-002');
    else {
      const quote=game.quoteHarbor();
      if(quote) quoteSaveStatus=checkGarageSave();
      setText('dealer-message',quote?'':'Park at Pier Garage and earn enough test cash first.');
      updateDealerMenu();
      if(quote) $('dealer-quote').focus?.();
    }
  };
  $('dealer-cancel').onclick=()=>{if(careerMode&&menu.open){game.cancelQuote();setText('dealer-message','Purchase cancelled.');updateDealerMenu();$('dealer-harbor').focus?.();}};
  $('dealer-confirm').onclick=()=>{
    if(!careerMode||!menu.open) return;
    const quote=game.career.dealer.quote;
    if(!quote) return;
    // Never silently change a saved preview to a session-only purchase.
    if(checkGarageSave()!==quoteSaveStatus) {
      expireGarageQuote('Purchase cancelled. Reload to check your local save or preview again for this session only.');
      $('dealer-harbor').focus?.();
      return;
    }
    const receipt=game.confirmPurchase(quote.id);
    const status=receipt && persistCareer();
    setText('dealer-message',!receipt?'Purchase not completed. Review location and balance.':
      status==='saved'||status==='unchanged'?'Bayline Harbor is now owned. Select it to drive.':
      'Bayline Harbor is available in this session. '+saveMessages[status||'disabled']);
    updateDealerMenu();updateHud();
    $('dealer-harbor').focus?.();
  };
  $('drive-scout').onclick = () => chooseVehicle('CAR-001');
  $('drive-harbor').onclick = () => chooseVehicle('CAR-002');
  $('inspect-car').onclick = startInspection;
  $('inspect-exit').onclick = endInspection;
  for (const angle of Object.keys(inspectionAngles)) $('inspect-'+angle).onclick = () => {
    if(!inspecting) return;
    inspectionAngle=angle;
    try { drawInspection(); } catch(error) { fail(error); }
  };
  $('garage-jump').onclick=()=>{$('tuning-garage').scrollIntoView?.({block:'start',behavior:'instant'});};
  for(const id of ['turbo','drift','brakes'])$('tune-'+id).onclick=()=>installPart(id);
  for(const id of ['factory','midnight','electric','violet','pearl'])$('paint-'+id).onclick=()=>applyPaint(id);
  for(const id of ['blue','off','violet','red','green'])$('neon-'+id).onclick=()=>applyNeon(id);
  $('city-bayglass').onclick=()=>chooseCity('bayglass');
  $('city-meridian').onclick=()=>chooseCity('meridian');
  for (const route of routes) {
    route.onclick = () => {
      if (careerMode || ([DRIFT_ID,SPRINT_ID].includes(route.dataset.route)&&!game.workshop) || (world.cityId==='meridian'&&![RACE_ID,DRIFT_ID,SPRINT_ID].includes(route.dataset.route))) return;
      if (game.startMission(route.dataset.route)) resume();
      else if (route.dataset.route === 'RACE-HB-01' && game.state.carId === 'CAR-002') setText('brief',(world.practiceRaceTitle||'Pier Loop')+' practice currently supports the Scout only. '+(game.state.mission?'Return to free roam and choose Bayline Scout.':'Choose Bayline Scout to enter.'));
    };
  }
  form.onchange = e => {
    settings[e.target.name] = e.target.value;
    applySettings();
    if(menu.open && careerMode) updateCareerMenu();
  };
  $('dashboard').onclick = () => {
    settings.units = settings.units === 'metric' ? 'imperial' : 'metric';
    form.elements.namedItem('units').value = settings.units;
    updateHud();
    $('dashboard').blur();
  };
  if (document.fullscreenEnabled) {
    $('full').hidden = false;
    $('full').onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch { toast('Fullscreen unavailable'); }
      $('full').blur();
    };
  }
  window.addEventListener('resize', () => { if (!stopped) applySettings(); });
  coarse.addEventListener('change', () => { if (!stopped) { release(); applySettings(); } });
  // Driving reads this live media query every frame; a paused menu also
  // refreshes its background without changing the selected preference.
  reducedMotion.addEventListener('change', () => { if(!stopped && menu.open && settings.tireEffects==='auto') applySettings(); });
}
function fail(error) {
  stopped = true;
  silenceSound();
  try { driveAudio?.dispose(); } catch { /* optional audio */ }
  release();
  if (menu.open) menu.close();
  hud.hidden = true;
  $('inspection').hidden=true;
  $('loading').hidden = $('reload').hidden = false;
  setText('message', 'Could not run the driving view. ' + error.message);
  console.error(error);
  renderer?.dispose();
}
function frame(now) {
  if (stopped) return;
  try {
    if (!menu.open && !inspecting && !document.hidden) {
      // Measure active RAF cadence before the simulation's catch-up limit.
      const frameGapMs = lastFrame === undefined ? 0 : now-lastFrame;
      // game.step owns the 120 Hz accumulator. Limit catch-up after a long frame.
      const dt = lastFrame === undefined ? 0 : Math.min(.1,(now-lastFrame)/1000);
      lastFrame = now;
      const begin = frameProfile ? performance.now() : 0;
      const input=controls();
      // Capture the previous landmark before stepping; the mission object is
      // updated in place by the fixed-step simulation.
      const before=game.state.mission;
      const priorDiscovery=before?.kind==='discovery' && before.status==='active' ? before.discoveries : null;
      const priorLandmark=priorDiscovery!==null ? game.state.checkpoint?.name : null;
      game.step(dt,input);
      const after=game.state.mission;
      if(priorLandmark && after?.kind==='discovery' && after.status==='active' && after.discoveries>priorDiscovery)
        toast(priorLandmark+' discovered · '+after.discoveries+'/2');
      // A terminal result commits once before optional presentation. A lost
      // graphics context or HUD/audio failure must not lose earned local progress.
      const terminal=game.state.mission && game.state.mission.status!=='active';
      if(terminal) persistCareer();
      if (soundOn) {
        // Only actual driving frames may issue nonzero gain targets.
        try {
          if (!driveAudio.update(game.state,input,{weather:settings.weather,sound:'on',volume:settings.volume})) {
            soundOn=false;
            silenceSound();
            showSound('Tap Gas to restart sound.');
          }
        }
        catch {
          soundOn=false;
          silenceSound();
          showSound('Audio stopped unexpectedly. Driving remains available.');
        }
      }
      const afterSimulation = frameProfile ? performance.now() : 0;
      renderer.render(game.state, drivingSettings(), frameGapMs);
      const afterRender = frameProfile ? performance.now() : 0;
      if (lastHud === undefined || now-lastHud >= 1000/30) {
        updateHud();
        lastHud = now;
      }
      if (frameProfile) {
        const end = performance.now();
        frameProfile.record({at:now,quality:settings.quality,time:settings.time,weather:settings.weather,
          width:scene.width,height:scene.height,
          city:world===practiceWorlds.meridian?'meridian':'bayglass',district:game.state.district||'unknown',
          car:game.state.carId,mode:careerMode?'career':game.workshop?'workshop':'practice',sound:soundOn,
          simulationMs:afterSimulation-begin,
          renderSubmitMs:afterRender-afterSimulation,hudMs:end-afterRender,cpuMs:end-begin});
      }
      if (terminal) pause();
    }
    requestAnimationFrame(frame);
  } catch (error) { fail(error); }
}
async function boot() {
  $('reload').onclick = () => location.reload();
  if (location.protocol === 'file:') throw new Error('Please open Street Racing from Earnly Arcade.');
  // Optional module loading must not delay the driving view or create an AudioContext.
  void (async()=>{
    try {
      const module=await import('./street-racing-drive-audio.js');
      if (stopped) return;
      driveAudio=module.createDriveAudio({initialContext:warmContext});
      if (warmContext) {
        warmContext=undefined;
        void startDrivingSound();
      }
    } catch { silenceSound(); }
    finally { audioLoading=false; if(!stopped) showSound(); }
  })();
  const [map, gameplay, graphics, navigation] = await Promise.all([
    import('./street-racing-world.js'), import('./street-racing-race.js'), import('./street-racing-renderer.js'), import('./street-racing-navigation.js'),
  ]);
  guidance = navigation.guidance;
  practiceWorlds={bayglass:map.world,meridian:map.meridianWorld};
  practiceFactory=gameplay.createPracticeGame;
  const {createFallbackRenderer}=await import('./street-racing-fallback.js');
  function compatibilityRenderer(canvas,map,options){
    if(!compatibilityMode){
      // A WebGL canvas cannot be rebound to 2D. Retire it permanently.
      const replacement=canvas.cloneNode(false);
      canvas.replaceWith(replacement);
      scene=replacement;
      compatibilityMode=true;
    }
    setText('graphics-status','Compatibility view · Simple graphics for this device.');
    return createFallbackRenderer(scene,map,options);
  }
  rendererFactory=(canvas,map,options)=>{
    if(compatibilityMode)return compatibilityRenderer(canvas,map,options);
    let candidate;
    try {
      candidate=graphics.createRenderer(canvas,map,options);
    } catch(error){
      console.warn('WebGL initialization unsuccessful; switching to compatibility view.',error.message);
      return compatibilityRenderer(canvas,map,options);
    }
    setText('graphics-status',candidate.mode==='software'?'Software graphics · Mirrors are off to help the game run smoothly.':'WebGL graphics enabled. Pick Performance if driving feels slow.');
    const current=()=>candidate && !stopped && canvas===scene && !compatibilityMode;
    function dispose(){
      if(!candidate)return;
      canvas.removeEventListener('webglcontextlost',onLoss);
      const old=candidate;
      candidate=null;
      old.dispose();
    }
    function switchView(){
      try{dispose();}catch(error){console.warn('Lost WebGL cleanup failed.',error);}
      renderer=compatibilityRenderer(canvas,map,options);
    }
    function onLoss(){
      if(!current())return;
      // Leave restoration disabled. The original RAF and controls stay bound.
      try{
        switchView();
        if(inspecting)drawInspection();
        else renderer.render(game.state,drivingSettings());
      }catch(error){fail(error);}
    }
    function submit(method,...args){
      try{return candidate[method](...args);}
      catch(error){
        // Resize or drawing can fail before the browser dispatches the loss event.
        if(!current() || !canvas.getContext('webgl')?.isContextLost())throw error;
        switchView();
        return renderer[method](...args);
      }
    }
    canvas.addEventListener('webglcontextlost',onLoss,{once:true});
    return {...candidate,dispose,resize:()=>submit('resize'),render:(...args)=>submit('render',...args)};
  };
  world = map.world;
  const flags=new URLSearchParams(location.search || '');
  careerMode=flags.get('career')==='1'||(!flags.has('practice')&&!flags.has('workshop'));
  if(careerMode) {
    const career=await import('./street-racing-career.js');
    const options={careerOnly:true,localWallet:true};
    if(flags.get('save')==='1') {
      const storage=await import('./street-racing-local-career-storage.js');
      careerStorage=storage.openLocalCareerStorage(flags,raw=>{
        try {career.parseCareerSave(raw);return true;}
        catch {return false;}
      },window);
      game=careerStorage.status==='loaded'
        ? career.createCareerGame(world,{...options,savedCareer:careerStorage.raw})
        : career.createCareerGame(world,options);
      careerSavedSnapshot=game.exportCareerSave();
      showSaveStatus(careerStorage.status);
    } else {
      game=career.createCareerGame(world,options);
      showSaveStatus('disabled');
    }
    careerPinned=game.career.completed.includes(ORIENTATION_ID)?null:ORIENTATION_ID;
    $('career-panel').hidden=$('career-garage').hidden=false;
    $('routes').hidden=$('practice-description').hidden=$('practice-vehicles').hidden=true;
    setText('activity-title','Your next mission');
    setText('session-disclaimer',careerStorage?'Street Cash is play money. Your progress stays on this device.':'Street Cash is play money. This drive won’t save to your account.');
    $('radar').setAttribute('aria-label','North-up minimap. White arrow is your car, cyan marks contacts, violet square marks Pier Garage, violet diamond marks an AI race, gold marks the current objective.');
  } else {
    if(flags.get('workshop')==='1'){const workshop=await import('./street-racing-workshop.js');practiceFactory=workshop.createWorkshop();}
    if(flags.get('city')==='meridian'&&practiceWorlds.meridian){world=practiceWorlds.meridian;settings.time='night';settings.weather='rain';}
    game=practiceFactory(world);
    if(game.workshop)setText('session-disclaimer','Session-only Tuning Credits and installed parts reset on reload. No accounts, Street Cash, Arcade Coins or payouts.');
  }
  cars = gameplay.practiceCars;
  updateCityChoices();
  const profiling=false, streaming=false;
  rendererOptions=profiling||streaming?{profile:profiling,stream:streaming,now:()=>performance.now()}:undefined;
  if(game.workshop)rendererOptions={...rendererOptions,cinematic:true,streetCustomization:true,indexedBuildings:flags.get('indexed')!=='0'};
  if(game.workshop&&streaming&&flags.get('indexed')!=='0'&&flags.get('palette')==='1')rendererOptions.paletteBuildings=true;
  renderer = rendererFactory(scene,world,rendererOptions);
  if (profiling) {
    const {createFrameProfile}=await import('./street-racing-frame-profile.js');
    frameProfile=createFrameProfile();
    // Explicit opt-in private test API; never enabled by default. The snapshot
    // contains aggregate local timing only, not GPU timings or device identity.
    Object.defineProperty(window,'earnlyPrivateProfile',{value:Object.freeze({
      snapshot:()=>frameProfile.snapshot(),reset:()=>frameProfile.reset(),
      renderer:()=>renderer.diagnostics?.()??null
    })});
  }
  applySettings();
  if(stopped) return;
  showSound();
  bindControls();
  $('loading').hidden = true;
  hud.hidden = false;
  pause();
  setText('menu-title','Ready to drive?');
  setText('resume',careerMode?'Just drive':'Start driving');
  if(careerMode) $('reset').hidden=true;
  requestAnimationFrame(frame);

}
boot().catch(fail);
