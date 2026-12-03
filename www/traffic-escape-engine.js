(function(root){
 'use strict';
 const SIZE=6,COUNTS=[6,7,8,9,9,10,10],LIMITS=[16,14,12,10,9,8,7];
 const MIN_DEPTH=[3,4,5,5,6,6,7];
 const districts=['Harbor Start','Market Mile','Garden Junction','Skyline Square','Sunset Avenue','Midnight Crossing','City Center'];
 const colors=['#69d4ef','#8ce4ba','#b5b5ff','#ffd18d','#ffa6b9','#99c1ff','#ffe193'];
 function cells(c){return Array.from({length:c.len},(_,n)=>[c.x+(c.h?n:0),c.y+(c.h?0:n)]);}
 function overlap(a,b){const set=new Set(cells(a).map(p=>p.join(',')));return cells(b).some(p=>set.has(p.join(',')));}
 function firstBlocker(list,car){
  const axis=car.h?'x':'y', lane=car.h?'y':'x';
  const front=car[axis]+(car.dir>0?car.len-1:0);
  let nearest, distance=SIZE;
  for(const other of list){
   if(other===car)continue;
   const parallel=car.h===other.h;
   const lastLane=other[lane]+(parallel?0:other.len-1);
   if(car[lane]<other[lane]||car[lane]>lastLane)continue;
   const edge=other[axis]+(parallel&&car.dir<0?other.len-1:0);
   const gap=(edge-front)*car.dir;
   if(gap>0&&gap<distance){nearest=other;distance=gap;}
  }
  return nearest;
 }
 function canExit(list,car){return !firstBlocker(list,car);}
 // Each wave can leave in any order. Later waves depend on earlier ones.
 function dependencyDepth(board){
  let remaining=board,depth=0;
  while(remaining.length){
   const blocked=remaining.filter(car=>!canExit(remaining,car));
   if(blocked.length===remaining.length)return 0;
   remaining=blocked;
   depth++;
  }
  return depth;
 }
 // Removing an exit can only open space. Greedy removal is a complete solver
 // for this rule set; no exponential search is needed on the player's phone.
 function solution(list){const remaining=[...list],out=[];while(remaining.length){const i=remaining.findIndex(c=>canExit(remaining,c));if(i<0)return null;out.push(remaining[i].id);remaining.splice(i,1);}return out;}
 // Solvable district layouts for when random placement exhausts its budget.
 // Each tuple is x, y, length, horizontal, direction.
 const fallbackBoards=[
  [[3,1,2,0,1],[1,5,2,1,1],[4,0,2,1,-1],[4,4,2,0,-1],[0,2,3,0,1],[0,0,2,0,1]],
  [[0,3,3,1,-1],[2,0,2,1,-1],[1,2,2,1,1],[5,3,2,0,-1],[1,0,2,0,1],[4,1,3,0,-1],[4,0,2,1,1]],
  [[2,0,3,0,1],[4,4,2,0,1],[3,1,3,1,-1],[1,1,2,0,1],[0,1,2,0,-1],[0,3,3,0,-1],[2,3,3,1,-1],[1,4,2,1,-1]],
  [[0,0,2,1,-1],[3,1,2,0,1],[2,4,3,1,-1],[4,0,3,0,1],[1,3,2,0,-1],[4,5,2,1,1],[3,3,2,1,-1],[2,2,2,0,1],[5,3,2,0,1]],
  [[2,4,2,0,-1],[1,0,2,1,-1],[1,2,2,0,1],[3,4,3,1,-1],[4,0,2,1,-1],[0,5,2,1,1],[5,1,3,0,-1],[2,2,2,0,-1],[2,1,2,1,1]],
  [[2,0,3,0,1],[0,0,2,1,1],[5,3,2,0,-1],[4,1,2,1,-1],[2,3,2,1,-1],[0,3,3,0,1],[0,1,2,0,1],[2,5,3,1,-1],[1,1,2,0,-1],[3,2,3,1,-1]],
  [[0,4,2,1,1],[2,3,3,1,-1],[5,1,3,0,1],[2,1,2,1,1],[1,1,3,0,-1],[0,0,3,0,1],[4,1,2,0,1],[0,5,3,1,1],[5,4,2,0,1],[1,0,2,1,-1]],
 ];
 function transform(board,turns,mirror){return board.map(c=>{
  let points=cells(c),dx=c.h?c.dir:0,dy=c.h?0:c.dir;
  if(mirror){points=points.map(([x,y])=>[5-x,y]);dx=-dx;}
  for(let i=0;i<turns;i++){points=points.map(([x,y])=>[5-y,x]);[dx,dy]=[-dy,dx];}
  return {...c,x:Math.min(...points.map(p=>p[0])),y:Math.min(...points.map(p=>p[1])),h:dx!==0,dir:dx||dy};
 });}
 function signature(board){return board.map(c=>[c.x,c.y,c.len,+c.h,c.dir].join(':')).sort().join('|');}
 function generate(level,random=Math.random,recent=[]){
  const district=Math.max(0,Math.min(6,level-1));
  const n=COUNTS[district],maxOpen=district>=4?1:2;
  const rand=()=>{const v=Number(random());return Number.isFinite(v)?Math.max(0,Math.min(1-Number.EPSILON,v)):0;};
  for(let attempt=0;attempt<96;attempt++){
   const board=[],occupied=new Uint8Array(SIZE*SIZE);
   for(let id=0;id<n;id++){
    for(let tries=0;tries<60;tries++){
     const h=rand()<.5,len=rand()<(level>=4?.46:level>=2?.30:.18)?3:2;
     const c={id,x:Math.floor(rand()*(SIZE-(h?len:1)+1)),y:Math.floor(rand()*(SIZE-(h?1:len)+1)),h,len,dir:rand()<.5?-1:1};
     const start=c.y*SIZE+c.x,step=h?1:SIZE;
     let offset=0;
     while(offset<len&&!occupied[start+offset*step])offset++;
     if(offset!==len)continue;
     for(let cell=0;cell<len;cell++)occupied[start+cell*step]=1;
     board.push(c);
     break;
    }
    if(board.length!==id+1)break;
   }
   if(board.length!==n)continue;
   const free=board.filter(c=>canExit(board,c)).length;
   if(free<1||free>maxOpen||dependencyDepth(board)<MIN_DEPTH[district]||recent.includes(signature(board)))continue;
   return board;
  }
  const base=fallbackBoards[district].map(([x,y,len,h,dir],id)=>({x,y,len,h:Boolean(h),dir,id}));
  const turn=Math.floor(rand()*4);
  const mirror=rand()<.5;
  for(let variant=0;variant<8;variant++){
   const board=transform(base,(turn+variant)%4,variant<4?mirror:!mirror);
   if(!recent.includes(signature(board)))return board;
  }
  return transform(base,turn,mirror);
 }

 function create(random=Math.random){
  const state={cars:[],level:1,cleared:0,strikes:0,phase:'ready',remaining:16,elapsed:0,time:0,phaseLeft:0,pending:null,roads:0,cleanRoads:0,fastClears:0,streak:0,bestStreak:0,bestRoadTime:null,boardStrikes:0,reason:'',events:[]};
  const s=state,recent=[];
  function event(type,extra={}){s.events.push({type,...extra});}
  function load(){s.cars=generate(s.level,random,recent);recent.push(signature(s.cars));s.remaining=LIMITS[s.level-1];s.elapsed=0;s.boardStrikes=s.strikes;s.phase='play';s.pending=null;event('road');}
  function end(reason){s.phase='over';s.reason=reason;s.pending=null;event('over',{reason});}
  function takeEvents(){return s.events.splice(0);}
  function tap(id){
   if(s.phase!=='play'||s.remaining<=0)return false;
   const car=s.cars.find(c=>c.id===id);if(!car)return false;
   const blocker=firstBlocker(s.cars,car);
   if(blocker){
    s.strikes++;s.streak=0;event('blocked',{id,blockerId:blocker.id});
    if(s.strikes>=3)end('crashes');else{s.phase='blocked';s.phaseLeft=.30;}
    return false;
   }
   s.pending=id;s.phase='exit';s.phaseLeft=.18;event('exit',{id});return true;
  }
  function settle(){
   const id=s.pending;s.cars=s.cars.filter(c=>c.id!==id);s.pending=null;s.cleared++;s.streak++;s.bestStreak=Math.max(s.streak,s.bestStreak);event('score',{id});
   if(!s.cars.length){
    s.roads++;const clean=s.strikes===s.boardStrikes,quick=s.elapsed<=Math.max(6,LIMITS[s.level-1]*.58);
    if(clean)s.cleanRoads++;if(quick)s.fastClears++;
    s.bestRoadTime=s.bestRoadTime===null?s.elapsed:Math.min(s.bestRoadTime,s.elapsed);
    event('clear',{level:s.level,clean,quick,seconds:s.elapsed});
    if(s.level===7)end('complete');else{s.phase='transition';s.phaseLeft=.75;}
   }else if(s.remaining<=0)end('timeout');else s.phase='play';
  }
  function advance(dt){
   dt=Number(dt);if(!Number.isFinite(dt)||dt<=0||s.phase==='over'||s.phase==='ready')return takeEvents();
   while(dt>1e-9&&s.phase!=='over'){
    const timed=s.phase!=='transition',waiting=s.phase!=='play';
    const until=waiting?s.phaseLeft:s.remaining;
    // A committed exit may finish beyond zero; uncommitted taps may not.
    const step=Math.min(dt,until);s.time+=step;dt-=step;
    if(timed){s.elapsed+=step;s.remaining=Math.max(0,s.remaining-step);}
    if(waiting)s.phaseLeft-=step;
    if(s.phase==='play'&&s.remaining<=1e-9)end('timeout');
    else if(waiting&&s.phaseLeft<=1e-9){if(s.phase==='exit')settle();else if(s.phase==='transition'){s.level++;load();}else if(s.remaining<=0)end('timeout');else s.phase='play';}
   }
   return takeEvents();
  }
  return {state,start(){if(s.phase==='ready')load();return takeEvents();},tap,advance,takeEvents};
 }
 const api={SIZE,COUNTS,LIMITS,MIN_DEPTH,districts,colors,cells,overlap,firstBlocker,canExit,dependencyDepth,solution,signature,generate,create};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.TrafficEscapeEngine=api;
})(typeof window!=='undefined'?window:globalThis);
