import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRenderer} from '../street-racing-renderer.js'
import {world} from '../street-racing-world.js'

// Run real renderer decisions with synthetic RAF intervals and a WebGL stub.
// Count mirror storage changes; no GPU timing or device-speed inferences.
function setup(t,software=false){
  let allocations=0
  const ok=()=>1
  const gl=new Proxy({
    FRAMEBUFFER_COMPLETE:1,
    getExtension:()=>software?{UNMASKED_RENDERER_WEBGL:1}:null,
    getParameter:()=>software?'SwiftShader':'',
    renderbufferStorage:()=>{allocations++},
  },{get:(o,k)=>o[k]??ok})
  const canvas={clientWidth:1280,clientHeight:720,getContext:()=>gl}
  const renderer=createRenderer(canvas,world,{profile:true})
  t.after(()=>renderer.dispose())
  const state=Object.freeze({x:0,z:0,heading:0,time:0})
  function run(n,ms,quality='balanced'){
    for(let i=0;i<n;i++)renderer.render(state,{quality},typeof ms==='function'?ms(i):ms)
  }
  function check(scale,width,height,expected){
    const d=renderer.diagnostics()
    assert.deepEqual([d.resolutionScale,canvas.width,canvas.height,allocations],[scale,width,height,expected])
  }
  return {run,check,renderer,canvas}
}

test('sustained slow driving changes only two bounded targets, recovers over four healthy windows per step',t=>{
  const {run,check,renderer}=setup(t)
  run(1,0)
  run(11,100)
  check(1,1280,720,1)
  run(1,100)
  check(.8,1024,576,2)
  run(240,100)
  check(.625,800,450,3)
  assert.deepEqual(renderer.diagnostics().reflection,{enabled:true,width:304,height:171})
  run(600,30)
  check(.625,800,450,3)
  run(239,20)
  check(.625,800,450,3)
  run(1,20)
  check(.8,1024,576,4)
  run(240,20)
  check(1,1280,720,5)
})
test('window vote needs sustained pressure, and neutral windows interrupt recovery',t=>{
  const {run,check}=setup(t)
  // 20 x 50 + 10 x 20 = 1200 ms. Fewer than three quarters were slow.
  for(let i=0;i<4;i++){run(20,50);run(10,20)}
  check(1,1280,720,1)
  // 24 x 45 + 8 x 15 = 1200 ms. Exactly three quarters were slow.
  run(24,45)
  run(8,15)
  check(.8,1024,576,2)
  run(180,20)
  run(40,30)
  run(180,20)
  check(.8,1024,576,2)
  run(60,20)
  check(1,1280,720,3)
})
test('isolated stalls, jitter, invalid samples, menu draws and pause/resume break pressure',t=>{
  const {run,check}=setup(t)
  run(1,0)
  run(240,i=>i%2?39:41)
  run(1,undefined)
  run(240,i=>i%60===0?1000:16)
  for(const gap of [0,undefined,-1,NaN,Infinity,30000]){
    run(5,400)
    run(1,gap)
  }
  run(5,400)
  check(1,1280,720,1)
  run(1,400)
  check(.8,1024,576,2)
  run(1,0)
  run(180,20)
  run(1,undefined)
  run(180,20)
  check(.8,1024,576,2)
})
test('manual High resets the budget, Performance can adapt without enabling reflections',t=>{
  const {run,check,renderer}=setup(t)
  run(12,200)
  check(.625,800,450,3)
  run(100,200,'high')
  check(1,1280,720,4)
  run(1,0,'performance')
  const initial=renderer.diagnostics().canvas
  assert.equal(initial.width,1229)
  run(80,200,'performance')
  check(.625,768,432,4)
  assert.equal(renderer.diagnostics().reflection.enabled,false)
  run(1,0,'balanced')
  check(1,1280,720,5)
})
test('software renderer stays fixed and never enables the mirror',t=>{
  const {run,check,renderer}=setup(t,true)
  for(const key of ['balanced','performance','high']){
    run(80,200,key)
    assert.equal(renderer.mode,'software')
    check(1,565,318,0)
    assert.equal(renderer.diagnostics().reflection.enabled,false)
  }
})
test('both shells pass raw driving gaps and ship identical renderer code',()=>{
  const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8')
  for(const file of ['street-racing-main.js','street-racing-renderer.js'])
    assert.equal(read(file),read('www/'+file))
  const main=read('street-racing-main.js')
  assert.match(main,/const frameGapMs = lastFrame === undefined \? 0 : now-lastFrame/)
  assert.match(main,/renderer\.render\(game\.state, drivingSettings\(\), frameGapMs\)/)
})
