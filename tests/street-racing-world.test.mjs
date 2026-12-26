import {test} from 'node:test';
import assert from 'node:assert/strict';
import {world, meridianWorld} from '../street-racing-world.js';
import {createGame} from '../street-racing-gameplay.js';
import {createCareerGame} from '../street-racing-career.js';
import {guidance} from '../street-racing-navigation.js';
import {drive,travel,earnHarbor} from './street-racing-route-driver.mjs';

const node = id => world.nodes.find(n => n.id === id);
const road = id => world.roads.find(r => r.id === id);
test('both rings, cross streets and original landmarks remain connected',()=>{
  assert.equal(world.nodes.length,12);
  assert.equal(new Set(world.roads.map(r=>r.id)).size,22);
  for (const district of ['HB','DT']) for(let i=1;i<=6;i++){
    const a=node(district+'-'+i), b=node(district+'-'+(i%6+1));
    const r=road(a.id+'/'+b.id);
    assert.deepEqual([r.a,r.b,r.width],[[a.x,a.z],[b.x,b.z],18]);
  }
  for(const id of ['HB-foundry','HB-dock','HB-service','HB-depot','DT-tram','DT-market','DT-central','DT-plaza']) assert.ok(road(id));
  assert.ok(!meridianWorld.roads.some(r=>r.id==='HB-4/DT-2'));
});
for(const [from,to,z,width] of [['HB-4','DT-2',360,18],['HB-5','DT-1',180,22]]){
  test(from+' to '+to+' has direct guidance both ways and full-width clearance',()=>{
    const r=road(from+'/'+to);
    assert.deepEqual([r.a,r.b,r.width],[[228,z],[408,z],width]);
    for(const [a,b] of [[from,to],[to,from]]){
      const cue=guidance({...node(a),heading:(a===from?1:-1)*Math.PI/2,
        checkpoint:node(b),mission:{status:'active'}},world);
      assert.equal(cue.metres,180);
      assert.deepEqual(cue.points,[{x:node(a).x,z},{x:node(b).x,z}]);
    }
    for(const o of [...world.water,...world.buildings,...world.roadside,...world.quayFixtures]){
      assert.ok(o.x+o.w/2<=228 || o.x-o.w/2>=408 || Math.abs(o.z-z)>=(o.d+width)/2,JSON.stringify(o));
    }
  });
}
test('the canal remains solid to the vehicle on either side of the new road',()=>{
  for(const direction of [-1,1]){
    const g=createGame(world);
    Object.assign(g.state,{x:318,z:360,heading:direction===1?0:Math.PI});
    g.reset({stopInPlace:true});
    for(let i=0;i<600&&!g.state.collision;i++)g.step(1/120,{throttle:1});
    assert.ok(g.state.collision);
    const travelled=direction*(g.state.z-360);
    assert.ok(travelled>18 && travelled<=21-2.14+1e-6);
  }
});
for(const carId of ['CAR-001','CAR-002']) test(carId+' completes both canal loops without staging, impacts or off-road ticks',()=>{
  for(const hz of [30,60,120])for(const path of [
    ['HB-2','HB-3','HB-4','DT-2','DT-1','HB-5','HB-2'],
    ['HB-2','HB-5','DT-1','DT-2','HB-4','HB-3','HB-2']
  ]){
    const g=createGame(world,{carId});
    for(const id of path){
      travel(g,hz,id);
      assert.equal(g.state.district,node(id).district);
    }
  }
});
test('the seven local contract starts and career save still round-trip after crossing',()=>{
  const options={careerOnly:true,localWallet:true};
  const g=createCareerGame(world,options);
  assert.deepEqual(g.career.entries.map(e=>[e.id,e.startId]),[
    ['MIS-HB-01','HB-1'],['MIS-HB-02','HB-6'],['MIS-HB-03','HB-2'],
    ['MIS-HB-04','HB-1'],['MIS-HB-05','HB-3'],['MIS-DT-01','DT-1'],['MIS-DT-02','DT-1']
  ]);
  earnHarbor(g);
  const savedCareer=g.exportCareerSave();
  assert.equal(createCareerGame(world,{...options,savedCareer}).exportCareerSave(),savedCareer);
});

test('canal-edge rails are visible-sized fixtures fully covered by existing canal collision footprints',()=>{
  const rails=world.quayFixtures.filter(o=>o.kind==='causeway-rail');
  assert.equal(rails.length,24);
  for(const z of [338.84,381.16]){
    const side=rails.filter(o=>o.z===z);
    assert.deepEqual(side.map(o=>o.x),Array.from({length:12},(_,i)=>285+i*6));
    assert.equal(side.filter(o=>o.reflector).length,6);
    assert.equal(side.filter(o=>o.end).length,1);
  }
  for(const o of rails){
    assert.ok(Math.abs(o.z-360)-o.d/2>20);
    assert.ok(world.water.some(w=>Math.abs(o.x-w.x)+o.w/2<=w.w/2+1e-8&&Math.abs(o.z-w.z)+o.d/2<=w.d/2+1e-8));
  }
  assert.ok(!(meridianWorld.quayFixtures||[]).some(o=>o.kind==='causeway-rail'));
});
for (const carId of ['CAR-001','CAR-002']) test(carId+' has room to turn back at Skybridge and take the Seawall causeway',()=>{
  const link=road('DT-2/DT-3');
  const fixtures=world.roadside.filter(o=>o.x>615 && o.x<624 && o.z>347 && o.z<351);
  assert.deepEqual(fixtures.map(o=>o.kind).sort(),['lamp','palm']);
  for(const hz of [30,60,120]){
    const g=createGame(world,{carId});
    travel(g,hz,'HB-2','HB-5','DT-1','DT-2','DT-3','HB-4');
    assert.ok(Math.hypot(g.state.x-node('HB-4').x,g.state.z-node('HB-4').z)<1);
    assert.equal(g.state.speed,0);
  }
  for(const o of fixtures)assert.ok(link.b[1]-link.width/2-o.z-o.d/2>=1.25);
  // Keep both fixtures solid even though they sit farther back.
  for(const o of fixtures){
    const g=createGame(world,{carId});
    Object.assign(g.state,{x:o.x,z:link.b[1],heading:Math.PI});
    g.reset({stopInPlace:true});
    for(let i=0;i<360&&!g.state.collision;i++)g.step(1/120,{throttle:1});
    assert.ok(g.state.collision);
    const gap=g.state.z-o.z-o.d/2-2.14;
    assert.ok(gap>=0&&gap<.12);
  }
});

test('a longer inbound route clears the lamp behind the Skybridge palm',()=>{
  // Approach angle depends on earlier stops. The Scout can pass the palm
  // yet catch the lamp 25 ticks later if only the palm is set back.
  const path=[
    'HB-2','HB-3','DT-2',
    'DT-1','DT-4','DT-3','HB-3',
    'HB-2','HB-5','HB-4','DT-3',
    'DT-4','DT-1','DT-2','HB-4',
    'HB-5','HB-2','HB-3','DT-3',
    'DT-4','DT-1','DT-2','DT-3','HB-4'
  ];
  for(const carId of ['CAR-001','CAR-002']){
    const g=createGame(world,{carId});
    travel(g,120,...path);
    assert.equal(g.state.speed,0);
    assert.ok(Math.hypot(g.state.x-node('HB-4').x,g.state.z-node('HB-4').z)<1);
  }
});

test('Neon Avenue return clears the southbound Skybridge posts with both cars',()=>{
  const fixtures=world.roadside.filter(o=>o.x>623 && o.x<627 && o.z>343 && o.z<349);
  assert.deepEqual(fixtures.map(o=>o.kind).sort(),['lamp','palm']);
  // The first approach caught the palm. The second caught the lamp.
  const routes=[
    ['HB-2','HB-5','DT-1','DT-4','DT-3','DT-4'],
    ['HB-6','HB-5','DT-1','DT-4','DT-3','DT-2','DT-1','DT-4','DT-3','DT-4']
  ];
  for(const carId of ['CAR-001','CAR-002']){
    for(const hz of [30,60,120])for(const path of routes){
      const g=createGame(world,{carId});
      travel(g,hz,...path);
      assert.ok(Math.hypot(g.state.x-node('DT-4').x,g.state.z-node('DT-4').z)<1);
      assert.equal(g.state.speed,0);
    }
    // The posts are still solid when driven into directly.
    for(const p of fixtures){
      assert.ok(627-p.x-p.w/2>=1.25);
      const g=createGame(world,{carId});
      Object.assign(g.state,{x:636,z:p.z,heading:-Math.PI/2});
      g.reset({stopInPlace:true});
      for(let i=0;i<360&&!g.state.collision;i++)g.step(1/120,{throttle:1});
      assert.ok(g.state.collision);
      const gap=g.state.x-p.x-p.w/2-2.14;
      assert.ok(gap>=0&&gap<.12);
    }
  }
});

// Drive from Dock Gate, then follow the same type of pinned return as the HUD.
// A small offset used to send the two approaches off opposite sides of the road.
for (const carId of ['CAR-001','CAR-002']) test(carId+' follows the U-turn arrow back to Dock Gate',()=>{
  for (const [target,side] of [[{x:-1,z:180},'right'],[{x:228,z:-1},'left']]) {
    const g=createGame(world,{carId}), s=g.state;
    drive(g,120,target);
    const checkpoint={...node('HB-1'),radius:9,requiresStop:true};
    const mission={status:'active',hold:0,instruction:'Reach contact'};
    const cues=[];
    let previous;
    for (let frame=0;frame<900;frame++) {
      const d=Math.hypot(s.x,s.z);
      if (d<1 && s.speed===0) break;
      const {aim,text}=guidance({...s,checkpoint,mission},world);
      if (text!==cues.at(-1)) cues.push(text);
      const delta=Math.atan2(aim.x-s.x,aim.z-s.z)-s.heading;
      const error=Math.atan2(Math.sin(delta),Math.cos(delta));
      if (previous!=null && Math.hypot(target.x-s.x,target.z-s.z)<12)
        assert.ok(Math.abs(Math.atan2(Math.sin(error-previous),Math.cos(error-previous)))<.35);
      previous=error;
      // Aim with the arrow at 30 Hz. Brake by the actual marker distance.
      const v=Math.min(Math.abs(error)>.3?5:19,Math.sqrt(Math.max(0,d-.2)*17));
      const input=d<.85 ? {brake:+(s.speed>0)} :
        {throttle:+(v>s.speed+.2),brake:+(s.speed>v+.5),steer:Math.abs(error)<.035?0:Math.sign(error)};
      for (let i=0;i<4;i++) {
        g.step(1/120,input);
        assert.ok(!s.offroad && !s.collision,side+' return at frame '+frame);
      }
    }
    assert.ok(Math.hypot(s.x,s.z)<1 && s.speed===0);
    assert.deepEqual(cues,['Slow U-turn '+side,'Turn '+side+' now','Stop at the marker','Brake for the stop','Stop inside the marker']);
  }
});

test('U-turn guidance preserves the route and leaves recovery and parking cues in control',()=>{
  const checkpoint={...node('HB-2'),radius:9,requiresStop:true};
  const state={x:0,z:0,heading:Math.PI,speed:5,checkpoint,mission:{status:'active',hold:0}};
  const cue=change=>guidance({...state,...change},world);
  const turn=cue();
  assert.deepEqual(turn.points,[{x:0,z:0},{x:0,z:180}]);
  assert.equal(turn.metres,180);
  assert.equal(turn.text,'Slow U-turn left');
  // Beyond the usual 10 m handoff, don't point right while calling left.
  const edge=cue({x:11,heading:-40*Math.PI/180});
  assert.notEqual(edge.text,'Turn left now');
  assert.equal(edge.metres,191);
  assert.equal(cue({x:-10}).text,'Return to the road');
  assert.equal(cue({z:200,heading:0}).text,'Brake to a stop');
  assert.equal(cue({z:184,speed:-1,brake:1}).text,'Release Rev, then tap Gas');
  for (const change of [{speed:-1},{speed:19},{checkpoint:{...checkpoint,parking:{heading:0}}}])
    assert.equal(cue(change).text,'Wrong way · turn around');
  const meridianTarget=meridianWorld.nodes.find(n=>n.id==='HB-2');
  assert.equal(guidance({...state,checkpoint:meridianTarget},meridianWorld).text,'Wrong way · turn around');
});
