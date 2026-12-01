/* Chase camera for the deterministic Neon Drift road simulation. */
window.NeonDriftRenderer={create(canvas){
  const ctx=canvas.getContext('2d'),E=NeonDriftEngine;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let particles=[],smokeTime=0,viewWidth=400,viewHeight=520;
  if(typeof ResizeObserver!=='undefined'){
    new ResizeObserver(([entry])=>{
      ({width:viewWidth,height:viewHeight}=entry.contentRect);
      if(lastFrame)render(lastFrame.state,{idle:lastFrame.idle});
    }).observe(canvas);
  }
  let lastFrame;
  function reset(){particles=[];smokeTime=0;}
  function event(e,s){if(motion.matches)return;if(!['crash','near','pickup','boost'].includes(e.type))return;const count=e.type==='crash'?28:12;for(let i=0;i<count;i++){const a=i/count*Math.PI*2;particles.push({x:s.x,y:E.PLAYER_Y,vx:Math.cos(a)*(45+i%5*20),vy:Math.sin(a)*70,life:.45+i%4*.1,max:.75,size:e.type==='crash'?2:1.4,color:e.type==='crash'?'#ffd18a':e.type==='pickup'?'#ffd477':'#83fff0',smoke:false});}particles=particles.slice(-100);}
  function line(points,color,width){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
  function car(x,y,angle,color,player=false,variant=0){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    const touring=!player&&variant===1,roof=touring?5:0;
    // All silhouettes remain within the same collision footprint.
    ctx.fillStyle='#0008';ctx.beginPath();ctx.ellipse(2,5,20,29,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#050914';for(const sx of [-17,12]){ctx.fillRect(sx,-16,5,11);ctx.fillRect(sx,12,5,11);}
    ctx.beginPath();ctx.moveTo(-9,-25);ctx.quadraticCurveTo(-14,-24,-15,-14);ctx.lineTo(-15,19);ctx.quadraticCurveTo(-14,27,-9,27);ctx.lineTo(9,27);ctx.quadraticCurveTo(14,27,15,19);ctx.lineTo(15,-14);ctx.quadraticCurveTo(14,-24,9,-25);ctx.closePath();
    ctx.fillStyle=color;ctx.fill();
    const metal=ctx.createLinearGradient(-15,0,15,0);metal.addColorStop(0,'#07182e88');metal.addColorStop(.18,'#ffffff66');metal.addColorStop(.44,'#ffffff08');metal.addColorStop(.8,'#00112d55');metal.addColorStop(1,'#fff8');ctx.fillStyle=metal;ctx.fill();
    ctx.strokeStyle='#f0ffff55';ctx.lineWidth=.7;ctx.stroke();
    ctx.fillStyle='#071b2d';ctx.beginPath();ctx.moveTo(-9,-11);ctx.lineTo(9,-11);ctx.lineTo(11,-3);ctx.lineTo(-11,-3);ctx.closePath();ctx.fill();
    ctx.fillRect(-9,10+roof,18,6-roof/2);
    const glass=ctx.createLinearGradient(-8,-11,9,-2);glass.addColorStop(0,'#87d4e4bb');glass.addColorStop(1,'#133752');ctx.fillStyle=glass;ctx.fillRect(-8,-10,16,6);
    ctx.fillStyle='#f5ffff44';ctx.fillRect(-7,-9,2,4);ctx.fillStyle='#091629';ctx.fillRect(-12,-1,2,11+roof);ctx.fillRect(10,-1,2,11+roof);
    if(player){ctx.fillStyle='#102d43bb';ctx.fillRect(-5,-23,3,11);ctx.fillRect(2,-23,3,11);ctx.fillRect(-5,18,3,6);ctx.fillRect(2,18,3,6);ctx.fillStyle=color;ctx.fillRect(-19,-5,5,3);ctx.fillRect(14,-5,5,3);}
    if(touring){ctx.strokeStyle='#101b2d';ctx.lineWidth=1.5;line([[-7,0],[-7,13]],'#101b2d',1.5);line([[7,0],[7,13]],'#101b2d',1.5);}
    else{ctx.fillStyle='#091629';ctx.fillRect(-13,19,26,3);ctx.fillStyle='#d9f5ff44';ctx.fillRect(-12,19,24,1);}
    ctx.fillStyle='#e3ffff';ctx.fillRect(-11,-23,7,2);ctx.fillRect(4,-23,7,2);ctx.fillStyle='#ff4f70';ctx.fillRect(-11,23,7,2);ctx.fillRect(4,23,7,2);
    ctx.fillStyle='#10162b';
    ctx.fillRect(-13,24,26,7);
    ctx.fillStyle='#ff365f';
    ctx.fillRect(-12,25,7,3);
    ctx.fillRect(5,25,7,3);
    ctx.fillStyle='#f8e1b2';
    ctx.fillRect(-3,26,6,2);
    ctx.fillStyle='#69788e';
    ctx.fillRect(-12,30,24,1);
    if(player){const beam=ctx.createLinearGradient(0,-25,0,-106);beam.addColorStop(0,'#bdfff230');beam.addColorStop(1,'#bdfff200');ctx.fillStyle=beam;for(const side of [-8,8]){ctx.beginPath();ctx.moveTo(side-3,-25);ctx.lineTo(side-17,-106);ctx.lineTo(side+17,-106);ctx.lineTo(side+3,-25);ctx.fill();}}
    ctx.restore();
  }
  const colors=[['#5affec','#f94caf'],['#ffe39b','#ff7769'],['#ba9cff','#f078e9'],['#80e8ff','#638cff'],['#ff9d7b','#ff4a87'],['#caff7a','#64deff']];
  const trafficColors=['#ff648a','#fac66c','#9e9bff'];
  const far=660, near=-185;
  const sceneWidth=(width,height)=>width>height?Math.min(900,520*width/height):400;
  function steeringWidth(width,height){
    return width*400/sceneWidth(width,height);
  }

  function polygon(points,fill){
    ctx.beginPath();
    for(const [i,p] of points.entries()){
      if(i===0)ctx.moveTo(p.x,p.y);
      else ctx.lineTo(p.x,p.y);
    }
    ctx.closePath();
    ctx.fillStyle=fill;
    ctx.fill();
  }

  function skyline(width,horizon,palette){
    const sky=ctx.createLinearGradient(0,0,0,520);
    sky.addColorStop(0,'#060919');
    sky.addColorStop(.32,'#36304b');
    sky.addColorStop(.57,'#192138');
    sky.addColorStop(1,'#080d1b');
    ctx.fillStyle=sky;
    ctx.fillRect(0,0,width,520);
    const glow=ctx.createRadialGradient(width*.53,horizon-12,4,width*.53,horizon-12,160);
    glow.addColorStop(0,palette[1]+'38');
    glow.addColorStop(1,palette[1]+'00');
    ctx.fillStyle=glow;
    ctx.fillRect(0,0,width,horizon+70);
    for(let x=0,i=0;x<width;x+=21,i++){
      const height=14+(i*23%47);
      const top=horizon-height+9;
      ctx.fillStyle=i%2?'#12172e':'#191c35';
      ctx.fillRect(x,top,17+(i%3)*2,height);
      for(let y=top+7;y<horizon-4;y+=8){
        ctx.fillStyle=(i+y)%3?'#78597d88':'#cee3ff88';
        ctx.fillRect(x+5,y,2,2);
      }
    }
  }

  function cityBlock(project,x,z,side,index,palette){
    const outer=x+side*(55+Math.abs(index*13%27));
    const back=z+66;
    const height=46+Math.abs(index*31%103);
    const frontTop=project(x,z,height);
    const outerTop=project(outer,z,height);
    const backTop=project(x,back,height);
    polygon([project(x,z),project(outer,z),outerTop,frontTop],'#141e35');
    polygon([project(x,z),project(x,back),backTop,frontTop],'#202d49');
    polygon([frontTop,outerTop,project(outer,back,height),backTop],'#293550');
    line([[frontTop.x,frontTop.y],[backTop.x,backTop.y]],palette[side<0?1:0]+'88',1);
    for(let row=10;row<height-8;row+=15){
      const left=project(x,z+10,row),right=project(x,back-11,row);
      line([[left.x,left.y],[right.x,right.y]],row%2?'#657d9b88':'#f8cd9d88',Math.max(1,left.scale*2));
    }
    const lamp=project(x-side*11,z+17,31);
    const base=project(x-side*11,z+17);
    line([[base.x,base.y],[lamp.x,lamp.y]],'#788dad',Math.max(1,lamp.scale*2));
    ctx.fillStyle=palette[side<0?1:0]+'40';
    ctx.fillRect(lamp.x-10*lamp.scale,lamp.y-3*lamp.scale,20*lamp.scale,6*lamp.scale);
    ctx.fillStyle='#defcff';
    ctx.fillRect(lamp.x-4*lamp.scale,lamp.y-1,8*lamp.scale,2);
  }

  function render(s,{idle=false,dt=0}={}){
    lastFrame={state:s,idle};
    const reduced=motion.matches;
    dt=Math.min(.05,Math.max(0,dt));
    if(reduced)particles=[];
    const ratio=Math.min(2,devicePixelRatio||1);
    const cssWidth=viewWidth||400,cssHeight=viewHeight||520;
    const width=Math.round(cssWidth*ratio),height=Math.round(cssHeight*ratio);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    const wide=cssWidth>cssHeight;
    const logicalWidth=sceneWidth(cssWidth,cssHeight);
    ctx.setTransform(width/logicalWidth,0,0,height/520,0,0);

    const d=E.difficulty(s.time),dist=idle?700:s.distance;
    const palette=colors[Math.min(5,s.stage-1)];
    const paintSector=Math.max(s.stage,s.paintSector||1);
    const paint=paintSector>=5?'#ffdc8a':paintSector>=3?'#bf9cff':'#5affec';
    const horizon=wide?93:110,playerY=wide?265:358;
    const center=logicalWidth/2;
    const cameraX=E.road(dist)*.76+(idle?E.road(dist):s.x)*.24;
    const project=(x,z,elevation=0)=>{
      const depth=z-dist;
      const scale=420/(420+depth);
      const travel=depth/(420+depth);
      const focal=(playerY-horizon)*1.62;
      return {x:center+(x-cameraX)*scale,y:playerY-focal*travel-elevation*scale,scale};
    };
    skyline(logicalWidth,horizon,palette);
    const left=[],right=[];
    for(let depth=far;depth>=near;depth-=5){
      const z=dist+depth,roadX=E.road(z);
      left.push(project(roadX-d.halfWidth,z));
      right.push(project(roadX+d.halfWidth,z));
    }
    const road=ctx.createLinearGradient(0,horizon,0,520);
    road.addColorStop(0,'#304265');
    road.addColorStop(.42,'#202b43');
    road.addColorStop(1,'#11192b');
    const farLeft=left[0],farRight=right[0],nearLeft=left.at(-1),nearRight=right.at(-1);
    polygon([{x:0,y:farLeft.y},...left,{x:0,y:nearLeft.y}],'#101a30');
    polygon([{x:logicalWidth,y:farRight.y},...right,{x:logicalWidth,y:nearRight.y}],'#101a30');
    polygon([...left,...right.slice().reverse()],road);
    for(const [edge,color] of [[left,palette[1]],[right,palette[0]]]){
      const reflected=edge.map(p=>({x:p.x+(edge===left?1:-1)*16*p.scale,y:p.y}));
      polygon([...edge,...reflected.reverse()],color+'10');
      const points=edge.map(p=>[p.x,p.y]);
      line(points,color+'33',8);
      line(points,color,2);
    }
    for(let z=Math.floor((dist+far)/64)*64;z>dist+near+35;z-=64){
      for(const lane of [-36,36]){
        const ahead=project(E.road(z)+lane,z),behind=project(E.road(z-34)+lane,z-34);
        line([[ahead.x,ahead.y],[behind.x,behind.y]],'#a5bad178',ahead.scale*2);
      }
      for(const side of [-1,1]){
        const x=E.road(z)+side*(d.halfWidth-6);
        const tip=project(x,z),tail=project(E.road(z-20)+side*(d.halfWidth-6),z-20);
        line([[tip.x,tip.y],[tail.x,tail.y]],palette[side<0?1:0]+'aa',tip.scale*3);
      }
    }
    if(!idle){
      for(const skid of s.skids){
        if(skid.z<dist+near+12)continue;
        for(const tire of [-11,11]){
          const ahead=project(skid.x+tire,skid.z);
          const behind=project(skid.x+tire-Math.sin(skid.a)*8,skid.z-11);
          line([[ahead.x,ahead.y],[behind.x,behind.y]],'#070d1ba8',ahead.scale*2);
        }
      }
    }

    function drawCar(x,z,angle,color,player=false,variant=0){
      const p=project(x,z);
      const lift=player?10:4;
      ctx.save();
      ctx.translate(p.x,p.y);
      ctx.scale(p.scale,p.scale*.82);
      if(player&&s.hurt>0&&!idle)ctx.globalAlpha=reduced?.75:(Math.floor(s.time*12)%2?.5:1);
      car(0,-lift,angle,color,player,variant);
      ctx.restore();
    }
    function drawPickup(pickup){
      const p=project(E.road(pickup.z)+pickup.lane*72,pickup.z,3);
      const r=p.scale*11;
      ctx.fillStyle='#ffd47744';
      ctx.fillRect(p.x-r*1.25,p.y-r*1.25,r*2.5,r*2.5);
      polygon([{x:p.x,y:p.y-r},{x:p.x+r*.75,y:p.y},{x:p.x,y:p.y+r},{x:p.x-r*.75,y:p.y}],'#ffd477');
      line([[p.x,p.y-r*.55],[p.x,p.y+r*.55]],'#946314',Math.max(1,p.scale*2));
    }

    // Paint distant objects first, so nearby traffic passes in front naturally.
    const objects=[];
    for(let z=Math.floor((dist+far-75)/104)*104;z>=dist+near;z-=104){
      for(const side of [-1,1]){
        const x=E.road(z)+side*(d.halfWidth+23);
        objects.push({z,draw:()=>cityBlock(project,x,z,side,Math.floor(z/104)+side,palette)});
      }
    }
    const traffic=idle?[{z:dist+250,lane:-1,color:0},{z:dist+460,lane:1,color:1}]:s.traffic;
    for(const c of traffic){
      if(c.z<dist+near||c.z>dist+far)continue;
      const angle=Math.atan2(E.road(c.z+10)-E.road(c.z),10);
      objects.push({z:c.z,draw:()=>drawCar(E.road(c.z)+c.lane*72,c.z,angle,trafficColors[c.color],false,c.color)});
    }
    if(!idle){
      for(const p of s.pickups){
        if(p.z>=dist+near&&p.z<=dist+far)objects.push({z:p.z,draw:()=>drawPickup(p)});
      }
    }
    const playerX=idle?E.road(dist):s.x;
    const lean=idle?-.12:Math.atan2(s.vx,d.speed)*.75;
    const player=project(playerX,dist);
    objects.push({z:dist,draw:()=>drawCar(playerX,dist,lean,s.boost>0?'#ffe59b':paint,true)});
    objects.sort((a,b)=>b.z-a.z);
    for(const object of objects)object.draw();

    if(!idle){
      if(!reduced&&Math.abs(s.vx)>48&&s.hurt===0){
        smokeTime+=dt;
        if(smokeTime>=.045){
          smokeTime-=.045;
          for(const side of [-1,1])particles.push({x:s.x+side*11,y:E.PLAYER_Y+20,vx:-s.vx*.22+side*7,vy:50,life:.7,max:.7,size:3,color:'#b3d1db',smoke:true});
        }
      }else smokeTime=0;
      particles=particles.filter(p=>p.life>0).slice(-100);
      for(const particle of particles){
        particle.life-=dt;
        particle.x+=particle.vx*dt;
        particle.y+=particle.vy*dt;
        const p=project(particle.x,dist+E.PLAYER_Y-particle.y);
        ctx.globalAlpha=Math.max(0,particle.life/particle.max)*(particle.smoke?.32:1);
        ctx.fillStyle=particle.color;
        ctx.beginPath();
        ctx.arc(p.x,p.y,particle.smoke?particle.size+(1-particle.life/particle.max)*9:particle.size,0,Math.PI*2);
        ctx.fill();
      }
      ctx.globalAlpha=1;
      if(s.boost>0&&!reduced){
        for(let i=0;i<8;i++){
          const z=dist+((i*97+dist)%620)-90,side=i%2?1:-1;
          const head=project(E.road(z)+side*(d.halfWidth+4),z);
          const tail=project(E.road(z-20)+side*(d.halfWidth+4),z-20);
          line([[head.x,head.y],[tail.x,tail.y]],'#b0fff488',head.scale*2);
        }
      }
      if(s.comboTime>0){
        ctx.strokeStyle='#83fff099';
        ctx.lineWidth=2;
        ctx.beginPath();
        ctx.ellipse(player.x,player.y+6,28,15,0,-Math.PI/2,-Math.PI/2+Math.PI*2*s.comboTime/5);
        ctx.stroke();
      }
      if(s.hull===1||s.hurt>1.2){
        ctx.strokeStyle=s.hurt>1.2?'#ff557788':'#ff837b44';
        ctx.lineWidth=s.hurt>1.2?8:3;
        ctx.strokeRect(1,1,logicalWidth-2,518);
      }
    }
  }
  return {render,event,reset,steeringWidth};
}};
