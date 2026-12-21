import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {driveMix, createDriveAudio} from '../street-racing-drive-audio.js';

const file=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const shell=file('street-racing-main.js');
test('audio, buttons and driving shell match in both builds',()=>{
  for(const path of ['street-racing-main.js','street-racing-drive-audio.js','street-racing.html'])
    assert.equal(file(path),file('www/'+path));
});
for(const [carId,voice,shifts] of [['CAR-001','scout',[11,21,32]],['CAR-002','harbor',[12,23,34]]]){
  test(carId+' pulls, shifts, coasts and backs up',()=>{
    const motor=(speed,throttle=1)=>driveMix({carId,speed},{throttle}).voices[voice];
    assert.ok(motor(0).rate>motor(0,0).rate);
    assert.ok(motor(8).gain>motor(8,0).gain);
    for(const speed of shifts) {
      assert.ok(motor(speed+1.5).rate<motor(speed).rate);
      assert.ok(motor(speed+.7).gain<motor(speed).gain);
      assert.ok(motor(-speed-1.5).rate>=motor(-speed).rate);
    }
    for(let i=-440;i<=440;i++){
      const {rate,gain}=motor(i/10);
      assert.ok(rate>0 && rate<=2.2 && gain>0 && gain<.25);
    }
  });
}

function context(){
  const buffers=[], gains=[];
  const param=()=>({value:0,cancelScheduledValues(){},setValueAtTime(v){this.value=v},setTargetAtTime(v){this.value=v}});
  const node={connect(){},disconnect(){},start(){},stop(){}};
  return {state:'running',currentTime:0,buffers,gains,
    createGain(){const gain=param();gains.push(gain);return {...node,gain}},
    createBufferSource(){return {...node,playbackRate:param()}},
    createBuffer(_,length){const data=new Float32Array(length);buffers.push(data);return {getChannelData:()=>data}},
    close(){this.state='closed'}
  };
}
test('warm audio plays only on a driving frame and reuses bounded, distinct loops',async()=>{
  const ctx=context();
  const mix=createDriveAudio({initialContext:ctx,contextFactory(){throw Error('duplicate')}});
  assert.equal(await mix.enable(),true);
  assert.equal(ctx.gains[0].value,0);
  assert.equal(ctx.buffers.length,9);
  const [a,b]=ctx.buffers;
  assert.notDeepEqual(a,b);
  for(const data of [a,b]){
    assert.ok(Math.abs(data.reduce((n,x)=>n+x,0)/data.length)<1e-6);
    assert.ok(data.every(x=>Math.abs(x)<.95));
    assert.ok(Math.abs(data[0]-data.at(-1))<.25);
  }
  assert.ok(mix.update({speed:8},{throttle:1},{volume:.5}));
  assert.equal(ctx.gains[0].value,.5);
  mix.silence();
  assert.equal(ctx.gains[0].value,0);
  assert.ok(await mix.enable());
  assert.equal(ctx.buffers.length,9);
  mix.dispose();
  assert.equal(ctx.state,'closed');
});

function driver(store,audio) {
  const sound=shell.slice(shell.indexOf('const muteKey='),shell.indexOf('function chooseVehicle'));
  const resume=shell.slice(shell.indexOf('function resume()'),shell.indexOf('function recover()'));
  return new Function('sessionStorage','driveAudio',`
    const menu={open:true,close(){this.open=false}}, document={hidden:false};
    const game={state:{}}, stopped=false, inspecting=false, careerMode=false, betaHistoryMarked=true;
    let soundOn=false,soundPending=false,soundRevision=0,audioLoading=false,lastFrame,lastHud;
    const $=()=>({setAttribute(){}}),setText=()=>{},release=()=>{},updateHud=()=>{};
    ${sound}
    ${resume}
    return {resume, toggleSound, pause(){menu.open=true;silenceSound()}, playing:()=>soundOn};
  `)(store,audio);
}
test('start is automatic, a late result cannot unpause sound, and mute survives reload',async()=>{
  let calls=0, resolve;
  const audio={silence(){},enable(){calls++;return new Promise(r=>resolve=r)}};
  const map=new Map(), store={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
  let d=driver(store,audio);
  assert.equal(calls,0);
  d.resume();assert.equal(calls,1);
  d.pause();resolve(true);await Promise.resolve();
  assert.equal(d.playing(),false);
  d.toggleSound();d.resume();assert.equal(calls,1);
  d=driver(store,audio);d.resume();assert.equal(calls,1);
  d.pause();d.toggleSound();d.resume();assert.equal(calls,2);
  resolve(true);await Promise.resolve();assert.ok(d.playing());
});
test('unavailable sound and blocked storage do not stop driving',async()=>{
  const d=driver(null,{enable(){throw Error('blocked')},silence(){}});
  d.resume();await Promise.resolve();assert.equal(d.playing(),false);
  d.pause();d.toggleSound();d.resume();assert.equal(d.playing(),false);
});
