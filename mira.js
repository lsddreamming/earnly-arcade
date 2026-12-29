'use strict';
(()=>{
  const $=id=>document.getElementById(id);
  const allowed=()=>window.MiraState?.read().complete&&window.RealmsDialogue;
  if(!allowed()){location.replace('mira.html');return;}
  $('closeHelp').onclick=()=>$('humanHelp').close();
  const stage=$('stage'), face=$('portrait');
  let canvas=document.querySelector('canvas');
  const status=msg=>{$('status').textContent=msg;};
  const pressed=(id,on)=>$(id).setAttribute('aria-pressed',String(on));
  const bound=(x,a,b)=>Math.max(a,Math.min(x,b));
  let render, x=.5, y=.715, tx=x, ty=y, sitting=false, bend=0, turn=0;
  let stream, cameraEpoch=0, starting=false, auto=false, next=0, paused=false;
  let recognition, opted=false, speaking=false;
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;

  const prefsKey='earnly.mira.preferences.v1';
  try{
    const prefs=JSON.parse(localStorage.getItem(prefsKey)||'{}');
    if(['Calm','Playful','Curious'].includes(prefs.tone))$('tone').value=prefs.tone;
    if(Number.isInteger(prefs.size)&&prefs.size>=55&&prefs.size<=125)$('size').value=prefs.size;
    if(typeof prefs.sound==='boolean')$('sound').checked=prefs.sound;
  }catch{} // Storage can be unavailable in private browsing.
  function savePreferences(){
    try{
      localStorage.setItem(prefsKey,JSON.stringify({
        tone:$('tone').value,size:Number($('size').value),sound:$('sound').checked
      }));
    }catch{}
  }
  for(const id of ['tone','size','sound'])$(id).addEventListener('change',savePreferences);
  function init(){
    try {
      render=createMira(canvas,face);
      face.hidden=true;
      canvas.hidden=false;
      stage.dataset.view='3d';
    } catch {
      // Reduced graphics mode uses renders of the same articulated rig.
      const sheet=new Image();
      const fallback=document.createElement('canvas');
      fallback.width=328; fallback.height=508;
      const ctx=fallback.getContext('2d');
      canvas.replaceWith(fallback);canvas=fallback;
      sheet.onload=()=>{face.hidden=true;stage.dataset.view='frames';};
      sheet.onerror=()=>status('Mira could not load. Reload to try again.');
      sheet.src='mira-motion.webp';
      render=(time,seat,walk,yaw,speaking,stride)=>{
        if(!sheet.naturalWidth)return;
        const frame=walk>.12?8+Math.floor(stride*8/Math.PI)%16:Math.round(seat*7);
        const flip=yaw<0;
        ctx.setTransform(flip?-1:1,0,0,-1,flip?328:0,508);
        ctx.clearRect(0,0,328,508);
        ctx.drawImage(sheet,frame%6*328,Math.floor(frame/6)*508,328,508,0,0,328,508);
      };
    }
  }
  if(face.complete)init(); else {face.onload=init; face.onerror=init;}
  canvas.onwebglcontextlost=e=>{e.preventDefault();render=null;face.hidden=false;status('3D paused. Reload to resume.');};
  canvas.onwebglcontextrestored=init;
  // Short-range visual lock for the Safari preview. No world map or depth.
  // Track the original patch, never a rolling copy that can accumulate drift.
  function createMiraPin(frame,w,h,x,y){
    const radius=10, stride=2, side=11, samples=side*side;
    const inside=(i,j,r)=>i>=r&&j>=r&&i<w-r&&j<h-r;
    const sx=Math.round(x),sy=Math.round(y);
    if(!inside(sx,sy,radius))return null;
    const ref=new Float32Array(samples);
    let mean=0,n=0,energy=0;
    for(let j=-radius;j<=radius;j+=stride)for(let i=-radius;i<=radius;i+=stride){
      const v=frame[(sy+j)*w+sx+i];ref[n++]=v;mean+=v;
    }
    for(let i=0;i<n;i++){ref[i]-=mean/n;energy+=ref[i]*ref[i];}
    if(energy<n*36)return null;
    // Nearer and farther copies of the patch, so stepping toward her or back
    // does not lose the spot. Each set is turned to match a sideways phone tilt.
    const turned=new Map(),step=.07;
    function gridsAt(turn){
      let set=turned.get(turn);
      if(set)return set;
      const c=Math.cos(turn*step),s=Math.sin(turn*step);
      set=[1,.9,1.1,.8,1.2,.7,1.35,1.5].map(scale=>{
        const offsets=[];let r=0;
        for(let j=-radius;j<=radius;j+=stride)for(let i=-radius;i<=radius;i+=stride){
          const u=Math.round((i*c-j*s)*scale),v=Math.round((i*s+j*c)*scale);
          r=Math.max(r,Math.abs(u),Math.abs(v));
          offsets.push(v*w+u);
        }
        return {scale,offsets,r};
      });
      turned.set(turn,set);
      return set;
    }
    let px=sx,py=sy,zoom=1,turn=0,lost=false,misses=0;
    return function track(data,allowWide=true,roll=0){
      if(lost&&!allowWide)return null;
      let best=-1,bx=0,by=0,bz=1;
      const candidates=[];
      function score(i,j,grid){
        if(!inside(i,j,grid.r))return;
        let sum=0,sq=0,dot=0;
        const center=j*w+i;
        for(let k=0;k<n;k++){
          const v=data[center+grid.offsets[k]];
          sum+=v;sq+=v*v;dot+=v*ref[k];
        }
        const variance=sq-sum*sum/n;
        if(variance<16*n)return;
        const corr=dot/Math.sqrt(energy*variance);
        if(corr>.68)candidates.push([i,j,corr]);
        if(corr>best){best=corr;bx=i;by=j;bz=grid.scale;}
        return corr;
      }
      // Reacquire only a strong, unique match when the original point reappears.
      const range=lost?Math.max(w,h):17;
      // Some hysteresis, so a tilt between two steps does not flicker.
      if(Math.abs(roll/step-turn)>.75)turn=Math.round(roll/step);
      // A lost spot may come back at the size and tilt last seen or as she was
      // pinned, so take turns.
      const pinned=lost&&misses++%2;
      const grids=gridsAt(pinned?0:turn);
      const current=pinned?grids[0]:grids.find(g=>g.scale===zoom);
      for(let j=Math.max(8,py-range);j<=Math.min(h-9,py+range);j++)
        for(let i=Math.max(8,px-range);i<=Math.min(w-9,px+range);i++)
          score(i,j,current);
      const cx=bx,cy=by;
      let held=-1,hx=0,hy=0;
      if(best>0)for(const grid of grids)
        for(let j=cy-2;j<=cy+2;j++)for(let i=cx-2;i<=cx+2;i++){
          const corr=score(i,j,grid);
          if(grid.scale===zoom&&corr>held){held=corr;hx=i;hy=j;}
        }
      if(best<(lost?.89:.78)||candidates.some(([i,j,v])=>v>best-.065&&Math.hypot(i-bx,j-by)>4)){
        lost=true;return null;
      }
      // Keep the current size unless another is clearly better, so noise
      // cannot make her grow and shrink while the view is still.
      if(held>best-.01){best=held;bx=hx;by=hy;bz=zoom;}
      lost=false;misses=0;px=bx;py=by;zoom=bz;
      // Fit the peak between pixels: one sensor pixel is several on screen.
      const grid=grids.find(g=>g.scale===zoom);
      const between=(a,b)=>{
        const curve=a-2*best+b;
        return curve<0?bound((a-b)/(2*curve),-.5,.5):0;
      };
      const fx=between(score(bx-1,by,grid),score(bx+1,by,grid))||0;
      const fy=between(score(bx,by-1,grid),score(bx,by+1,grid))||0;
      return {x:bx+fx+x-sx,y:by+fy+y-sy,scale:zoom};
    };
  }
  // Prefer two-dimensional detail over smooth boards or a single long edge.
  // Smaller eigenvalue of the local gradient matrix, in sensor coordinates.
  function detail(data,w,x,y){
    let xx=0,yy=0,xy=0;
    for(let j=-8;j<=8;j+=2)for(let i=-8;i<=8;i+=2){
      const c=(y+j)*w+x+i;
      const u=data[c+1]-data[c-1],v=data[c+w]-data[c-w];
      xx+=u*u;yy+=v*v;xy+=u*v;
    }
    return (xx+yy-Math.hypot(xx-yy,2*xy))/162;
  }

  // Keep fixed references around the tap. A rug edge or floorboard can
  // remain in view even if the selected point itself is briefly covered.
  function createFloorLock(frame,w,h,x,y){
    const points=[];
    function add(i,j){
      const track=createMiraPin(frame,w,h,i,j);
      if(track&&track(frame))points.push({i,j,track});
    }
    add(x,y);
    for(const a of [-1,1])for(const b of [-1,1]){
      let best=25,bx,by;
      for(let dx=12;dx<=32;dx+=5)for(let dy=10;dy<=25;dy+=5){
        const i=Math.round(x)+a*dx,j=Math.round(y)+b*dy;
        if(i<12||i>=w-12||j<12||j>=h-12)continue;
        const score=detail(frame,w,i,j);
        if(score>best){best=score;bx=i;by=j;}
      }
      if(bx!==undefined)add(bx,by);
    }
    if(points.length<2)return null;
    let tick=0,missing=false,roll=0;
    return data=>{
      const matches=[];
      // While locked, stagger full-frame recovery of missing neighbors.
      // When the entire spot goes missing, follow() slows down the scan.
      const retry=tick++%points.length;
      for(const p of points){
        const m=p.track(data,missing||points[retry]===p,roll);
        if(m)matches.push({...p,m});
      }
      // Vote for a common translation, rotation and scale. Ignore a moving
      // object or accidental match instead of dragging Mira along with it.
      let group=[],error=Infinity;
      for(const p of matches)for(const q of matches){
        if(p===q)continue;
        const u=q.i-p.i,v=q.j-p.j,d=u*u+v*v;
        const dx=q.m.x-p.m.x,dy=q.m.y-p.m.y;
        const a=(u*dx+v*dy)/d,b=(u*dy-v*dx)/d;
        const size=Math.hypot(a,b);
        // Allow up to about 30 degrees of sideways tilt.
        if(size<.6||size>1.62||Math.abs(b)>a*.6)continue;
        let cost=0;
        const votes=matches.filter(r=>{
          const s=r.i-p.i,t=r.j-p.j;
          const delta=Math.hypot(p.m.x+a*s-b*t-r.m.x,p.m.y+b*s+a*t-r.m.y);
          if(delta>1.8||Math.abs(r.m.scale-size)>.17)return false;
          cost+=delta+Math.abs(r.m.scale-size);
          return true;
        });
        if(votes.length>group.length||(votes.length===group.length&&cost<error)){
          group=votes;error=cost;
        }
      }
      missing=group.length<2;
      if(missing)return null;
      // Least squares fit of the agreeing points to the original view.
      const avg=f=>group.reduce((sum,p)=>sum+f(p),0)/group.length;
      const i=avg(p=>p.i),j=avg(p=>p.j),cx=avg(p=>p.m.x),cy=avg(p=>p.m.y);
      const d=avg(p=>(p.i-i)**2+(p.j-j)**2);
      const a=avg(p=>(p.i-i)*(p.m.x-cx)+(p.j-j)*(p.m.y-cy))/d;
      const b=avg(p=>(p.i-i)*(p.m.y-cy)-(p.j-j)*(p.m.x-cx))/d;
      roll=Math.atan2(b,a);
      return {x:cx+a*(x-i)-b*(y-j),y:cy+b*(x-i)+a*(y-j),scale:Math.hypot(a,b),roll};
    };
  }
  let pin=null,armed=false,locked=false,depth=1,lean=0,scanAt=0,lostAt=0;
  const sensor=document.createElement('canvas');
  const pixels=sensor.getContext('2d',{willReadFrequently:true});
  function pinState(label){
    $('pin').textContent=label;pressed('pin',armed||locked);
  }
  function clearPin(){
    if($('pinNotice').open)$('pinNotice').close();
    pin=null;armed=locked=false;depth=1;lean=0;lostAt=0;scanAt=0;
    delete stage.dataset.scanning;
    guide.replaceChildren();
    stage.removeAttribute('data-lost');
    sensor.width=0;pinState(stream?'Scan':'Pin');
  }
  function readPatch(){
    const feed=$('feed'),w=sensor.width,h=sensor.height;
    const fit=Math.max(w/feed.videoWidth,h/feed.videoHeight);
    const vw=fit*feed.videoWidth,vh=fit*feed.videoHeight;
    pixels.drawImage(feed,(w-vw)/2,(h-vh)/2,vw,vh);
    const rgba=pixels.getImageData(0,0,w,h).data;
    const gray=new Uint8Array(w*h);
    for(let k=0;k<gray.length;k++)gray[k]=(rgba[4*k]+2*rgba[4*k+1]+rgba[4*k+2])>>2;
    return gray;
  }
  const guide=$('floorGuide');
  function readView(){
    const ratio=stage.clientWidth/stage.clientHeight;
    const h=Math.round(220/Math.max(1,ratio)),w=Math.round(h*ratio);
    if(sensor.width!==w||sensor.height!==h){sensor.width=w;sensor.height=h;}
    return {data:readPatch(),w,h,ratio};
  }
  // Only sample once the user opts in. These dots indicate texture,
  // not a physical classification of the surface or a safe walking area.
  function guideFloor(ms){
    if(!armed||!stream||ms<scanAt)return;
    scanAt=ms+240;
    guide.replaceChildren();
    try{
      const {data,w,h}=readView();
      for(let y=Math.round(h*.42);y<Math.min(h-12,h*.78);y+=12){
        for(let x=15;x<w-12;x+=12){
          if(detail(data,w,x,y)<32)continue;
          const dot=document.createElement('i');
          dot.style.left=x/w*100+'%';dot.style.top=y/h*100+'%';
          guide.append(dot);
        }
      }
    }catch{} // Camera may still be warming up.
    const hint=sitting?'Tap a cushion near the dots':'Tap the floor near the dots';
    const message=guide.childElementCount?hint:'Aim at a well-lit pattern · Move slowly';
    if($('status').textContent!==message)status(message);
  }
  function arm(){
    clearPin();roam(false);tx=x;ty=y;
    if(!stream){locked=true;pinState('Unpin');status('Held here · Unpin to move');return;}
    armed=true;stage.dataset.scanning='yes';pinState('Cancel');
    status(sitting?'Tap a cushion seam to pin her seat':'Tap a floor detail to pin her feet');
  }
  $('pin').onclick=()=>{
    if(locked||armed){clearPin();status('Free to move');return;}
    if(starting)return;
    if(stream)$('pinNotice').showModal();else arm();
  };
  $('enablePin').onclick=()=>{$('pinNotice').close();if(stream)arm();};
  $('cancelPin').onclick=()=>$('pinNotice').close();
  function placePin(nx,ny){
    let track,ratio;
    try{
      const view=readView(),{data,w,h}=view;
      ratio=view.ratio;
      track=createFloorLock(data,w,h,nx*w,ny*h);
      if(track&&!track(data))track=null;
    }catch{track=null;}
    if(!track){
      status('Need more detail · Try a patterned area near the dots');
      scanAt=performance.now()+1500;return;
    }
    delete stage.dataset.scanning;
    guide.replaceChildren();
    // She keeps the facing she had when pinned. Panning moves her across the
    // screen, and turning her with it would swing her feet off the spot.
    pin={track,ratio,seat:sitting,x:nx,y:ny,face:nx};
    x=tx=nx;y=ty=ny+(sitting?.245*scale(1):0);
    paused=false;armed=false;locked=true;scanAt=0;
    pinState('Unpin');status('Pinned · Unpin to move');
  }
  function follow(ms){
    if(armed)return guideFloor(ms);
    if(!pin||!stream||ms<scanAt)return;
    scanAt=ms+(stage.dataset.lost?190:50);
    const ratio=stage.clientWidth/stage.clientHeight;
    if(Math.abs(ratio/pin.ratio-1)>.14){
      lostAt=ms;stage.dataset.lost='yes';
      status('Return to the original orientation or unpin');return;
    }
    let p;
    try {p=pin.track(readPatch());}catch{p=null;}
    if(!p){
      if(!lostAt)lostAt=ms;
      // One blurred frame should not blink her out. Hold her where she was
      // and keep looking, and hide her only if the spot stays missing.
      if(!stage.dataset.lost&&ms-lostAt>=250){
        stage.dataset.lost='yes';status('Spot out of view · Point back to find her');
      }
      return;
    }
    lostAt=0;
    if(stage.dataset.lost){stage.removeAttribute('data-lost');status('Pinned · Unpin to move');}
    // Safari's toolbar resizes the stage, which crops the video differently
    // from the sensor sized at the tap. Map through the video to the screen.
    const feed=$('feed'),vw=feed.videoWidth,vh=feed.videoHeight;
    const shown=Math.max(stage.clientWidth/vw,stage.clientHeight/vh)/
      Math.max(sensor.width/vw,sensor.height/vh);
    pin.zoom=shown*sensor.height/stage.clientHeight;
    pin.x=.5+(p.x/sensor.width-.5)*shown*sensor.width/stage.clientWidth;
    pin.y=.5+(p.y/sensor.height-.5)*pin.zoom;
    depth+=(p.scale-depth)*.35;
    lean+=(p.roll-lean)*.35;
  }
  function releaseForMove(){
    clearPin();roam(false);paused=false;
  }
  function stay(){
    if(locked||armed)return;
    roam(false);tx=x;ty=y;
    if(stream){$('pinNotice').showModal();return;}
    arm();
  }
  function roam(on){
    auto=on; next=0; pressed('roam',on);
    if(on)status('Roaming on screen · Stop to pause');
  }
  function pose(seat){
    sitting=seat;
    $('sit').textContent=seat?'Stand':'Sit';
  }
  function move(toX,toY,seat=false){
    if(!render)return;
    paused=false;
    pose(seat);
    tx=bound(toX,.14,.86);
    ty=bound(toY,.36,.89);
    if(stream)status(seat?'Tap to scan a seat':'Tap to scan the floor');
    else status(seat?'Tap Stand to get up':'Tap the floor to walk');
  }
  function sit(){
    roam(false);
    if(locked||armed){paused=false;pose(!sitting);return;}
    if(sitting)move(x,y);
    else move(stream?x:.5,stream?y:.686,true);
  }
  function walk(){
    if(locked||armed)return status('Unpin before walking');
    releaseForMove();
    move(x>=.5?.22:.78,.71);
  }
  $('sit').onclick=sit;
  $('walk').onclick=walk;
  $('roam').onclick=()=>{if(locked||armed)return status('Unpin before roaming');clearPin();paused=false;roam(!auto);if(!auto){tx=x;ty=y;status('Roam off');}};
  function scale(posture=bend){
    const size=+($('size').value)/100*(.68+.105*posture);
    // Fit the screen first. A pinned spot then sizes her as the camera sees it,
    // so she keeps growing as you step closer, even past the screen's edges.
    return Math.min(size,stage.clientWidth*1.72/stage.clientHeight)*nearness();
  }
  function nearness(){return depth*(pin?.zoom??1);}
  // How far her seat is from her feet, along the floor's own upright.
  function seatDrop(){
    const d=.245*scale(1);
    return {x:-Math.sin(lean)*d*stage.clientHeight/stage.clientWidth,y:Math.cos(lean)*d};
  }
  // Her face and shoulders, measured in rig units up from her feet (see
  // mira-model). Sitting lowers them. A tap there is for her, not the floor.
  function onHer(px,py){
    const unit=scale()*stage.clientHeight/1900;
    const dx=px-x*stage.clientWidth,dy=py-y*stage.clientHeight;
    const across=(Math.cos(lean)*dx+Math.sin(lean)*dy)/unit;
    const up=(Math.sin(lean)*dx-Math.cos(lean)*dy)/unit+333*bend;
    return Math.abs(across)<240&&up>900&&up<1750;
  }
  stage.onclick=e=>{
    if(!render||starting||stage.dataset.lost)return;
    const rect=stage.getBoundingClientRect();
    const px=e.clientX-rect.left, py=e.clientY-rect.top;
    const nx=px/rect.width, ny=py/rect.height;
    if(armed&&stream)return placePin(nx,ny);
    if(onHer(px,py))return greet();
    roam(false);
    if(locked)return status('Pinned · Unpin to move');
    if(stream)return $('pinNotice').showModal();
    if(ny>.46&&ny<.55) move(bound(nx,.28,.72),.49+.245*scale(1),true);
    else move(nx,bound(ny,.64,.76));
  };
  // Leg cycle in radians. It advances with ground covered, not with the clock,
  // so a planted foot stays close to where it landed.
  let last=0, stride=Math.PI/2;
  function frame(ms){
    requestAnimationFrame(frame);
    if(!render||document.hidden||ms-last<30)return;
    const dt=Math.min(.065,(ms-last)/1000), t=ms/1000;
    last=ms;
    if(auto && ms>next){
      move(sitting||x>.5?.22:.78,.71);
      if(Math.random()<.33)move(.5,.686,true);
      next=ms+5600;
    }
    follow(ms);
    if(pin){
      const drop=pin.seat?seatDrop():{x:0,y:0};
      x=tx=pin.x+drop.x;
      y=ty=pin.y+drop.y;
    }
    const d=Math.hypot(tx-x,ty-y), moving=d>.001;
    const target=paused?bend:(sitting&&!moving?1:0);
    bend+=bound(target-bend,-dt*1.55,dt*1.55);
    const walking=moving&&bend<.01;
    const amount=walking?Math.min(1,d*12):0;
    const yaw=amount*Math.sign(tx-x)*1.16+((pin?pin.face:x)-.5)*-.68+.29*bend;
    if(!paused)turn+=bound(yaw-turn,-dt*3.5,dt*3.5);
    const h=scale();
    if(walking){
      const f=Math.min(1,dt*.4/d), dx=(tx-x)*f, dy=(ty-y)*f;
      x+=dx;y+=dy;
      // The canvas is 1900 rig units tall. One cycle is two steps, each the
      // reach of an 828-unit leg swung .28 radians either side (see mira-model).
      const unit=h*stage.clientHeight/1900;
      const cycle=3312*Math.sin(.28*Math.max(.5,amount));
      const travel=Math.hypot(dx*stage.clientWidth,dy*stage.clientHeight)/unit;
      // Wide screens move farther per second; cap the cadence at a brisk walk.
      stride+=Math.min(travel*2*Math.PI/cycle,dt*7.3);
    } else stride=Math.PI/2;
    canvas.style.height=h*100+'%';
    canvas.style.left=$('shadow').style.left=x*100+'%';
    canvas.style.top=$('shadow').style.top=y*100+'%';
    // Lean with the camera picture so she stays upright on a tilted view.
    stage.style.setProperty('--lean',lean.toFixed(3)+'rad');
    // Her shadow covers the same patch of floor at any distance.
    stage.style.setProperty('--near',nearness().toFixed(3));
    render(paused?0:t,bend,amount,turn,voice(),stride);
  }
  requestAnimationFrame(frame);

  // Short, opt-in object survey. Only labels survive until camera off.
  const room=$('room'),summary=$('roomSummary');
  let detector,timer,deadline,labels=[];
  const objects=new Set(['chair','couch','bed','dining table','tv','potted plant','vase',
    'clock','book','laptop','keyboard','mouse','remote','cell phone','bottle','cup',
    'bowl','refrigerator','microwave','oven','sink','toaster','backpack','suitcase',
    'teddy bear','cat','dog','bicycle','sports ball','umbrella','toilet']);
  function endSurvey(message){
    clearTimeout(timer);clearTimeout(deadline);
    detector?.terminate();detector=null;
    room.querySelector('span').textContent='Scan room';pressed('room',false);
    summary.textContent=message;
    summary.hidden=!message;
  }
  function describeRoom(){
    summary.hidden=false;
    summary.textContent=labels.length?'I spotted '+labels.join(' · '):'No clear objects yet. Try another angle.';
  }
  room.onclick=()=>{
    if(detector)return endSurvey('Scan cancelled');
    if(stream)$('roomNotice').showModal();
  };
  $('cancelRoom').onclick=()=>$('roomNotice').close();
  $('scanRoom').onclick=()=>{
    $('roomNotice').close();
    if(!stream||detector)return;
    labels=[];
    let frames=0;
    const seen=new Map();
    const fail=()=>endSurvey('Room scan unavailable · Check your connection or try again');
    try{
      const worker=detector=new Worker('mira-objects.js?v=1');
      room.querySelector('span').textContent='Cancel scan';pressed('room',true);
      summary.hidden=false;summary.textContent='Loading object detector…';
      deadline=setTimeout(fail,45000);
      worker.onerror=()=>{if(worker===detector)fail();};
      worker.onmessage=({data})=>{
        if(worker!==detector||!stream)return;
        if(data==='failed')return fail();
        if(data!=='ready'){
          const unique=new Set();
          for(const {name,score} of data){
            if(!objects.has(name)||!(score>=.55)||unique.has(name))continue;
            unique.add(name);
            seen.set(name,(seen.get(name)||0)+1);
          }
          if(++frames===5){
            labels=[...seen].filter(([,count])=>count>=2).map(([name])=>name).slice(0,6);
            endSurvey('');describeRoom();return;
          }
        }
        summary.textContent='Center items slowly · '+(frames+1)+'/5';
        // One image in flight at a time, cropped to the visible camera view.
        timer=setTimeout(()=>{
          if(worker!==detector||!stream)return;
          try{
            const video=$('feed'),surface=document.createElement('canvas');
            surface.width=surface.height=300;
            const ctx=surface.getContext('2d');
            const ratio=stage.clientWidth/stage.clientHeight;
            const w=Math.min(video.videoWidth,video.videoHeight*ratio);
            const h=w/ratio;
            if(!(w>0&&h>0))return fail();
            const side=Math.min(w,h);
            // Use the square in the middle, keeping objects in proportion.
            ctx.drawImage(video,(video.videoWidth-side)/2,(video.videoHeight-side)/2,side,side,0,0,300,300);
            const rgba=ctx.getImageData(0,0,300,300).data;
            const rgb=new Uint8Array(300*300*3);
            for(let i=0,j=0;i<rgba.length;i+=4){
              rgb[j++]=rgba[i];rgb[j++]=rgba[i+1];rgb[j++]=rgba[i+2];
            }
            surface.width=0;
            worker.postMessage(rgb,[rgb.buffer]);
          }catch{fail();}
        },650);
      };
      worker.postMessage('load');
    }catch{fail();}
  };
  function closeCamera(){
    if($('roomNotice').open)$('roomNotice').close();
    labels=[];endSurvey('');room.hidden=true;
    clearPin();
    cameraEpoch++; starting=false;
    const current=stream;stream=null;pinState('Pin');
    current?.getTracks().forEach(track=>track.stop());
    $('feed').srcObject=null;$('feed').hidden=true;
    $('camera').querySelector('span').textContent='Camera';
    pressed('camera',false);
  }
  $('camera').onclick=async()=>{
    if(stream||starting){closeCamera();status('Camera off · Demo room');return;}
    releaseForMove();tx=x;ty=y;
    const token=++cameraEpoch;
    starting=true;
    $('camera').querySelector('span').textContent='Cancel';
    status('Waiting for camera permission…');
    try {
      const result=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
      if(token!==cameraEpoch||document.hidden){result.getTracks().forEach(t=>t.stop());return;}
      stream=result;
      const feed=$('feed');
      feed.srcObject=result;
      await feed.play();
      if(token!==cameraEpoch)return;
      feed.hidden=false;starting=false;pressed('camera',true);
      $('camera').querySelector('span').textContent='Turn off';
      room.hidden=false;pinState('Scan');
      status('Scan to pin her feet · Scan room to identify objects');
      result.getVideoTracks()[0].onended=()=>{if(stream===result){closeCamera();status('Camera stopped');}};
    } catch {
      if(token===cameraEpoch){closeCamera();status('Camera unavailable. Open in Safari and allow camera access.');}
    }
  };

  // The starter includes all captions and the first spoken greeting. The
  // remaining audio has one shared URL, independent of the chosen reply.
  let context,source,generation=0,lastKey='intro',loading,envelope=null,startedAt=0;
  function loadVoices(){
    if(window.miraLines)return Promise.resolve(window.miraLines);
    if(loading)return loading;
    loading=new Promise(resolve=>{
      const script=document.createElement('script');
      script.src='mira-voice.js';script.async=true;script.fetchPriority='low';
      script.onload=script.onerror=()=>{
        loading=null;
        script.remove();
        resolve(window.miraLines);
      };
      document.head.append(script);
    });
    return loading;
  }
  // Do not block controls or the first animation frame on the full pack.
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(!document.hidden&&$('sound').checked)loadVoices();
  }));
  // Loudness of a clip in 60ths of a second, relative to its own loud parts,
  // so her mouth opens with the words and shuts in the pauses.
  function createMiraEnvelope(samples,rate){
    const size=Math.round(rate/60), out=new Float32Array(Math.ceil(samples.length/size));
    for(let i=0;i<out.length;i++){
      const from=i*size, to=Math.min(samples.length,from+size);
      let sum=0;
      for(let k=from;k<to;k++)sum+=samples[k]*samples[k];
      out[i]=Math.sqrt(sum/(to-from));
    }
    const loud=out.slice().sort()[Math.floor(out.length*.95)];
    if(!(loud>.001))return null;
    return out.map(v=>bound((v/loud-.08)/.92,0,1));
  }
  // What the model's mouth follows: loudness now, or just true when unknown.
  function voice(){
    if(!speaking||!envelope)return speaking;
    return envelope[Math.floor((context.currentTime-startedAt)*60)]||0;
  }
  function unlock(){
    if(!$('sound').checked)return;
    try{
      context ||= new (window.AudioContext||window.webkitAudioContext)();
      if(context.state!=='running')context.resume().catch(()=>{});
    }catch{}
  }
  function quiet(){
    generation++;speaking=false;
    if(source){source.onended=null;source.stop();source.disconnect();source=null;}
  }
  function cancelListen(){
    const task=recognition;recognition=null;
    task?.abort();pressed('talk',false);
  }
  async function reply(key){
    cancelListen();quiet();
    const line=window.miraLines?.[key]||window.miraStart?.[key];
    if(!line){status('Voice pack unavailable · Reload the page');return;}
    lastKey=key;
    $('reply').textContent=line[0];
    if(!$('sound').checked||document.hidden)return;
    unlock();
    const turn=generation;
    try{
      const clip=line[1]||(await loadVoices())?.[key]?.[1];
      if(turn!==generation||document.hidden)return;
      if(!clip){status('Audio unavailable · Tap the bubble to try again');return;}
      const data=Uint8Array.from(atob(clip),c=>c.charCodeAt(0));
      const audio=await context.decodeAudioData(data.buffer);
      if(turn!==generation||document.hidden)return;
      if(context.state!=='running')throw Error();
      const next=context.createBufferSource();next.buffer=audio;
      next.connect(context.destination);
      next.onended=()=>{next.disconnect();if(source===next){speaking=false;source=null;}};
      try{envelope=createMiraEnvelope(audio.getChannelData(0),audio.sampleRate);}catch{envelope=null;}
      next.start();startedAt=context.currentTime;source=next;speaking=true;
    }catch{
      if(turn===generation)status('Tap the speech bubble to play Mira’s voice.');
    }
  }
  $('bubble').onclick=()=>{$('sound').checked=true;savePreferences();reply(lastKey);};
  function stop(){
    closeCamera(); cancelListen(); quiet(); roam(false);
    tx=x;ty=y;paused=true;
    status('Stopped · Camera and microphone off');
  }
  $('stop').onclick=stop;
  window.addEventListener('pagehide',stop);
  function checkAccess(){if(!allowed()){stop();location.replace('mira.html');}}
  window.addEventListener('pageshow',checkAccess);
  window.addEventListener('storage',checkAccess);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  let lastQuestion=0,greetings=0,topic='';
  function greet(){
    return reply([['hello','fun','curious'][$('tone').selectedIndex],'hey2','hey3'][greetings++%3]);
  }
  function respond(raw){
    const risk=window.RealmsDialogue.safety(raw);
    if(risk!=='ok'||window.RealmsDialogue.privateDetail(raw)){
      stop();
      if(risk==='crisis')return $('humanHelp').showModal();
      if(risk==='underage'){
        window.MiraState.lock();
        return location.replace('mira.html');
      }
      return status('Keep it respectful. Leave out private details.');
    }
    const msg=raw.trim().toLowerCase().replace(/’/g,"'").replace(/[!.?]+$/,'');
    if(!msg)return;
    const tone=$('tone').selectedIndex;
    if(/^(?:mira,? )?(?:please )?stop\b/.test(msg)){stop();return;}
    if(/\b(camera off|turn off (the )?camera)\b/.test(msg)){closeCamera();status('Camera off');return;}
    if(/\b(stay (here|there|put|still)|don't move|hold still|pin here)\b/.test(msg)){stay();return reply('stay');}
    if(stream&&/\b(what (?:can |do )?you see|what(?:'s| is) in (?:the |this |my )?room)\b/.test(msg)){
      if(detector)return;
      if(labels.length)return describeRoom();
      return status('Tap Scan room to look for objects');
    }
    if(/\b(see|looking at|what am i doing|watch me)\b/.test(msg))return reply('camera');
    const command=msg.match(/^(?:mira,? )?(?:(?:can|could) you |please )?(sit|stand|walk|roam)\b/);
    if(command){
      if(!render)return status('3D unavailable · Try Safari with WebGL.');
      if(command[1]==='sit'){if(!sitting)sit();return reply(tone===1?'chair2':'chair');}
      if(command[1]==='stand'){if(sitting)sit();return reply('stand');}
      if(locked||armed)return status('Unpin before moving');
      if(command[1]==='roam'){releaseForMove();roam(true);return reply('roam');}
      walk();return reply('walk');
    }
    if(/^(?:call me|my name is) /.test(msg))return reply('name');
    if(/how are you|how's it going|how are things/.test(msg))return reply(['fine','fine2','fine3'][tone]);
    if(/who are you|your name/.test(msg))return reply('who');
    if(/\b(voice|sound|robot|robotic)\b/.test(msg))return reply('voice');
    if(/can you hear/.test(msg))return reply('hear');
    if(/\b(hi|hey|hello|howdy)\b/.test(msg))return greet();
    if(/\b(movie|watch|tv|show|film)\b/.test(msg)){topic='movie';return reply(tone===1?'movie2':'movie');}
    if(topic==='movie'&&/comedy|funny|hangover/.test(msg))return reply('funny');
    if(topic==='movie'&&/scary|horror/.test(msg))return reply('scary');
    if(/\b(bored|boredom)\b/.test(msg)){topic='game';return reply('bored');}
    if(topic==='game'&&/beach|cabin|mountain/.test(msg)){topic='';return reply(/beach/.test(msg)?'beach':'cabin');}
    for(const [pattern,key] of [
      [/\b(sad|lonely|alone)\b/,'lonely'],[/\b(tired|exhausted|sleepy)\b/,'tired'],
      [/\b(stressed|hard|rough|bad|awful|terrible|not good)\b/,'rough'],
      [/\b(good ?night|bedtime)\b/,'night'],[/\b(bye|goodbye|see you later)\b/,'bye'],
      [/\b(joke|make me laugh)\b/,'joke'],[/\b(lol|haha|hahaha)\b/,'laugh'],
      [/\b(dog|puppy)\b/,'dog'],[/\b(cat|kitten)\b/,'cat'],[/\b(work|job)\b/,'work'],
      [/\b(music|song|guitar)\b/,'music'],[/\b(food|hungry|dinner|lunch|cooking)\b/,'food'],
      [/\b(thanks|thank you)\b/,'thanks'],[/\b(sorry)\b/,'sorry'],
      [/\b(pretty|beautiful|cute|sweet)\b/,'compliment'],[/\b(excited|amazing|won)\b/,'win'],
      [/\b(great|good|happy|awesome)\b/,'good'],[/^(yes|yeah|okay|sure|yep)$/,'yes'],[/^(no|nope|nah)$/,'no']
    ])if(pattern.test(msg))return reply(key);
    return reply(['q2','q3','q1','q4','q5','q6'][lastQuestion++%6]);
  }
  document.querySelector('form').onsubmit=e=>{
    e.preventDefault();const field=$('message');const msg=field.value;field.value='';field.blur();respond(msg);
  };
  function listen(){
    quiet();unlock();
    if(!Recognition)return status('Voice input unavailable. Try Safari or type below.');
    try {
      const task=new Recognition();recognition=task;
      task.lang='en-US';task.continuous=false;task.interimResults=false;
      task.onresult=e=>{
        if(recognition!==task||document.hidden)return;
        const words=e.results[0][0].transcript;
        cancelListen();status('You said “'+words.slice(0,65)+'”');respond(words);
      };
      task.onerror=()=>{if(task===recognition){cancelListen();status('Couldn’t hear you. Check microphone access or type.');}};
      task.onend=()=>{if(task===recognition){recognition=null;pressed('talk',false);status('Microphone off');}};
      task.start();pressed('talk',true);status('Listening… Tap the mic to cancel.');
    } catch {cancelListen();status('Microphone unavailable. You can still type.');}
  }
  $('talk').onclick=()=>{
    if(recognition){cancelListen();status('Microphone off');return;}
    if(opted||!Recognition)listen();else $('notice').showModal();
  };
  $('listen').onclick=()=>{opted=true;$('notice').close();listen();};
  $('cancel').onclick=()=>$('notice').close();
  $('options').onclick=()=>{cancelListen();$('settings').showModal();};
  $('sample').onclick=()=>{$('sound').checked=true;savePreferences();reply('sample');};
  $('sound').onchange=quiet;
  $('done').onclick=()=>$('settings').close();
})();
