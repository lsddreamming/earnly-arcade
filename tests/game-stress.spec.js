const { test, expect } = require('@playwright/test');

function rng(seed){let s=seed>>>0;return()=>{s=(1664525*s+1013904223)>>>0;return s/4294967296}}

const shapeRules=require('../shape-fit-rules.js');
test('Shape Fit: 50,000 generated gates remain solvable with a fair reaction window',()=>{
 const random=rng(203);let problem=null;
 for(let score=0;score<50000;score++){
  const gate=shapeRules.gate(score,random),shape=shapeRules.shapes[gate.shapeIndex];
  const arrival=(gate.distance-2.4)/gate.speed,solution=shapeRules.solutionAt(gate,arrival);
  const valid=shapeRules.fits(shape,solution.rotation,solution.offset,shapeRules.shiftedOpening(gate,arrival));
  const distinct=gate.opening.length<35;
  const fair=(gate.distance-2.4)/gate.speed>=4.7;
  if(!problem&&(!valid||!distinct||!fair))problem={score,valid,distinct,fair};
 }
 expect(problem,'first invalid Shape Fit gate').toBeNull();
});

const trafficEngine=require('../traffic-escape-engine.js');
const trafficBoard=trafficEngine.generate, canExit=trafficEngine.canExit, overlap=trafficEngine.overlap, solvable=board=>!!trafficEngine.solution(board);

test('Traffic Escape: 3,500 harder boards stay valid and solvable',()=>{
 const random=rng(9901); let problem=null;
 for(let i=0;i<3500;i++){
  const level=1+(i%7), board=trafficBoard(level,random);
  const noOverlap=board.every((c,idx)=>board.every((o,j)=>idx===j||!overlap(c,o)));
  const canSolve=solvable(board);
  const free=board.filter(c=>canExit(board,c)).length;
  const validFree=free>=1 && free<=(level>=4?2:5);
  const validSize=level<4 || board.length>=9;
  if(!problem && (!noOverlap || !canSolve || !validFree || !validSize)){
    problem={i,level,noOverlap,canSolve,free,size:board.length};
  }
 }
 expect(problem,'first invalid Traffic Escape board').toBeNull();
});


const dodgerDifficulty=require('../dodger-progression.js').difficulty;

test('Neon Dodger: 50,000 endurance waves keep a timed escape',()=>{
  const random=rng(4407);
  let lastOpenLane=1,pairedWaves=0,farShifts=0,followUps=0,triples=0,quads=0,problem=null;

  for(let i=0;i<50000;i++){
    const seconds=i%120;
    const stage=dodgerDifficulty(seconds);
    const paired=random()<stage.pairChance;
    const previousOpen=lastOpenLane;
    let blocked;

    if(paired){
      pairedWaves++;
      let next;
      const farLane=lastOpenLane===0?2:lastOpenLane===2?0:null;
      if(farLane!==null && random()<stage.farShiftChance){
        next=farLane;
      }else if(lastOpenLane===1){
        next=random()<.5?0:2;
      }else{
        next=1;
      }
      lastOpenLane=next;
      blocked=[0,1,2].filter(lane=>lane!==next);

      const shift=Math.abs(lastOpenLane-previousOpen);
      if(shift===2) farShifts++;
      const validShift=shift===1||shift===2;
      const validGap=lastOpenLane>=0&&lastOpenLane<3&&blocked.length===2&&!blocked.includes(lastOpenLane);
      const validWidth=stage.blockWidth>=48&&stage.blockWidth<=52;
      if(!problem&&(!validShift||!validGap||!validWidth)){
        problem={i,seconds,previousOpen,lastOpenLane,shift,blocked,blockWidth:stage.blockWidth};
      }
      if(random()<stage.followUpChance){
        followUps++;
        const firstOpen=lastOpenLane;
        const followUpOpen=firstOpen===1?(random()<.5?0:2):1;
        const followUpBlocked=[0,1,2].filter(lane=>lane!==followUpOpen);
        const validTiming=stage.followUpGapMs>=360&&stage.delay>=620;
        if(!problem&&(!validTiming||Math.abs(followUpOpen-firstOpen)!==1||followUpBlocked.includes(followUpOpen))){
          problem={i,seconds,firstOpen,followUpOpen,followUpBlocked,gapMs:stage.followUpGapMs};
        }
        lastOpenLane=followUpOpen;
        if(random()<(stage.thirdRowChance||0)){
          triples++;
          const thirdOpen=followUpOpen===1?(firstOpen===0?2:0):1;
          const thirdBlocked=[0,1,2].filter(lane=>lane!==thirdOpen);
          const validTriple=Math.abs(thirdOpen-followUpOpen)===1&&thirdBlocked.length===2&&!thirdBlocked.includes(thirdOpen)&&stage.followUpGapMs>=360;
          if(!problem&&!validTriple) problem={i,seconds,firstOpen,followUpOpen,thirdOpen,thirdBlocked};
          lastOpenLane=thirdOpen;
          if(random()<(stage.fourthRowChance||0)){quads++;const fourthOpen=thirdOpen===1?(firstOpen===0?0:2):1;const fourthBlocked=[0,1,2].filter(lane=>lane!==fourthOpen);if(!problem&&(Math.abs(fourthOpen-thirdOpen)!==1||fourthBlocked.includes(fourthOpen)))problem={i,seconds,thirdOpen,fourthOpen};lastOpenLane=fourthOpen;}
        }
      }
    }else{
      const playerLane=i%3;
      blocked=[playerLane];
      if(!problem&&(blocked.length!==1||blocked[0]!==playerLane)){
        problem={i,seconds,blocked};
      }
    }

    if(!problem&&seconds>=30&&!paired){
      problem={i,seconds,reason:'late wave was not paired'};
    }
  }

  expect(problem,'first unfair Neon Dodger wave').toBeNull();
  expect(pairedWaves).toBeGreaterThan(30000);
  expect(farShifts).toBeGreaterThan(3000);
  expect(followUps).toBeGreaterThan(15000);
  expect(triples).toBeGreaterThan(5000);
  expect(quads).toBeGreaterThan(4000);
});
