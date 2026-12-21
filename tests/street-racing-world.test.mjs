import {test} from 'node:test';
import assert from 'node:assert/strict';
import {world, meridianWorld} from '../street-racing-world.js';
import {createGame} from '../street-racing-gameplay.js';
import {createCareerGame} from '../street-racing-career.js';
import {guidance} from '../street-racing-navigation.js';
import {travel,earnHarbor} from './street-racing-route-driver.mjs';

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
