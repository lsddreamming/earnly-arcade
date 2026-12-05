/* Bounce Run's fixed-step physics and reachable obstacle groups. Shared by web/native QA. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.BounceRunEngine=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  'use strict';
  const GROUND=349,JUMP=-9.6,STEP=1000/60;
  function speedFor(cleared){
    // Get into the fun immediately: a brisk launch and smooth speed-up
    // after each clear, without changing jump physics or reward scoring.
    if(cleared<5)return 3.25+cleared*.28;
    if(cleared<10)return 4.65+(cleared-5)*.22;
    if(cleared<20)return 5.75+(cleared-10)*.115;
    if(cleared<35)return 6.9+(cleared-20)*.07;
    return Math.min(10,7.95+(cleared-35)*.045);
  }
  function flight(){
    let y=GROUND,vy=JUMP,t=0,first=0,last=0;
    while(t++<100){vy+=vy<0?.40:.46;y+=vy;if(y+6<=320){if(!first)first=t;last=t;}if(y>=GROUND)break;}
    return {first,last,land:t};
  }
  const arc=flight();
  function wave(cleared,random=Math.random){
    const speed=speedFor(cleared);
    // All members have one speed. Their entire collision span fits inside
    // the safe-height portion of one jump, with six ticks of timing slack.
    const maxSpan=Math.max(16,speed*(arc.last-arc.first-6)-20);
    const double=cleared>=10&&random()<.38;
    const count=double?2:1,gap=double?10:0;
    const desired=cleared<5?16+random()*7:26+random()*40;
    const width=Math.min(desired,(maxSpan-gap)/count);
    return {speed,obstacles:Array.from({length:count},(_,i)=>({x:390+i*(width+gap),w:width,speed})),
      // The next wave has at least a full jump + recovery before arrival,
      // even at maximum speed. Waves never catch up to each other.
      delay:Math.max(12,arc.land+14-300/speed)+random()*22};
  }
  function hazardCueStrength(obstacles,cameraX=0){
    if(!Array.isArray(obstacles))return 0;
    const offset=Number(cameraX);
    if(!Number.isFinite(offset))return 0;
    let nearest=Infinity;
    for(const obstacle of obstacles){
      if(!obstacle||obstacle.passed===true)continue;
      const x=Number(obstacle.x),width=Number(obstacle.w);
      if(!Number.isFinite(x)||!Number.isFinite(width)||width<=0||x+width<=0)continue;
      nearest=Math.min(nearest,x+offset);
    }
    if(!Number.isFinite(nearest)||nearest<=300||nearest>=430)return 0;
    const entering=(nearest-300)/60;
    const approaching=(430-nearest)/40;
    return Math.max(0,Math.min(1,entering,approaching));
  }
  function create(random=Math.random){
    const s={y:GROUND,vy:0,obstacles:[],distance:0,travel:0,speed:speedFor(0),cleared:0,alive:true,buffer:0,wait:36,ticks:0,jumps:0,lands:0};
    function jump(){if(!s.alive)return false;s.buffer=7;if(s.y>=GROUND){s.vy=JUMP;s.buffer=0;s.jumps++;return true;}return false;}
    function step(){
      if(!s.alive)return;
      s.ticks++;s.distance+=.18;
      if(s.buffer>0){s.buffer--;if(s.y>=GROUND){s.vy=JUMP;s.buffer=0;s.jumps++;}}
      const falling=s.vy!==0||s.y<GROUND;
      s.vy+=s.vy<0?.40:.46;s.y+=s.vy;
      if(s.y>=GROUND){s.y=GROUND;s.vy=0;if(falling)s.lands++;}
      // Passed hazards stay visible until offscreen, but must not postpone
      // the next wave. Keep the original clear-to-spawn timing.
      if(!s.obstacles.some(o=>!o.passed)){
        if(--s.wait<=0){const w=wave(s.cleared,random);s.obstacles.push(...w.obstacles);s.speed=w.speed;s.wait=w.delay;}
      }
      s.travel+=s.speed;
      for(const o of s.obstacles){o.x-=o.speed;}
      // Match visible spike tips, using a forgiving ball collision box.
      if(s.obstacles.some(o=>o.x<90&&o.x+o.w>70&&s.y+6>320)){s.alive=false;return;}
      for(const o of s.obstacles){if(!o.passed&&o.x+o.w<70){o.passed=true;s.cleared++;}}
      s.obstacles=s.obstacles.filter(o=>o.x+o.w>=-8);
    }
    return {state:s,jump,step};
  }
  return {create,wave,speedFor,hazardCueStrength,arc,STEP,GROUND};
});
