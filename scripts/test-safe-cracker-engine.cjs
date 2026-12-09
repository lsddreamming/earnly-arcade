const {test}=require('node:test'),assert=require('node:assert/strict'),E=require('../safe-cracker-engine');
let seed=39128;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};

test('generated combinations alternate direction and keep each contact reachable',()=>{
 for(const score of [0,4,5,15,33,50,100,200,1000])for(let cleared=0;cleared<30;cleared++)for(let i=0;i<20;i++){
  const c=E.create(score,cleared,random),vault=(cleared+1)%10===0;
  assert.equal(c.vault,vault);
  assert.equal(c.tumblers,vault?4:3);
  assert.equal(c.combination.length,c.tumblers);
  assert.equal(c.directions.length,c.tumblers);
  assert.ok(c.limit>=10000);
  assert.ok(c.tolerance>=2.8);
  for(let step=0;step<c.tumblers;step++){
   const target=c.combination[step],direction=c.directions[step];
   assert.ok(Number.isInteger(target)&&target>=0&&target<100);
   assert.ok(direction===1||direction===-1);
   if(step){assert.equal(direction,-c.directions[step-1]);assert.ok(E.distance(target,c.combination[step-1])>=18);}
   assert.equal(E.grade(c,step,target,direction),'perfect');
   assert.equal(E.grade(c,step,target,-direction),'direction');
   assert.equal(E.proximity(c,step,target),1);
   assert.equal(E.grade(c,step,E.normalize(target+25),direction),'miss');
  }
 }
});

test('dial wraps through zero and near contacts are visible without granting a miss',()=>{
 assert.equal(E.normalize(-1),99);assert.equal(E.normalize(101),1);
 assert.equal(E.distance(99,1),2);assert.equal(E.distance(25,75),50);
 const c={tumblers:1,directions:[-1],combination:[99],tolerance:3};
 assert.equal(E.grade(c,0,99,-1),'perfect');
 assert.equal(E.grade(c,0,1,-1),'clean');
 assert.equal(E.grade(c,0,3,-1),'miss');
 assert.equal(E.grade(c,0,99,1),'direction');
 assert.ok(E.proximity(c,0,1)>E.proximity(c,0,3));
 assert.equal(E.proximity(c,0,25),0);
 assert.equal(E.proximity(c,1,99),0);
 assert.equal(E.grade(c,1,99,-1),'miss');
 assert.equal(E.directionLabel(1),'RIGHT');assert.equal(E.directionLabel(-1),'LEFT');
});
