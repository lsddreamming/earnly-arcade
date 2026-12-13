/* Shape Fit 3D: geometric projection and solvable gate generation. */
(function(root,factory){const rules=factory();if(typeof module==='object'&&module.exports)module.exports=rules;else root.ShapeFitRules=rules;})(typeof globalThis==='object'?globalThis:this,function(){
  const shapes=[
    {name:'Bar',cells:[[-1,0,0],[0,0,0],[1,0,0]]},
    {name:'Corner',cells:[[-1,0,0],[0,0,0],[0,1,0]]},
    {name:'Tee',cells:[[-1,0,0],[0,0,0],[1,0,0],[0,1,0]]},
    {name:'Step',cells:[[-1,0,0],[0,0,0],[0,1,0],[1,1,0]]},
    {name:'Fork',cells:[[-1,0,0],[0,0,0],[1,0,0],[0,0,1]]},
    {name:'Hook',cells:[[-1,0,0],[0,0,0],[0,1,0],[0,1,1]]},
    {name:'Star',cells:[[0,2,0],[-1,1,0],[0,1,0],[1,1,0],[-2,0,0],[-1,0,0],[0,0,0],[1,0,0],[2,0,0],[-2,-1,0],[-1,-1,0],[0,-1,0],[1,-1,0],[2,-1,0],[-2,-2,0],[-1,-2,0],[1,-2,0],[2,-2,0]]}
  ];
  function turn(cells,axis){return cells.map(([x,y,z])=>axis==='x'?[x,-z,y]:axis==='y'?[z,y,-x]:[-y,x,z]);}
  function orient(cells,rotation=[0,0,0]){let out=cells;for(let a=0;a<3;a++)for(let n=0;n<((rotation[a]%4)+4)%4;n++)out=turn(out,['x','y','z'][a]);return out;}
  function projection(cells,offset=0){return [...new Set(cells.map(([x,y])=>(x+offset)+','+y))].sort();}
  function fits(shape,rotation,offset,opening){const allowed=new Set(opening);return projection(orient(shape.cells,rotation),offset).every(cell=>allowed.has(cell));}
  const stages=['Warm-Up','Flow','Rush','Overdrive','Endless Mastery'];
  function stage(score){return score<5?0:score<13?1:score<24?2:score<38?3:4;}
  const nextGoal=score=>[5,13,24,38].find(n=>n>score)||(Math.floor((score-38)/15)+1)*15+38;
  function randomInt(random,n){return Math.min(n-1,Math.max(0,Math.floor(random()*n)));}
  function gate(score,random=Math.random,previous=null){
    const level=stage(score),pool=level===0?2:level===1?4:level===2?6:shapes.length;
    const speed=Math.min(5.8,level===0?3.3:level===1?3.8:level===2?4.2:level===3?4.7:5.2+score*.004);
    if(level>=2&&score%5===0&&previous&&shapes[previous.shapeIndex]&&Array.isArray(previous.rotation)){
      const targetOffset=previous.offset>=1?previous.offset-1:previous.offset+1;
      const opening=projection(orient(shapes[previous.shapeIndex].cells,previous.rotation),targetOffset);
      return {shapeIndex:previous.shapeIndex,rotation:previous.rotation.slice(),offset:targetOffset,opening,speed,level,stage:stages[level],moving:false,rotating:false,pair:true,distance:speed*3.6,solution:{shapeIndex:previous.shapeIndex,rotation:previous.rotation.slice(),offset:targetOffset}};
    }
    const shapeIndex=score===2?6:randomInt(random,pool),shape=shapes[shapeIndex],rotation=[0,0,0];
    rotation[2]=randomInt(random,level===0?2:4);
    if(level>=2)rotation[0]=randomInt(random,2);
    if(level>=3)rotation[1]=randomInt(random,2);
    const offset=level===0||shapeIndex===6?0:randomInt(random,3)-1;
    const opening=projection(orient(shape.cells,rotation),offset);
    // An extra cell in the opening permits a near miss without changing score.
    if(level===0)for(const key of opening.slice()){const [x,y]=key.split(',').map(Number);if(x<2)opening.push((x+1)+','+y);}
    const moving=level>=2&&score%3===1,rotating=level>=2&&score%4===2&&offset===0&&!moving;
    return {shapeIndex,rotation,offset,opening:[...new Set(opening)].sort(),speed,level,stage:stages[level],moving,rotating,distance:Math.max(18,speed*5.5),solution:{shapeIndex,rotation:rotation.slice(),offset}};
  }
  function shiftedOpening(gate,time){const sway=gate.moving?Math.round(Math.sin(time*1.8)*.6):0;return gate.opening.map(key=>{let [x,y]=key.split(',').map(Number);if(gate.rotating&&time>=1.95)[x,y]=[-y,x];return (x+sway)+','+y;});}
  function solutionAt(gate,time){const turns=gate.rotation.slice();if(gate.rotating&&time>=1.95)turns[2]=(turns[2]+1)%4;const sway=gate.moving?Math.round(Math.sin(time*1.8)*.6):0;return {shapeIndex:gate.shapeIndex,rotation:turns,offset:gate.offset+sway};}
  return {shapes,turn,orient,projection,fits,gate,stage,stages,nextGoal,shiftedOpening,solutionAt};
});
