import '../tests/street-racing-audio.cases.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {getEventListeners} from 'node:events';

const src=readFileSync(new URL('../street-racing-main.js',import.meta.url),'utf8');
const section=(a,b)=>{const start=src.indexOf(a),end=src.indexOf(b,start);assert.ok(start>=0&&end>start);return src.slice(start,end)};
const loss='webglcontextlost';
function setup(fault=''){
  const stats={built:0,disposed:0,swaps:0,created:0,lite:0,steps:0,saved:0,paused:0,errors:[],queue:[]};
  const original=new EventTarget(), replacement=new EventTarget();
  const state={mission:{status:'active'},x:5};
  const map={};
  const menu={open:true};
  original.cloneNode=()=>replacement;
  original.replaceWith=c=>{assert.equal(c,replacement);stats.swaps++};
  original.getContext=()=>({isContextLost:()=>fault!=='unrelated'});
  function graphicsCall(key){if(fault===key||(fault==='unrelated'&&key==='render'))throw Error(fault)}
  const graphics={createRenderer(){
    stats.built++;graphicsCall('init');
    return {dispose(){stats.disposed++;graphicsCall('dispose')},resize(){graphicsCall('resize')},render(s,v,g){stats.lastGap=g;graphicsCall('render')}};
  }};
  function createFallbackRenderer(c,m){
    assert.equal(c,replacement);stats.map=m;stats.created++;graphicsCall('no2d');
    return {dispose(){stats.retired=true},resize(){stats.resized=true},render(s,v){stats.lite++;stats.latest=s;stats.view=v;graphicsCall('liteRender')}};
  }
  // Execute the actual factory, inspection draw and frame loop with inert UI/audio/storage.
  const api=Function('stats','scene','menu','graphics','createFallbackRenderer','state','map',`
    const game={state,step(dt,input){stats.steps++;stats.input=input;state.x++}};
    const frameProfile=null,document={hidden:false},soundOn=false;
    const controls=()=>({throttle:1}),requestAnimationFrame=f=>stats.queue.push(f),persistCareer=()=>stats.saved++,updateHud=()=>{},pause=()=>{stats.paused++;menu.open=true};
    const setText=(k,v)=>stats.label=v,fail=e=>{stats.errors.push(e.message);stopped=true;renderer?.dispose()};
    const drivingSettings=()=>({quality:'balanced'}),settings={},inspectionAngle='side',inspectionAngles={side:1},$=()=>({setAttribute(){}});
    let compatibilityMode=false,renderer,rendererFactory,inspecting=false,stopped=false,lastFrame,lastHud;
    ${section('function drawInspection()', 'function startInspection()')}
    ${section('function frame(now)', 'async function boot()')}
    ${section('  function compatibilityRenderer(', '  world = map.world;')}
    renderer=rendererFactory(scene,map);
    requestAnimationFrame(frame);
    return {get renderer(){return renderer},inspect(){inspecting=true},swap(m){renderer.dispose();renderer=rendererFactory(scene,m)}};
  `)(stats,original,menu,graphics,createFallbackRenderer,state,map);
  return {stats,original,replacement,state,menu,api,map,lose:()=>original.dispatchEvent(new Event(loss)),tick:now=>stats.queue.shift()(now)};
}
test('loss on welcome redraws once and ignores retired canvas events',()=>{
  const {stats,lose,state,menu,original,map}=setup();
  lose();lose();original.dispatchEvent(new Event('webglcontextrestored'));
  assert.equal(stats.map,map);assert.equal(stats.latest,state);assert.match(stats.label,/Compatibility/);
  assert.equal(menu.open,true);assert.deepEqual([stats.disposed,stats.swaps,stats.created,stats.lite,stats.steps,stats.saved,stats.queue.length],[1,1,1,1,0,0,1]);
  assert.equal(getEventListeners(original,loss).length,0);
});
test('active loss keeps one RAF, input, live progress and single terminal commit',()=>{
  const {stats,lose,state,menu,tick}=setup();
  menu.open=false;tick(0);tick(32);assert.equal(stats.lastGap,32);lose();tick(48);
  assert.equal(state.x,8);assert.equal(stats.latest,state);assert.equal(stats.input.throttle,1);assert.equal(stats.queue.length,1);
  state.mission.status='complete';tick(64);tick(80);
  assert.deepEqual([stats.steps,stats.saved,stats.paused,stats.queue.length,stats.errors.length],[4,1,1,1,0]);
});
test('retiring a city releases its listener, inspection and new city survive',()=>{
  const {stats,lose,api,original}=setup();const next={name:'next'};
  api.swap(next);assert.equal(getEventListeners(original,loss).length,1);
  api.inspect();lose();assert.equal(stats.view.inspectAngle,1);assert.equal(stats.map,next);assert.equal(stats.disposed,2);
  api.swap({});assert.equal(stats.swaps,1);assert.equal(stats.built,2);
});
for(const fault of ['init','resize','render'])test(fault+' failure before the event hands off once',()=>{
  const {stats,lose,api,state}=setup(fault);
  api.renderer.resize();api.renderer.render(state,{});lose();
  assert.equal(stats.latest,state);assert.deepEqual([stats.swaps,stats.lite,stats.disposed,stats.errors.length],[1,1,fault==='init'?0:1,0]);
});
test('unrelated failure propagates normally',()=>{
  const {stats,api}=setup('unrelated');assert.throws(()=>api.renderer.render(),/unrelated/);assert.equal(stats.swaps,0);
});
test('cleanup exception does not block recovery',()=>{
  const {stats,lose}=setup('dispose');lose();assert.equal(stats.lite,1);assert.equal(stats.disposed,1);
});
for(const fault of ['no2d','liteRender'])test(fault+' stops once if fallback is impossible',()=>{
  const {stats,lose,tick}=setup(fault);lose();lose();tick(0);
  assert.deepEqual(stats.errors,[fault]);assert.equal(stats.disposed,1);assert.equal(stats.queue.length,0);
  if(fault==='liteRender')assert.equal(stats.retired,true);
});
