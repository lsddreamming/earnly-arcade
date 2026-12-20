import {test} from 'node:test';
import assert from 'node:assert/strict';
import {world} from '../street-racing-world.js';
import {createGame} from '../street-racing-gameplay.js';
import {createCareerGame,parseCareerSave} from '../street-racing-career.js';
import {get,drive,travel,finish,wallet} from './street-racing-route-driver.mjs';

const market='MIS-DT-02', city='MIS-DT-01';
const node=id=>world.nodes.find(n=>n.id===id);
function stage(carId='CAR-001'){
  const g=createGame(world,{carId});
  assert.ok(g.startMission(market));
  return g;
}
for(const car of ['CAR-001','CAR-002']) test(car+' drives the full Market Morning delivery on road at 30/60/120 Hz',t=>{
  let reference;
  for (const hz of [30,60,120]){
    const g=stage(car), s=g.state, m=s.mission;
    const seen=[];
    drive({state:s,step(dt,input){
      if(s.checkpoint && seen.at(-1)?.[0]!==s.checkpoint.id)
        seen.push([s.checkpoint.id,s.checkpoint.requiresStop,m.cargo]);
      return g.step(dt,input);
    }},hz);
    assert.deepEqual(seen,[['DT-2',true,'empty'],['DT-3',false,'sealed'],['DT-4',false,'sealed'],['DT-5',true,'sealed']]);
    assert.equal(m.status,'complete');
    assert.equal(m.cargo,'delivered');
    assert.equal(s.speed,0);
    assert.ok(m.elapsed<75);
    reference??=[m.elapsed,s.x,s.z];
    assert.deepEqual([m.elapsed,s.x,s.z],reference);
  }
  t.diagnostic(JSON.stringify(reference));
});
test('skips, timeout, recovery, impact and invalid cargo or marker fail Market Morning',()=>{
  for(const mutate of [s=>s.mission.index=4,s=>s.mission.cargo='sealed',s=>s.checkpoint.x+=1,
    s=>s.mission.hold=1,s=>s.checkpoint.requiresStop=false,s=>Object.assign(s,{x:636,z:0})]){
    const g=stage();mutate(g.state);g.step(1/120);
    assert.equal(g.state.mission.status,'failed');
  }
  const g=stage(),s=g.state;
  for(let i=0;i<300;i++)g.step(.25);
  assert.equal(s.mission.status,'failed');
  assert.equal(s.mission.elapsed,75);
  g.startMission(market);g.reset();assert.equal(s.mission.status,'failed');
  g.startMission(market);drive(g,30,node('DT-2'));
  assert.equal(s.mission.cargo,'empty');
  for(let i=0;i<3;i++)g.step(.25);
  assert.equal(s.mission.cargo,'sealed');
  for(let i=0;i<1200 && s.mission.status==='active';i++)g.step(1/120,{throttle:1});
  assert.equal(s.mission.cargo,'damaged');
  assert.equal(s.mission.status,'failed');
});
test('City Welcome unlocks Market Morning in place. Practice, failed retries and reloads never duplicate credits',()=>{
  let g=createCareerGame(world,{localWallet:true});
  const empty=g.exportCareerSave();
  assert.ok(g.startMission(market));drive(g,30);g.cancelMission();
  assert.equal(g.exportCareerSave(),empty);
  travel(g,30,'HB-2','HB-5','DT-1');
  assert.equal(get(g,market).status,'locked');
  assert.equal(g.acceptContract(market),false);
  finish(g,30,city,650);
  const prior=g.exportCareerSave();
  assert.ok(g.acceptContract(market));
  assert.equal(g.exportCareerSave(),null);
  g.reset();g.cancelMission();
  assert.equal(g.exportCareerSave(),prior);
  finish(g,30,market,650);
  const raw=g.exportCareerSave();
  g=createCareerGame(world,{localWallet:true,savedCareer:raw});
  assert.equal(wallet(g).balance,1300);
  assert.equal(get(g,market).reward,400);
  assert.equal(g.exportCareerSave(),raw);
  const data=JSON.parse(raw);
  data.ledger[0].contractId=market;
  assert.throws(()=>parseCareerSave(JSON.stringify(data)));
  const duplicate=JSON.parse(raw);
  duplicate.ledger.push({...duplicate.ledger[1],id:3,balance:1950});
  assert.throws(()=>parseCareerSave(JSON.stringify(duplicate)));
});
