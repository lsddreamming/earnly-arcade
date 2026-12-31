const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const rules=require('../shape-fit-rules.js');

test('Shape Fit 3D gates are geometric, solvable and bounded',()=>{
  const original=JSON.stringify(rules.shapes);
  for(const random of [()=>0,()=>.5,()=>.999999])for(const score of [0,1,4,5,12,13,23,24,37,38,500]){
    const g=rules.gate(score,random),shape=rules.shapes[g.shapeIndex];
    assert.equal(rules.fits(shape,g.rotation,g.offset,g.opening),true);
    assert.equal(rules.fits(shape,g.rotation,g.offset, rules.shiftedOpening(g,0)),true);
    const arrival=(g.distance-2.4)/g.speed,solution=rules.solutionAt(g,arrival);
    assert.equal(rules.fits(shape,solution.rotation,solution.offset,rules.shiftedOpening(g,arrival)),true);
    assert.ok(Math.abs(solution.offset)<=2);
    assert.ok(g.distance/g.speed>=5.4);
    assert.ok((g.distance-2.4)/g.speed>=4.7);
    assert.ok(g.speed<=5.8);
    assert.ok(g.opening.every(key=>{const [x,y]=key.split(',').map(Number);return x>=-3&&x<=3&&y>=-2&&y<=2;}));
    assert.ok(g.opening.length < 35);
  }
  for(const score of [15,20,25,30,40,100]){
    const before=rules.gate(score-1,()=>.5),prior=rules.solutionAt(before,(before.distance-2.4)/before.speed);
    const pair=rules.gate(score,()=>.7,prior);
    assert.equal(pair.pair,true);
    assert.equal(Math.abs(pair.offset-prior.offset),1);
    assert.ok(pair.distance/pair.speed>=3.5);
    assert.ok((pair.distance-2.4)/pair.speed>=3);
    assert.equal(rules.fits(rules.shapes[prior.shapeIndex],prior.rotation,pair.offset,pair.opening),true);
  }
  assert.equal(rules.fits(rules.shapes[0],[0,0,0],0,[]),false);
  const star=rules.shapes.find(shape=>shape.name==='Star');
  assert.deepEqual(star.cells.filter(([,y])=>y===-2).map(([x])=>x).sort((a,b)=>a-b),[-2,-1,1,2]);
  assert.equal(rules.fits(rules.shapes[0],[0,0,0],2,rules.gate(2,()=>.5).opening),false);
  assert.deepEqual([0,5,13,24,38,100].map(rules.stage),[0,1,2,3,4,4]);
  assert.deepEqual([0,5,13,24,38].map(rules.nextGoal),[5,13,24,38,53]);
  assert.equal(JSON.stringify(rules.shapes),original);
});
test('Shape Fit WebGL Euler rotation matches the collision lattice',async()=>{
  const THREE=await import('../arcade-three.module.min.js');
  for(const shape of rules.shapes)for(let x=0;x<4;x++)for(let y=0;y<4;y++)for(let z=0;z<4;z++){
    const euler=new THREE.Euler(x*Math.PI/2,y*Math.PI/2,z*Math.PI/2,'ZYX');
    const rendered=shape.cells.map(cell=>new THREE.Vector3(...cell).applyEuler(euler).toArray().map(Math.round).join(',')).sort();
    const collision=rules.orient(shape.cells,[x,y,z]).map(cell=>cell.join(',')).sort();
    assert.deepEqual(rendered,collision,shape.name+' '+[x,y,z]);
  }
});

const html=fs.readFileSync('lanerunner.html','utf8');
function steering(){
  const listeners={};
  const element=name=>({name,textContent:'',disabled:false,dataset:{},classList:{toggle(){}},contains:t=>t?.name===name,setAttribute(){},setPointerCapture(){},releasePointerCapture(){},addEventListener(type,fn){listeners[name+':'+type]=fn;}});
  const elements=Object.fromEntries(['game','laneControlZone','laneLeft','laneRight','lanePosition'].map(n=>[n,element(n)]));
  const document={body:{classList:{contains:()=>false}},getElementById:n=>elements[n],addEventListener(type,fn){listeners['document:'+type]=fn;}};
  const state={document,canvas:elements.game,laneControlZone:elements.laneControlZone,laneLeft:elements.laneLeft,laneRight:elements.laneRight,lanes:[72,180,288],laneDangerStartY:280,laneDangerEndY:430,obstacles:[],running:true,starting:false,pauseStartedAt:0,lane:1,targetLane:1,startGame(){},Arcade:{feedback(){},isProtectedGameControlTarget:t=>!!t?.protected,inExpandedGameZone:()=>true}};
  vm.createContext(state);
  vm.runInContext(html.slice(html.indexOf('    function setLane('),html.indexOf('    let earnlyRunStartedAt='))+html.slice(html.indexOf('    let lanePointer='),html.indexOf('    function pauseLaneRunner()')),state);
  const fire=(owner,type,more={})=>listeners[owner+':'+type]({pointerId:1,isPrimary:true,pointerType:'touch',button:0,clientX:100,clientY:100,target:elements[owner],currentTarget:elements[owner],preventDefault(){},...more});
  return {state,fire};
}
test('Lane Runner consumes one lane change per gesture and ignores other fingers',()=>{
  const {state:s,fire}=steering();fire('game','pointerdown');
  fire('game','pointerdown',{pointerId:2,isPrimary:false});fire('document','pointermove',{pointerId:2,clientX:200});assert.equal(s.lane,1);
  fire('document','pointermove',{clientX:135});assert.equal(s.lane,2);
  fire('document','pointermove',{clientX:30});fire('document','pointerup',{clientX:30});assert.equal(s.lane,2);
  fire('laneLeft','click');assert.equal(s.lane,1);fire('laneLeft','click');fire('laneLeft','click');assert.equal(s.lane,0);
});
test('Lane Runner rejects diagonals, cancellations and protected controls',()=>{
  for(const cancellation of ['pointercancel','lostpointercapture']){
    const {state:s,fire}=steering();fire('game','pointerdown');fire('document','pointermove',{clientX:140,clientY:150});assert.equal(s.lane,1);
    fire(cancellation==='pointercancel'?'document':'game',cancellation);fire('document','pointermove',{clientX:200});assert.equal(s.lane,1);
    fire('game','pointerdown',{target:{protected:true}});fire('document','pointermove',{clientX:200});assert.equal(s.lane,1);
  }
});
test('Lane Runner pause clears gestures and held keys do not skip lanes',()=>{
  const {state:s,fire}=steering();fire('game','pointerdown');s.clearLaneGesture();s.pauseStartedAt=100;
  fire('laneRight','click');fire('document','keydown',{key:'ArrowRight'});assert.equal(s.lane,1);
  s.pauseStartedAt=0;fire('document','pointermove',{clientX:200});assert.equal(s.lane,1);
  fire('document','keydown',{key:'ArrowLeft',repeat:true});assert.equal(s.lane,1);
  fire('document','keydown',{key:'ArrowLeft',target:{closest:()=>true}});assert.equal(s.lane,1);
  fire('document','keydown',{key:'ArrowLeft'});assert.equal(s.lane,0);
});
test('web and native assets match and changed scripts parse',()=>{
  for(const file of ['lanerunner.html','lane-runner.css','mini.html','mini-games.js','shape-fit.css','shape-fit-rules.js','shape-fit-game.js','game-guides.html','games.html'])assert.equal(fs.readFileSync(file,'utf8'),fs.readFileSync('www/'+file,'utf8'),file);
  for(const [,script] of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))new vm.Script(script);
  new vm.Script(fs.readFileSync('mini-games.js','utf8'));
});
