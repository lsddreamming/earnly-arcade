// Private, session-only tuning progression. This module cannot access accounts,
// the local career wallet, Arcade Coins, storage, or production endpoints.
import {createPracticeGame,practiceCars} from './street-racing-race.js';
import {paintStyles,neonStyles} from './street-racing-livery.js';
export const DRIFT_ID='PRACTICE-DRIFT';
export const SPRINT_ID='PRACTICE-SPRINT';
const SPRINT_LIMIT=90;
const SPRINT_NODES=['HB-1','HB-2','HB-5','DT-1','DT-4','DT-3'];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const sprintMedal=t=>t<=55?'Gold':t<=70?'Silver':'Bronze';
function sprintRoute(world){
  const route=SPRINT_NODES.map(id=>world.nodes.find(n=>n.id===id));
  if(route.some(n=>!n))return null;
  const end=(p,n)=>p[0]===n.x&&p[1]===n.z;
  if(route.some((n,i)=>i>0&&!world.roads.some(r=>r.width>=16&&((end(r.a,route[i-1])&&end(r.b,n))||(end(r.b,route[i-1])&&end(r.a,n))))))return null;
  return route.map(n=>Object.freeze({...n,radius:11,requiresStop:false}));
}
const RACE_ID='RACE-HB-01', HZ=120, STEP=1/HZ, GOAL=500, LIMIT=60;
export const shopParts=Object.freeze([
  Object.freeze({id:'turbo',name:'Stage 1 Turbo',price:450,description:'Earlier pull, up to +7 m/s top speed'}),
  Object.freeze({id:'drift',name:'Drift Differential',price:300,description:'Keep more speed and steering during slides'}),
  Object.freeze({id:'brakes',name:'Sport Brakes',price:250,description:'Quicker braking into corners'}),
]);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const empty=()=>({turbo:false,drift:false,brakes:false});
export function createWorkshop(){
  let credits=500, selected='CAR-001',generation=0;
  const loadouts=new Map(practiceCars.map(c=>[c.id,empty()]));
  const claimed=new Set(), best=new Map(),sprintBest=new Map();
  const paints=new Map(practiceCars.map(c=>[c.id,{selected:'factory',owned:new Set(['factory','midnight'])}]));
  const neons=new Map(practiceCars.map(c=>[c.id,{selected:'blue',owned:new Set(['blue','off'])}]));
  // A distinct practice-city game instance shares only this session's parts and
  // completion receipts. An active old city is abandoned, not credited.
  return function createWorkshopGame(world){
    const destination=world.cityId||'bayglass',token=++generation;
    const active=()=>generation===token;
    const route=sprintRoute(world);
    const tune=()=>({...loadouts.get(selected)});
    const fresh=()=>createPracticeGame(world,{carId:selected,practiceTune:tune()});
    let base=fresh(),challenge=null,receipt=null,remainder=0,snapshot;
    function publish(){
      const raw=base.state;
      const sprint=challenge?.kind==='sprint';
      const m=sprint?{
        id:SPRINT_ID,kind:'sprint',title:'Cross-City Sprint',status:challenge.status,elapsed:challenge.ticks/HZ,limit:SPRINT_LIMIT,
        index:Math.min(challenge.index,route.length-1),total:route.length-1,hold:0,
        instruction:challenge.instruction,medal:challenge.medal||null,
        nextId:route[challenge.index+1]?.id||null,reentry:null,
      }:challenge?{
        id:DRIFT_ID,kind:'drift',title:'Drift Rush',status:challenge.status,
        elapsed:challenge.ticks/HZ,limit:LIMIT,goal:GOAL,score:Math.floor(challenge.score),
        combo:challenge.combo,bestCombo:challenge.bestCombo,hold:0,
        instruction:challenge.instruction,index:1,total:1,
      }:raw.mission?{...raw.mission}:null;
      if(m && receipt)m.tuningReceipt=receipt;
      snapshot=Object.freeze({...raw,mission:m?Object.freeze(m):null,
        paintId:paints.get(selected).selected,neonId:neons.get(selected).selected,
        checkpoint:sprint?(challenge.status==='active'?route[challenge.index]:null):challenge?null:raw.checkpoint});
      return snapshot;
    }
    function award(kind,amount){
      const key=destination+':'+kind;
      const delta=claimed.has(key)?0:amount;
      if(delta){claimed.add(key);credits+=delta;}
      receipt=Object.freeze({delta,balance:credits});
    }
    function startMission(id,options){
      // Selecting an event abandons any earlier uncompleted practice run.
      if(!active())return false;
      receipt=null;
      if(id===SPRINT_ID){
        if(!route)return false;
        base=fresh();remainder=0;challenge={kind:'sprint',status:'active',ticks:0,index:1,instruction:'Follow the gold checkpoint.'};
        publish();return true;
      }
      if(id===DRIFT_ID){
        base=fresh();remainder=0;
        challenge={kind:'drift',status:'active',ticks:0,score:0,chainTicks:0,gap:0,combo:1,bestCombo:1,instruction:'Hold Drift and steer on pavement. Link clean slides.'};
        publish();return true;
      }
      if(challenge){challenge=null;base=fresh();}
      const started=base.startMission(id,options);
      publish();return started;
    }
    function cancelMission(){
      if(!active())return;
      if(challenge){challenge=null;remainder=0;}
      else base.cancelMission();
      receipt=null;publish();
    }
    function finishDrift(status,instruction){
      challenge.status=status;challenge.instruction=instruction;
      if(status==='complete'){
        best.set(destination,Math.min(best.get(destination)||Infinity,challenge.ticks/HZ));
        award('drift',450);
      }
    }
    function finishSprint(status,instruction){
      challenge.status=status;challenge.instruction=instruction;
      if(status==='complete'){
        const time=challenge.ticks/HZ;
        challenge.medal=sprintMedal(time);
        sprintBest.set(destination,Math.min(sprintBest.get(destination)||Infinity,time));
        award('sprint',350);
      }
    }
    function tickSprint(s,x,z){
      const c=challenge,cp=route[c.index],from=route[c.index-1];
      const dx=cp.x-from.x,dz=cp.z-from.z,approach=(cp.x-x)*dx+(cp.z-z)*dz;
      const moved=(s.x-x)*dx+(s.z-z)*dz;
      // Count only the next gate, on a real forward on-road entry from the
      // correct side. Entering any later gate cannot advance this state.
      if(distance(s,cp)<=cp.radius&&Math.hypot(x-cp.x,z-cp.z)>cp.radius){
        if(!s.offroad&&!s.collision&&s.speed>0&&approach>0&&moved>.5*Math.hypot(dx,dz)*Math.hypot(s.x-x,s.z-z)){
          if(++c.index===route.length){finishSprint('complete','Finish line reached!');return;}
          c.instruction='Gate cleared! Follow the next marker.';
        }else c.instruction='Re-enter the gate from the direction of the previous marker.';
      }
      if(c.ticks>=SPRINT_LIMIT*HZ)finishSprint('failed','Time expired. Try a cleaner racing line.');
    }
    function step(dt,input={}){
      if(!active())return snapshot;
      if(!challenge){
        const before=base.state.mission?.status;
        base.step(dt,input);
        const m=base.state.mission;
        if(before==='active'&&m?.status==='complete'&&m.kind==='race')award('race',m.place===1?400:250);
        return publish();
      }
      if(challenge.status!=='active'||!Number.isFinite(dt)||dt<=0)return snapshot;
      remainder+=Math.min(dt,.25)*HZ;
      while(challenge.status==='active'&&remainder>=1-1e-9){
        remainder--;const previous=base.state;
        const x=previous.x,z=previous.z,time=previous.time;
        const s=base.step(STEP,input),c=challenge;
        if(s.time<=time)continue;
        ++c.ticks;
        if(c.kind==='sprint'){tickSprint(s,x,z);continue;}
        const metres=Math.hypot(s.x-x,s.z-z);
        const slip=metres>1e-7?Math.abs(wrap(s.heading-Math.atan2(s.x-x,s.z-z))):0;
        const clean=!s.offroad&&!s.collision&&s.speed>5.5&&s.drift>.22&&slip>.12&&metres>0;
        if(clean){
          c.gap=0;c.chainTicks++;
          c.combo=Math.min(3,1+Math.floor(c.chainTicks/(HZ*.65))*.5);
          c.bestCombo=Math.max(c.bestCombo,c.combo);
          c.score+=metres*(6+14*s.drift)*Math.min(1.5,slip/.35)*c.combo;
          c.instruction='Clean slide! Keep it going.';
        }else{
          if(s.collision||s.offroad||++c.gap>HZ*.75){c.chainTicks=0;c.combo=1;}
          c.instruction=s.collision?'Impact · combo lost':s.offroad?'Return to the pavement':'Build speed, hold Drift and steer';
        }
        if(c.score>=GOAL)finishDrift('complete','Target reached!');
        else if(c.ticks>=LIMIT*HZ)finishDrift('failed','Time expired. Try longer linked slides.');
      }
      return publish();
    }
    function reset(options){
      if(!active())return snapshot;
      if(challenge){if(challenge.status==='active')(challenge.kind==='sprint'?finishSprint:finishDrift)('failed','Recovery ended the challenge.');return publish();}
      base.reset(options);return publish();
    }
    function selectCar(id){
      if(!active()||snapshot.mission||!loadouts.has(id))return false;
      selected=id;base=fresh();receipt=null;publish();return true;
    }
    function install(id){
      const part=shopParts.find(p=>p.id===id),parts=loadouts.get(selected);
      if(!active()||snapshot.mission||!part||parts[id]||credits<part.price)return false;
      parts[id]=true;credits-=part.price;base=fresh();receipt=null;publish();return true;
    }
    function selectPaint(id){
      const option=paintStyles.find(p=>p.id===id),paint=paints.get(selected);
      if(!active()||snapshot.mission||!option)return false;
      if(!paint.owned.has(id)){
        if(credits<option.price)return false;
        credits-=option.price;paint.owned.add(id);
      }
      paint.selected=id;publish();return true;
    }
    function selectNeon(id){
      const option=neonStyles.find(p=>p.id===id),neon=neons.get(selected);
      if(!active()||snapshot.mission||!option)return false;
      if(!neon.owned.has(id)){
        if(credits<option.price)return false;
        credits-=option.price;neon.owned.add(id);
      }
      neon.selected=id;publish();return true;
    }
    publish();
    return {
      get state(){return snapshot;},
      get workshop(){return Object.freeze({credits,carId:selected,parts:Object.freeze(tune()),
        bestDriftTime:best.get(destination)||0,bestSprintTime:sprintBest.get(destination)||0,
        driftClaimed:claimed.has(destination+':drift'),raceClaimed:claimed.has(destination+':race'),sprintClaimed:claimed.has(destination+':sprint'),
        sprintAvailable:!!route,paintId:paints.get(selected).selected,ownedPaints:Object.freeze([...paints.get(selected).owned]),neonId:neons.get(selected).selected,ownedNeons:Object.freeze([...neons.get(selected).owned])});},
      selectCar,startMission,cancelMission,step,reset,install,selectPaint,selectNeon,
    };
  };
}
