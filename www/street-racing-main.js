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
  disabled:'Session only. Reload clears test progress.',
  empty:'Local test save enabled. Progress saves after completed activities, purchases or car selection.',
  loaded:'Local test progress restored. Driving restarts at Dock Gate in your selected car.',
  saved:'Local test progress saved on this browser. Reload restarts at Dock Gate.',
  unchanged:'Local test progress saved on this browser. Reload restarts at Dock Gate.',
  unavailable:'Local storage unavailable. Progress is session-only.',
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
const sc = value => 'TEST SC '+Number(value).toLocaleString('en-US');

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
    setText('target', cp.name);
    const objective = m.hold ? 'Hold still' : cp.requiresStop ? 'Stop inside the marker' : 'Drive through the marker';
    setText('instruction', parking ? (m.hold?'Hold still — aligned':separation(cp)<=cp.radius?m.instruction:[m.instruction,cue?.text].filter(Boolean).join(' · ')) : guidedActivity ? (m.hold?'Hold still':m.instruction)+(cue?.text && !m.hold ? ' · '+cue.text:'') : m.reentry || cue?.text || objective);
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
    setText('task-label','Local career · '+completedContracts(career)+'/'+contractIds.length+' contracts');
    if(pinned) {
      const waypoint={...pinned,id:pinned.startId,name:pinned.startName,radius:9,requiresStop:true};
      if(!pinned.eligible && settings.guidance==='on') contactCue=guidance({...s,checkpoint:waypoint,mission:{status:'active',hold:0,instruction:'Reach contact'}},world);
      setText('target',pinned.title);
      setText('distance',pinned.eligible?'':' · '+distance(contactCue?.metres??separation(pinned)));
      const action=needsScout()?' to choose Scout':careerPinned===GARAGE_WAYPOINT?' to open menu':careerPinned===RACE_ID?' to open menu · Enter grid':', then Accept now';
      setText('instruction',pinned.eligible?open+action:pinned.nearby?pinned.explanation:(contactCue?.text||'Drive to '+pinned.startName));
      $('bearing').style.visibility=contactCue?'visible':'hidden';
      const aim=contactCue?.aim||pinned;
      $('bearing').style.transform='rotate('+(Math.atan2(aim.x-s.x,aim.z-s.z)-s.heading)+'rad)';
    } else {
      const next=nextContract(career);
      setText('distance','');
      setText('target','Discover contracts');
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
    entries.some(e=>e.reward>0 && e.status==='completed')?'Check contracts for paid replays.':
    entries.some(e=>e.reward>0)?'Look for unfinished contracts.':'Improve your best finish in Pier Loop.';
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
  setText('dealer-harbor-price',dealer.owned?'F-class · Owned':'F-class · '+sc(dealer.price));
  $('dealer-scout').disabled=active||!dealer.eligible||selected==='CAR-001'||!!quote;
  $('dealer-scout').setAttribute('aria-pressed',String(selected==='CAR-001'));
  $('dealer-harbor').disabled=active||!!quote||(dealer.owned?(!dealer.eligible||selected==='CAR-002'):!dealer.canBuy);
  $('dealer-harbor').setAttribute('aria-pressed',String(selected==='CAR-002'));
  setText('dealer-scout',selected==='CAR-001'?'Driving Scout':'Select Scout');
  setText('dealer-harbor',dealer.owned?(selected==='CAR-002'?'Driving Harbor':'Select Harbor'):'Preview purchase');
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
function careerBrief(career) {
  const intro=career.entries.find(entry=>entry.id===ORIENTATION_ID);
  if(careerPinned===ORIENTATION_ID && intro.eligible) {
    const route=settings.guidance==='on'?'Follow the mint line to each gold marker.':'Drive to each gold marker.';
    return 'Choose Dockside Orientation below. No time limit. '+route+' Accelerate, steer and brake while moving. Recovery ends the run.';
  }
  if(needsScout()) return career.dealer.eligible?
    'Select Scout at Pier Garage below to continue to Pier Loop.':
    'Stop at Pier Garage and select Scout to continue to Pier Loop.';
  if(careerPinned===GARAGE_WAYPOINT) return career.dealer.eligible?
    'Use Pier Garage to preview a purchase or change cars.':'Stop on the road at the violet square, then reopen this menu for Pier Garage.';
  const next=activityEntries(career).find(entry=>entry.id===careerPinned) || nextContract(career);
  if(!next) return 'Choose a replay or race. Check your next reward before setting out.';
  if(careerPinned===RACE_ID && !next.eligible)
    return 'Pier Loop is marked. Stop at Dock Gate in the Scout, then reopen this menu to enter the grid.';
  if(next.eligible) return 'Choose '+next.title+' below to '+(next.id===RACE_ID?'enter the grid.':'accept the contract.');
  return 'Choose '+next.title+' to set a waypoint. Stop on clear road at '+next.startName+', then reopen this menu.';
}
function updateCareerMenu() {
  if(!careerMode) return;
  const career=game.career;
  const hasMission=!!game.state.mission;
  if(!hasMission) setText('brief',careerBrief(career));
  setText('career-progress',completedContracts(career)+' / '+contractIds.length+' contracts completed');
  for(const entry of career.entries) {
    const button=$('contract-'+entry.id);
    const locked=entry.status==='locked';
    const spent=entry.status==='completed'&&!entry.repeatable;
    button.disabled=hasMission||locked||spent;
    button.setAttribute('aria-pressed',String(entry.id===careerPinned));
    const status=locked?'Locked · '+entry.explanation:spent?'Completed':hasMission?'Return to free roam':
      entry.eligible?'Accept now':entry.nearby?entry.explanation:'Set waypoint · '+distance(entry.distance);
    const replay=entry.status==='completed'&&entry.repeatable;
    const left=entry.repeatLimit-entry.paidRepeats;
    const reward=entry.reward>0?sc(entry.reward)+' on completion'+(replay?' · '+left+' paid replay'+(left===1?'':'s')+' left':''):'No additional test reward';
    setText('contract-info-'+entry.id,status+' · '+entry.contact+' · '+entry.startName+
      (locked||spent?'':' · '+entry.description+' · '+(replay?'Completed · replay available · ':'')+reward));
  }
  const race=career.race;
  if(race) {
    const card=$('contract-'+RACE_ID);
    card.disabled=hasMission||race.status==='locked';
    card.setAttribute('aria-pressed',String(careerPinned===RACE_ID && !needsScout()));
    const awardText=race.awards.map(v=>v.toLocaleString('en-US')).join(' / ');
    const status=race.status==='locked'?'Locked · '+race.explanation:hasMission?'Return to free roam':game.state.carId!=='CAR-001'?'Bayline Scout required · '+(career.dealer?.eligible?'Select Scout at Pier Garage':'Set waypoint to Pier Garage'):race.eligible?'Enter grid':race.nearby?race.explanation:'Set waypoint · '+distance(race.distance);
    setText('contract-info-'+RACE_ID,status+' · 2 laps · 3 non-contact AI rivals · 4 minute limit · '+race.description+' · Best: '+(race.bestPlace??'—')+' · Provisional TEST SC totals by place (1st–4th): '+awardText+'. Only improvement pays the difference ('+sc(race.reward)+' remaining).');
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
    if(game.career.dealer?.eligible) updateCareerMenu();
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
// Audio is opt-in and never controls physics, timing, rewards or rendering.
function showSound(status) {
  $('sound-toggle').setAttribute('aria-pressed',String(soundOn));
  setText('sound-toggle',soundPending?'Cancel enabling sound':soundOn?'Mute sound':'Enable sound');
  setText('sound-status',status || (soundOn?'Sound is enabled while driving.':audioLoading?'Preparing optional sound…':!driveAudio?'Sound is unavailable. Driving remains available.':'Sound is off. Enable it to hear the car and surroundings.'));
}
function silenceSound() {
  try { driveAudio?.silence(); } catch { /* optional audio */ }
  if (soundPending) {
    soundRevision++;
    soundPending=false;
    soundOn=false;
    showSound('Sound was not enabled. Tap Enable sound to try again.');
  }
}
async function toggleSound() {
  if (stopped || inspecting || !menu.open || document.hidden) return;
  if (soundOn || soundPending) {
    soundRevision++;
    soundOn=soundPending=false;
    silenceSound();
    showSound('Sound is off.');
    return;
  }
  if (!driveAudio) { showSound(audioLoading?'Preparing optional sound. Try again shortly.':'Sound is unavailable on this device. Driving remains available.'); return; }
  const revision=++soundRevision;
  soundPending=true;
  showSound('Enabling audio…');
  let ok=false;
  try { ok=await driveAudio.enable(); } catch { /* Audio failure must not stop driving. */ }
  if (revision!==soundRevision || stopped) return;
  soundPending=false;
  soundOn=ok===true && !document.hidden && menu.open && !inspecting;
  silenceSound();
  showSound(soundOn?'Sound enabled. Audio plays when you resume driving.':'Could not enable sound. You can try again or drive silently.');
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
  setText('resume', finished ? 'Free roam' : 'Resume');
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
      const completion=m.kind==='race'?'Offline AI race complete · Place '+m.place+' of 4 · '+formatTime(m.elapsed)+' · '+m.instruction+' · ':'Contract complete · ';
      const complete=receipt?.contractId===m.id&&receipt.delta>0
        ? completion+'earned '+sc(receipt.delta)+' · balance '+sc(receipt.balance)+'.'
        : completion+'no additional test reward.';
      const next=nextContract(career);
      const after=m.id===ORIENTATION_ID?' Choose Free roam, then reopen the menu to find First Freight at Pier Garage.':
        m.id==='MIS-HB-02'?' Choose Free roam for Pier Pickup or race the Scout at Dock Gate in Pier Loop.':
        next?' Choose Free roam, then look for '+next.title+' at '+next.startName+'.':'';
      const failed=m.instruction+(!race&&!m.instruction.includes('Return to')&&!m.instruction.includes('Retry from')?' Return to the contact to try again.':'')+' No test reward.';
      const active=m.instruction+(m.id===ORIENTATION_ID?'. At each stop, stay still until the bar fills. Recovery ends the run.':'');
      setText('brief',m.title+' · '+(finished?(m.status==='complete'?complete+after:failed):active));
    }
    updateCareerMenu();
  }
  $('roam').hidden = !m || finished;
  $('reset').hidden = !!finished;
  setText('reset', (m?.contract||race||freight||parcel||parking||discovery||m?.kind==='drift'||m?.kind==='sprint') && !finished ? (m?.contract&&!race?'End contract (invalid)':race?'End race (invalid)':m?.kind==='drift'?'End drift challenge':m?.kind==='sprint'?'End sprint':parcel?'End parcel run (invalid)':parking?'End parking run (invalid)':discovery?'End discovery run (invalid)':'End freight (invalid)') : 'Recover');
  updateVehicleChoices();
  updateWorkshop();
  showSound();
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
  const pedal=name=>pads.find(pad=>pad.dataset.hold===name);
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
      if (!e.repeat) keys.add(e.code);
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
  $('resume').onclick = resume;
  $('roam').onclick = () => { game.cancelMission(); resume(); };
  $('retry').onclick = () => { if (!careerMode && game.state.mission && game.startMission(game.state.mission.id)) resume(); };
  for(const id of [...contractIds,RACE_ID]) $('contract-'+id).onclick=()=>chooseContract(id);
  $('clear-contract').onclick=()=>{ if(careerMode&&!game.state.mission){careerPinned=null;setText('career-message','Waypoint cleared.');updateCareerMenu();} };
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
            showSound('Audio is suspended. Open settings to enable it again.');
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
  const [map, gameplay, graphics, navigation] = await Promise.all([
    import('./street-racing-world.js'), import('./street-racing-race.js'), import('./street-racing-renderer.js'), import('./street-racing-navigation.js'),
  ]);
  guidance = navigation.guidance;
  practiceWorlds={bayglass:map.world,meridian:map.meridianWorld};
  practiceFactory=gameplay.createPracticeGame;
  const {createFallbackRenderer}=await import('./street-racing-fallback.js');
  rendererFactory=(canvas,map,options)=>{
    if(!compatibilityMode){
      try {
        const candidate=graphics.createRenderer(canvas,map,options);
        setText('graphics-status',candidate.mode==='software'?'Software graphics: bounded resolution, no mirror pass.':'WebGL graphics enabled. Balanced and Performance adapt resolution while driving. High uses a fixed budget.');
        canvas.addEventListener('webglcontextlost',()=>{if(canvas===scene&&!compatibilityMode)fail(new Error('Graphics context lost. Reload to restart.'));},{once:true});
        return candidate;
      } catch(error){
        console.warn('WebGL initialization unsuccessful; switching to compatibility view.',error.message);
        const replacement=canvas.cloneNode(false); canvas.replaceWith(replacement); scene=replacement;
        compatibilityMode=true;
      }
    }
    setText('graphics-status','Compatibility view · lightweight rendered driving when WebGL is unavailable.');
    return createFallbackRenderer(scene,map,options);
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
    setText('activity-title','Local career · Contracts');
    setText('session-disclaimer',careerStorage?'Early access career · local TEST SC only. No real money, account sync or production payouts.':'Early access career · session TEST SC only. No real money, accounts, saves or production payouts.');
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
  bindControls();
  $('loading').hidden = true;
  hud.hidden = false;
  pause();
  setText('menu-title','Welcome, driver');
  setText('resume','Start driving');
  requestAnimationFrame(frame);
  // Optional module loading must not delay the driving view or create an AudioContext.
  void (async()=>{
    try {
      const module=await import('./street-racing-drive-audio.js');
      if (!stopped) driveAudio=module?.createDriveAudio?.();
    } catch { /* Sound is optional. */ }
    finally { audioLoading=false; if(!stopped && menu.open) showSound(); }
  })();
}
boot().catch(fail);
