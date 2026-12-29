/* Shape Fit 3D — the renderer is cosmetic; ShapeFitRules owns all fits. */
(function(root){
  const R=root.ShapeFitRules;
  function create({surface,ui,finish,isPaused}){
    const host=document.createElement('div');host.className='gate-game';
    host.innerHTML=`<canvas class="gate-canvas" aria-label="Endless flying course through shape portals"></canvas>
      <div class="gate-speed-lines" aria-hidden="true"></div>
      <div class="gate-overlay">
        <div class="gate-top"><span class="gate-stage"></span><span class="gate-lives"></span><span class="gate-best"></span></div>
        <div class="gate-side gate-side-left"><div class="gate-panel"><small>FIT STREAK</small><strong class="gate-combo">0</strong><span class="gate-combo-label">Keep flying</span></div><div class="gate-panel gate-goal-panel"><small>NEXT ZONE</small><strong class="gate-goal">5</strong><span class="gate-goal-label">gates away</span><span class="gate-meter"><i class="gate-goal-meter"></i></span></div></div>
        <div class="gate-side gate-side-right"><div class="gate-panel gate-fit-panel"><small>PORTAL FIT</small><strong class="gate-fit">ADJUST</strong><span class="gate-fit-detail">Line it up</span></div><div class="gate-panel"><small>FLIGHT LANE</small><strong class="gate-lane">CENTER</strong><span class="gate-meter"><i class="gate-approach-meter"></i></span><span class="gate-goal-label">Gate approaching</span></div></div>
        <div class="gate-celebration" aria-hidden="true"><div class="gate-celebration-ring"></div><div class="gate-celebration-title"></div><div class="gate-celebration-sub"></div><div class="gate-confetti">${Array.from({length:18},(_,i)=>`<i style="--piece:${i};--angle:${i*20}deg"></i>`).join('')}</div></div>
        <div class="gate-callout" aria-live="polite"></div><div class="gate-instruction"></div>
        <div class="gate-bottom"><button type="button" data-action="left" aria-label="Fly left">◀<small>LEFT</small></button><button type="button" data-action="z" aria-label="Rotate clockwise">⟳<small>TURN</small></button><button type="button" data-action="switch" aria-label="Switch shape">SHAPE</button><button type="button" data-action="x" aria-label="Tilt shape">⤴<small>TILT</small></button><button type="button" data-action="y" aria-label="Roll shape">⤹<small>ROLL</small></button><button type="button" data-action="right" aria-label="Fly right">▶<small>RIGHT</small></button></div>
      </div>`;
    surface.replaceChildren(host);
    let canvas=host.querySelector('canvas');const stageEl=host.querySelector('.gate-stage'),livesEl=host.querySelector('.gate-lives'),bestEl=host.querySelector('.gate-best');
    const callout=host.querySelector('.gate-callout'),instruction=host.querySelector('.gate-instruction');
    const comboEl=host.querySelector('.gate-combo'),comboLabel=host.querySelector('.gate-combo-label'),goalEl=host.querySelector('.gate-goal'),goalMeter=host.querySelector('.gate-goal-meter');
    const fitEl=host.querySelector('.gate-fit'),fitDetail=host.querySelector('.gate-fit-detail'),laneEl=host.querySelector('.gate-lane'),approachMeter=host.querySelector('.gate-approach-meter');
    const celebration=host.querySelector('.gate-celebration'),celebrationTitle=host.querySelector('.gate-celebration-title'),celebrationSub=host.querySelector('.gate-celebration-sub');
    const switchButton=host.querySelector('[data-action="switch"]');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let alive=false,gate=null,score=0,streak=0,bestStreak=0,lives=3,shapeIndex=0,rotation=[0,0,0],offset=0,celebratedBest=false,tutorialStep=0,tutorialDone=false;
    let renderer=null,scene=null,camera=null,THREE=null,player=null,wall=null,aim=null,road=null,environment=null,lights=null,fallback=null,raf=0,previous=0,age=0,distance=0,lock=0,notice=0,particles=[],viewWidth=0,viewHeight=0,quality=1,visualRotation=[0,0,0];
    let audio=null,lastWarning=false,pointer=null,completionTimer=0,stopped=false,frameTime=0,frames=0,musicTimer=0,beat=0,passing=false,passElapsed=0,passTotal=.44,hum=null,humGain=null,pauseRendered=false,courseClock=0,celebrationTime=0;
    function tone(kind){
      if(localStorage.getItem('arcadeSound')==='off')return;
      try{
        audio=audio||new (window.AudioContext||window.webkitAudioContext)();
        if(audio.state==='suspended')audio.resume().catch(()=>{});
        const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
        const map={rotate:[320,410,.09],switch:[230,570,.14],warn:[440,340,.1],pass:[580,920,.22],perfect:[710,1250,.27],combo:[660,1080,.24],hit:[180,55,.26],stage:[530,850,.3]};
        const [a,b,d]=map[kind]||map.rotate;
        osc.type=kind==='hit'?'sawtooth':'sine';osc.frequency.setValueAtTime(a,now);osc.frequency.exponentialRampToValueAtTime(Math.max(40,b),now+d);
        gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.035,now+.015);gain.gain.exponentialRampToValueAtTime(.0001,now+d);
        osc.connect(gain).connect(audio.destination);osc.start(now);osc.stop(now+d+.02);
        if(['pass','perfect','combo','stage'].includes(kind)){
          const high=audio.createOscillator(),highGain=audio.createGain();high.type='triangle';
          high.frequency.setValueAtTime(b*1.25,now+.08);high.frequency.exponentialRampToValueAtTime(b*1.6,now+d+.18);
          highGain.gain.setValueAtTime(.0001,now+.08);highGain.gain.exponentialRampToValueAtTime(.018,now+.13);highGain.gain.exponentialRampToValueAtTime(.0001,now+d+.2);
          high.connect(highGain).connect(audio.destination);high.start(now+.08);high.stop(now+d+.22);
        }
        if(!musicTimer){
          hum=audio.createOscillator();humGain=audio.createGain();
          hum.type='sine';hum.frequency.value=110;humGain.gain.value=.0001;
          hum.connect(humGain).connect(audio.destination);hum.start();
          musicTimer=setInterval(music,760);
        }
      }catch{}
    }
    function music(){
      if(!audio||audio.state!=='running')return;
      const audible=alive&&!isPaused()&&localStorage.getItem('arcadeSound')!=='off';
      humGain?.gain.setTargetAtTime(audible ? 0.003 : 0.0001,audio.currentTime,.16);
      if(!audible)return;
      const notes=[196,247,294,370,294,247,220,294];
      const n=notes[(beat++)%notes.length]*(gate.level>=3?1.5:1);
      try{
        const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
        osc.type='triangle';osc.frequency.setValueAtTime(n,now);
        gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.007,now+.04);gain.gain.exponentialRampToValueAtTime(.0001,now+.54);
        osc.connect(gain).connect(audio.destination);osc.start(now);osc.stop(now+.57);
      }catch{}
    }
    function haptic(ms){if(navigator.vibrate&&!reduced.matches)navigator.vibrate(ms);}
    function announce(text,seconds=1.2){callout.textContent=text;notice=seconds;}
    function best(){try{return Number(localStorage.getItem('shapeFitBest')||0)||0;}catch{return 0;}}
    function flightHud(){
      if(!gate)return;
      const goal=R.nextGoal(score),previousGoal=score<5?0:score<13?5:score<24?13:score<38?24:38+Math.floor((score-38)/15)*15;
      const set=(element,value)=>{if(element.textContent!==value)element.textContent=value;};
      set(comboEl,String(streak));set(comboLabel,streak>=3?'FLOW COMBO':streak?'Gates in a row':'Keep flying');
      if(goalEl.textContent!==String(goal-score)){
        set(goalEl,String(goal-score));goalMeter.style.width=(Math.max(0,Math.min(1,(score-previousGoal)/(goal-previousGoal)))*100)+'%';
      }
      set(laneEl,offset<0?'LEFT':offset>0?'RIGHT':'CENTER');
      approachMeter.style.width=(Math.max(0,Math.min(1,1-distance/gate.distance))*100)+'%';
      const aligned=R.fits(R.shapes[shapeIndex],rotation,offset,R.shiftedOpening(gate,age));
      const fit=aligned?'READY':'ADJUST';if(host.dataset.aligned!==(aligned?'true':'false'))host.dataset.aligned=aligned?'true':'false';
      set(fitEl,fit);set(fitDetail,aligned?'Fly through!':'Line it up');
    }
    function celebrate(exact,newBest){
      celebrationTitle.textContent=newBest?'NEW BEST!':exact?'PERFECT FIT!':'GATE CLEARED!';
      celebrationSub.textContent=streak>=2?streak+' IN A ROW · KEEP FLYING':'FLY ON · NEXT PORTAL AHEAD';
      celebrationTime=reduced.matches?.65:1.15;
      celebration.classList.remove('gate-celebrate');void celebration.offsetWidth;
      celebration.classList.add('gate-celebrate');host.classList.add('gate-celebrating');
    }
    function header(){
      stageEl.textContent=gate.stage+' · Gate '+(score+1);
      livesEl.textContent='♥'.repeat(lives)+'♡'.repeat(3-lives);
      livesEl.setAttribute('aria-label',lives+' lives left');
      bestEl.textContent='BEST '+Math.max(best(),score);
      bestEl.setAttribute('aria-label','All-time Shape Fit best including earlier versions: '+Math.max(best(),score));
      host.dataset.stage=String(gate.level);
      host.dataset.round=String(score+1);
      host.dataset.shape=R.shapes[shapeIndex].name;
      switchButton.textContent='SHAPE · '+R.shapes[shapeIndex].name.toUpperCase();
      switchButton.setAttribute('aria-label','Switch shape, current '+R.shapes[shapeIndex].name);
      instruction.textContent=!tutorialDone&&score===0?(tutorialStep===0?'SWIPE LEFT / RIGHT TO FLY · TAP TURN TO FIT':'GOOD MOVE! match your silhouette to the opening'):gate.pair?'NEXT PORTAL · SHIFT ONE LANE':gate.level===0&&score<2?'Swipe to fly · TURN to rotate · SHAPE to morph':gate.moving?'MOVING OPENING · follow its path':gate.level>=3?'Turn, tilt and fly into the opening':'Match the glowing silhouette';
      host.querySelector('[data-action="x"]').hidden=gate.level<2;
      host.querySelector('[data-action="y"]').hidden=gate.level<3;
      flightHud();
      ui(score,streak);
    }
    function disposeGroup(group){
      if(!group)return;
      const seen=new Set();
      group.traverse(node=>{
        if(node.geometry&&!seen.has(node.geometry)){node.geometry.dispose();seen.add(node.geometry);}
        if(node.material?.userData?.local&&!seen.has(node.material)){node.material.dispose();seen.add(node.material);}
      });
      group.parent?.remove(group);
    }
    function material(color,emissive=0x000000){const mat=new THREE.MeshStandardMaterial({color,metalness:.72,roughness:.24,emissive,emissiveIntensity:.33});mat.userData.local=true;return mat;}
    function block(group,x,y,z,w,h,d,mat){
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);group.add(mesh);return mesh;
    }
    // Trace the perimeter of adjoining cells. A continuous aperture and a single
    // flying silhouette read as a portal instead of a grid of Tetris bricks.
    function contours(keys){
      const occupied=new Set(keys),edges=new Map();
      const add=(a,b)=>edges.set(a.join(','),b);
      for(const key of occupied){
        const [x,y]=key.split(',').map(Number);
        if(!occupied.has(x+','+(y-1)))add([x-.5,y-.5],[x+.5,y-.5]);
        if(!occupied.has((x+1)+','+y))add([x+.5,y-.5],[x+.5,y+.5]);
        if(!occupied.has(x+','+(y+1)))add([x+.5,y+.5],[x-.5,y+.5]);
        if(!occupied.has((x-1)+','+y))add([x-.5,y+.5],[x-.5,y-.5]);
      }
      const loops=[];
      while(edges.size){
        const start=edges.keys().next().value,loop=[];let point=start;
        do{loop.push(point.split(',').map(Number));const next=edges.get(point);edges.delete(point);point=next?.join(',');}while(point&&point!==start&&edges.size);
        if(loop.length>=3)loops.push(loop);
      }
      return loops;
    }
    function pathFromLoop(path,loop,scale=1){
      path.moveTo(loop[0][0]*scale,loop[0][1]*scale);
      for(let i=1;i<loop.length;i++)path.lineTo(loop[i][0]*scale,loop[i][1]*scale);
      path.closePath();
    }
    function makePlayer(){
      if(!THREE||!scene)return;
      disposeGroup(player);player=new THREE.Group();
      const cells=R.shapes[shapeIndex].cells;
      const face=new THREE.MeshPhysicalMaterial({color:shapeIndex===6?0xffca38:shapeIndex%2?0x62edc4:0x56cfff,metalness:shapeIndex===6?.22:.48,roughness:.16,clearcoat:1,clearcoatRoughness:.06,emissive:shapeIndex===6?0xc06b0b:0x1065a0,emissiveIntensity:shapeIndex===6?.5:.4});
      face.userData.local=true;
      const edge=new THREE.LineBasicMaterial({color:shapeIndex===6?0xffef9e:shapeIndex%2?0xc6ffe1:0xc5f8ff,transparent:true,opacity:1});edge.userData.local=true;
      const glass=new THREE.MeshPhysicalMaterial({color:shapeIndex===6?0xffe19a:0xb6f3ff,metalness:.08,roughness:.08,transparent:true,opacity:.38,clearcoat:1,emissive:shapeIndex===6?0x8d4400:0x126caa,emissiveIntensity:.2,depthWrite:false});glass.userData.local=true;
      for(const depth of [...new Set(cells.map(cell=>cell[2]))]){
        const layer=cells.filter(cell=>cell[2]===depth),loops=contours(layer.map(([x,y])=>x+','+y));
        for(const loop of loops){
          const section=new THREE.Shape();pathFromLoop(section,loop,.72);
          const geometry=new THREE.ExtrudeGeometry(section,{depth:.46,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.055,bevelThickness:.055});
          const mesh=new THREE.Mesh(geometry,face);mesh.position.z=depth*.78-.23;player.add(mesh);
          const edges=new THREE.LineSegments(new THREE.EdgesGeometry(geometry,35),edge);mesh.add(edges);
          const glassFace=new THREE.Mesh(new THREE.ShapeGeometry(section),glass);glassFace.position.z=.52;mesh.add(glassFace);
        }
      }
      player.rotation.order='ZYX';player.rotation.set(...visualRotation);
      player.position.set(offset*.78,0,2.4);scene.add(player);
    }
    function makeWall(){
      if(!THREE||!scene)return;
      disposeGroup(wall);wall=new THREE.Group();
      const hole=new Set(R.shiftedOpening({...gate,rotating:false},age));
      const metal=new THREE.MeshPhysicalMaterial({color:[0x248fff,0x835fff,0x28b9b6,0xc05edc,0xf1a951][gate.level],metalness:.48,roughness:.2,clearcoat:.9,emissive:[0x064d91,0x4320a1,0x087d79,0x5b268c,0x98601f][gate.level],emissiveIntensity:.45});metal.userData.local=true;
      const border=material(0x041c37,0x0b4871);
      const rim=new THREE.LineBasicMaterial({color:0xbefbff,transparent:true,opacity:1});rim.userData.local=true;
      const neon=new THREE.MeshBasicMaterial({color:gate.level===4?0xffdf8b:0x78f7ff});neon.userData.local=true;
      const portal=new THREE.Shape();
      portal.moveTo(-2.75,-2.05);portal.lineTo(2.75,-2.05);portal.lineTo(2.75,2.05);portal.lineTo(-2.75,2.05);portal.closePath();
      for(const loop of contours(hole)){
        const aperture=new THREE.Path();pathFromLoop(aperture,loop.slice().reverse(),.78);portal.holes.push(aperture);
      }
      const slab=new THREE.Mesh(new THREE.ExtrudeGeometry(portal,{depth:.72,bevelEnabled:true,bevelSize:.035,bevelThickness:.035,bevelSegments:1}),metal);
      slab.position.z=-.36;wall.add(slab);
      block(wall,0,2.4,0,5.7,.75,.9,border);
      block(wall,0,-2.4,0,5.7,.75,.9,border);
      block(wall,0,2.78,.5,5.7,.1,.12,neon);
      block(wall,0,-2.78,.5,5.7,.1,.12,neon);
      for(const x of [-2.72,2.72])block(wall,x,0,.5,.09,4.7,.12,neon);
      for(const loop of contours(hole)){
        const points=loop.map(([x,y])=>new THREE.Vector3(x*.78,y*.78,.48));points.push(points[0].clone());
        const glow=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),rim);wall.add(glow);
        const strip=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points.map(p=>p.clone().setZ(.53))),neon);wall.add(strip);
      }
      wall.position.z=-distance;wall.rotation.z=gate.rotating?Math.min(1,Math.max(0,(age-1.4)/.55))*Math.PI/2:0;scene.add(wall);
      updateAim();
    }
    function updateAim(){
      if(!wall||!THREE)return;
      disposeGroup(aim);aim=new THREE.Group();
      const opening=R.shiftedOpening(gate,age);
      const aligned=R.fits(R.shapes[shapeIndex],rotation,offset,opening);
      host.dataset.aligned=aligned?'true':'false';
      const guide=new THREE.MeshBasicMaterial({color:aligned?0x72ffc9:0xffcb76,transparent:true,opacity:.19,depthWrite:false,side:THREE.DoubleSide});
      guide.userData.local=true;
      const stroke=new THREE.LineBasicMaterial({color:aligned?0x72ffc9:0xffcb76});stroke.userData.local=true;
      for(const loop of contours(R.projection(R.orient(R.shapes[shapeIndex].cells,rotation),offset))){
        const silhouette=new THREE.Shape();pathFromLoop(silhouette,loop,.78);
        const marker=new THREE.Mesh(new THREE.ShapeGeometry(silhouette),guide);marker.position.z=.55;aim.add(marker);
        const points=loop.map(([x,y])=>new THREE.Vector3(x*.78,y*.78,.57));points.push(points[0].clone());
        aim.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),stroke));
      }
      wall.add(aim);
    }
    function makeEnvironment(){
      if(!THREE||!scene)return;
      disposeGroup(environment);environment=new THREE.Group();
      environment.userData.level=gate.level;
      const base=material([0x17618d,0x25448c,0x41547a,0x344a85,0x73548d][gate.level]);
      const accent=new THREE.MeshBasicMaterial({color:[0x42dfff,0xb07bff,0x48f2c7,0x9cd9ff,0xffcf61][gate.level]});accent.userData.local=true;
      for(let z=-6;z>-62;z-=10){
        if(gate.level===3||gate.level===4){
          const ring=new THREE.Mesh(new THREE.TorusGeometry(gate.level===3?4.2:3.75,.09,5,20),accent);
          ring.position.set(0,.1,z);environment.add(ring);
          if(gate.level===4){
            const inner=new THREE.Mesh(new THREE.TorusGeometry(3.35,.05,5,20),base);
            inner.position.set(0,.1,z-.15);environment.add(inner);
          }
        }else for(const x of [-4.4,4.4]){
          if(gate.level===0){
            block(environment,x,0,z,.38,5.3,.4,base);
            block(environment,x,2.7,z,.72,.14,.5,accent);
          }else if(gate.level===1){
            const height=4+Math.abs(z%3);
            block(environment,x,(-2.4+height/2),z,1.1,height,1.5,base);
            for(const y of [-.8,.4,1.6])block(environment,x-Math.sign(x)*.56,y,z,.07,.15,.32,accent);
          }else{
            const piston=new THREE.Mesh(new THREE.CylinderGeometry(.55,.8,4,7),base);
            piston.position.set(x,-.2,z);environment.add(piston);
            block(environment,x,1.9,z,1.5,.15,1.5,accent);
          }
        }
        if(gate.level<3){
          block(environment,0,3.4,z,8.4,.09,.16,accent);
          for(const x of [-4.1,4.1])block(environment,x,1.25,z,.09,4.2,.16,accent);
        }
      }
      scene.add(environment);
    }
    let lastFallbackDraw=-Infinity;
    function renderFallback(force=true){
      if(!fallback||!gate)return;
      // Low graphics mode still updates the flight simulation each animation
      // frame, but bounds Canvas2D painting to about 30 fps at CSS resolution.
      // Safari software rendering can otherwise stall input and run settlement.
      const now=performance.now();
      if(!force&&now-lastFallbackDraw<32)return;
      const w=canvas.clientWidth,h=canvas.clientHeight,dpr=1;
      if(!w||!h)return;
      lastFallbackDraw=now;
      if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
        canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
      }
      const c=fallback;c.setTransform(dpr,0,0,dpr,0,0);
      const palettes=[['#102a54','#16cbf5'],['#281b53','#a770ff'],['#104044','#52eacb'],['#361949','#da78ff'],['#4b311c','#ffd27b']];
      const [back,accent]=palettes[gate.level];
      const sky=c.createLinearGradient(0,0,0,h);sky.addColorStop(0,back);sky.addColorStop(1,'#040b20');c.fillStyle=sky;c.fillRect(0,0,w,h);
      const horizon=h*.31,vanish=horizon+12;
      c.fillStyle='#0b2540';c.beginPath();c.moveTo(w*.48,vanish);c.lineTo(w*.52,vanish);c.lineTo(w*.99,h);c.lineTo(w*.01,h);c.fill();
      const progress=(courseClock*gate.speed*.22)%1;
      for(let n=0;n<15;n++){
        const p=((n+progress)/15)**1.8,y=vanish+(h-vanish)*p,half=w*(.025+.47*p);
        c.globalAlpha=.14+.62*p;c.strokeStyle=accent;c.lineWidth=1+2*p;
        c.beginPath();c.moveTo(w/2-half,y);c.lineTo(w/2+half,y);c.stroke();
      }
      c.globalAlpha=.75;c.lineWidth=2;
      for(const side of [-1,1]){
        c.strokeStyle=accent;c.beginPath();c.moveTo(w/2+side*w*.025,vanish);c.lineTo(w/2+side*w*.49,h);c.stroke();
        c.strokeStyle='#72bde366';c.beginPath();c.moveTo(w/2+side*w*.012,vanish);c.lineTo(w/2+side*w*.17,h);c.stroke();
      }
      c.globalAlpha=1;
      const closeness=Math.max(0,Math.min(1,(gate.distance-distance)/Math.max(1,gate.distance-2.4)));
      const flyPast=lock>0&&passing?Math.min(1,passElapsed/passTotal):0;
      const tile=Math.min(w*.145,w*(.043+closeness*.078))*(1+flyPast*2.8),cx=w/2,cy=h*(.43+closeness*.12+flyPast*.13);
      const hole=new Set(R.shiftedOpening(gate,age));
      const face=c.createLinearGradient(0,cy-tile*2.5,0,cy+tile*2.5);face.addColorStop(0,accent);face.addColorStop(1,back);
      c.globalAlpha=flyPast?Math.max(0,1-Math.max(0,flyPast-.6)*2.5):1;
      function outline(loop,centerX,centerY,unit){
        c.moveTo(centerX+loop[0][0]*unit,centerY-loop[0][1]*unit);
        for(let i=1;i<loop.length;i++)c.lineTo(centerX+loop[i][0]*unit,centerY-loop[i][1]*unit);
        c.closePath();
      }
      const outlines=contours(hole);
      const wallPath=()=>{
        c.beginPath();c.rect(cx-tile*3.5,cy-tile*2.5,tile*7,tile*5);
        for(const loop of outlines)outline(loop,cx,cy,tile);
      };
      // Canvas2D shadowBlur can software-rasterize a large temporary surface
      // on every paint in WebKit. Keep depth and glow with cheap strokes.
      c.save();
      c.translate(tile*.11,-tile*.11);wallPath();c.fillStyle='#031326';c.fill('evenodd');c.restore();
      wallPath();c.fillStyle=face;c.fill('evenodd');
      c.strokeStyle='#b7f9ff';c.lineWidth=Math.max(2,tile*.045);c.strokeRect(cx-tile*3.5,cy-tile*2.5,tile*7,tile*5);
      c.save();const portalAlpha=c.globalAlpha;
      for(const loop of outlines){
        c.beginPath();outline(loop,cx,cy,tile);
        c.globalAlpha=portalAlpha*.24;c.strokeStyle=accent;c.lineWidth=Math.max(5,tile*.18);c.stroke();
        c.globalAlpha=portalAlpha;c.strokeStyle='#b5fff1';c.lineWidth=Math.max(2,tile*.07);c.stroke();
      }c.restore();
      c.globalAlpha=1;
      const cells=R.orient(R.shapes[shapeIndex].cells,rotation),projection=R.projection(cells,offset),playerOutlines=contours(projection);
      const linedUp=R.fits(R.shapes[shapeIndex],rotation,offset,[...hole]);
      if(host.dataset.aligned!==(linedUp?'true':'false'))host.dataset.aligned=linedUp?'true':'false';
      // A ghost at the wall shares the fit engine's projection, so its outline is an honest aim guide.
      if(!flyPast){
        c.save();c.setLineDash([Math.max(3,tile*.14),Math.max(2,tile*.08)]);
        c.strokeStyle=linedUp?'#6dffd2':'#ffe08a';c.lineWidth=Math.max(2,tile*.06);
        for(const loop of playerOutlines){c.beginPath();outline(loop,cx,cy,tile);c.stroke();}
        c.restore();
      }
      const size=Math.min(w*.092,h*.057),baseY=h*.68;
      const playerFace=c.createLinearGradient(0,baseY-size*2,0,baseY+size*2);
      playerFace.addColorStop(0,shapeIndex===6?'#fff0a1':'#dbffff');
      playerFace.addColorStop(.35,shapeIndex===6?'#ffd451':'#5de5f6');
      playerFace.addColorStop(1,shapeIndex===6?'#d68119':'#1579bb');
      c.save();
      for(const loop of playerOutlines){
        c.beginPath();outline(loop,cx+size*.16,baseY-size*.16,size);c.fillStyle='#082747';c.fill();
        c.beginPath();outline(loop,cx,baseY,size);
        c.globalAlpha=.28;c.strokeStyle=shapeIndex===6?'#ffae34':'#50dfff';c.lineWidth=Math.max(5,size*.23);c.stroke();
        c.globalAlpha=1;c.fillStyle=playerFace;c.fill();
        c.strokeStyle='#f3ffff';c.lineWidth=Math.max(2,size*.07);c.stroke();
      }
      c.restore();
      c.textAlign='center';c.font='800 12px system-ui,sans-serif';
      c.fillStyle=linedUp?'#85ffcf':'#ffe0a0';
      c.fillText(linedUp?'READY TO FLY THROUGH':'MATCH THE PORTAL',cx,h*.81);
    }
    function activateFallback(){
      if(!alive||stopped||fallback)return;
      pointer=null;
      if(THREE&&scene){
        disposeGroup(wall);disposeGroup(player);disposeGroup(road);disposeGroup(environment);
        if(particles.length){particles[0].mesh.geometry.dispose();for(const p of particles){p.mesh.material.dispose();p.mesh.parent?.remove(p.mesh);}particles=[];}
      }
      try{renderer?.dispose();renderer?.forceContextLoss();}catch{}
      THREE=null;renderer=null;scene=null;
      const next=document.createElement('canvas');next.className='gate-canvas';next.setAttribute('aria-label','Low graphics gate course');
      canvas.removeEventListener('pointerdown',onPointerDown);canvas.removeEventListener('pointerup',onPointerUp);
      canvas.replaceWith(next);canvas=next;
      canvas.addEventListener('pointerdown',onPointerDown);canvas.addEventListener('pointerup',onPointerUp);
      fallback=canvas.getContext('2d');host.classList.add('gate-fallback');
      announce('FLY THROUGH THE NEXT PORTAL',2.8);renderFallback();
    }
    function render(forceFallback=true){
      if(!renderer){renderFallback(forceFallback);return;}
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(w!==viewWidth||h!==viewHeight){
        viewWidth=w;viewHeight=h;renderer.setSize(w,h,false);
        camera.aspect=w/Math.max(1,h);camera.updateProjectionMatrix();
      }
      if(w&&h)renderer.render(scene,camera);
    }
    function setup(three){
      if(!alive)return;
      THREE=three;
      try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});}catch{activateFallback();return;}
      quality=innerWidth<375?.85:1;renderer.setPixelRatio(Math.min(devicePixelRatio||1,quality===1?1.8:1.3));
      renderer.setClearColor(0x102a54);renderer.toneMapping=THREE.ACESFilmicToneMapping;
      scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0x071833,.022);
      camera=new THREE.PerspectiveCamera(63,1,.1,115);camera.position.set(0,3.6,10.8);camera.lookAt(0,.3,-8);
      scene.add(new THREE.HemisphereLight(0x9feaff,0x193b5d,3.4));
      renderer.toneMappingExposure=1.65;
      lights=new THREE.PointLight(0x44cfff,48,30);lights.position.set(-3,3,2);scene.add(lights);
      const fill=new THREE.PointLight(0x9c61f5,25,22);fill.position.set(4,-2,-6);scene.add(fill);
      road=new THREE.Group();const track=material(0x13314d,0x052342),lane=material(0x30aede,0x1686bb);
      block(road,0,-2.65,-24,6.6,.22,90,track);
      const shadow=new THREE.Mesh(new THREE.CircleGeometry(1.35,24),new THREE.MeshBasicMaterial({color:0x01091a,transparent:true,opacity:.38,depthWrite:false}));
      shadow.material.userData.local=true;
      shadow.rotation.x=-Math.PI/2;shadow.scale.y=.65;shadow.position.set(0,-2.525,2.4);road.add(shadow);
      for(let x of [-3.1,3.1])block(road,x,-2.4,-24,.13,.18,90,lane);
      for(let z=3;z>-70;z-=5){
        block(road,0,-2.52,z,6.1,.025,.08,lane);
        for(const x of [-2,0,2])block(road,x,-2.52,z,.05,.015,1,lane);
      }
      scene.add(road);makePlayer();makeWall();makeEnvironment();render();
      if(!reduced.matches){
        const geo=new THREE.IcosahedronGeometry(.08,0),mat=new THREE.MeshBasicMaterial({color:0x83eaff});
        for(let i=0;i<28;i++){const mesh=new THREE.Mesh(geo,mat.clone());mesh.visible=false;scene.add(mesh);particles.push({mesh,life:0,vx:0,vy:0,vz:0});}
      }
    }
    function setGate(){
      const previous={shapeIndex,rotation:rotation.slice(),offset},oldVisual=visualRotation.slice();
      gate=R.gate(score,Math.random,previous);age=0;distance=gate.distance;lastWarning=false;
      rotation=gate.pair?previous.rotation:[0,0,0];visualRotation=gate.pair?oldVisual:[0,0,0];
      shapeIndex=gate.pair?previous.shapeIndex:gate.level===0?gate.shapeIndex:(gate.shapeIndex+R.shapes.length-(score%3===0?1:0))%R.shapes.length;
      offset=gate.pair?previous.offset:0;
      header();makePlayer();makeWall();
      if(scene){
        const colors=[0x102a54,0x281b53,0x104044,0x361949,0x4b311c];
        scene.fog.color.setHex(colors[gate.level]);renderer?.setClearColor(colors[gate.level]);
        lights.color.setHex([0x44cfff,0x8365ff,0x49e8d3,0xbc61ff,0xffc367][gate.level]);
        if(!environment||environment.userData.level!==gate.level)makeEnvironment();
      }
    }
    function move(action){
      if(!alive||isPaused()||lock||!gate)return;
      if((action==='x'&&gate.level<2)||(action==='y'&&gate.level<3))return;
      if(action==='left'||action==='right')offset=Math.max(-2,Math.min(2,offset+(action==='left'?-1:1)));
      else if(action==='switch')shapeIndex=(shapeIndex+1)%R.shapes.length;
      else if(action==='zback'){rotation[2]=(rotation[2]+3)%4;visualRotation[2]-=Math.PI/2;}
      else {const axis=['x','y','z'].indexOf(action);rotation[axis]=(rotation[axis]+1)%4;visualRotation[axis]+=Math.PI/2;}
      if(player&&action==='switch')makePlayer();
      updateAim();
      host.dataset.shape=R.shapes[shapeIndex].name;
      if(action==='switch'){
        switchButton.textContent='SHAPE · '+R.shapes[shapeIndex].name.toUpperCase();
        switchButton.setAttribute('aria-label','Switch shape, current '+R.shapes[shapeIndex].name);
      }
      flightHud();
      tone(action==='switch'?'switch':'rotate');
      if(score===0&&!tutorialDone){tutorialStep=1;instruction.textContent='GOOD MOVE! match your silhouette to the portal';}
    }
    function resolve(){
      const opening=R.shiftedOpening(gate,age);
      const success=R.fits(R.shapes[shapeIndex],rotation,offset,opening);
      const points=R.projection(R.orient(R.shapes[shapeIndex].cells,rotation),offset);
      lock=.44;passTotal=.44;passElapsed=0;
      if(success){
        const exact=points.length===new Set(opening).size;
        score++;streak++;bestStreak=Math.max(bestStreak,streak);
        if(!tutorialDone){tutorialDone=true;try{localStorage.setItem('shapeFit3dTutorialSeen','1');}catch{}}
        if([5,13,24,38].includes(score)||score>38&&score%15===0){lock=.7;passTotal=.7;}
        const newBest=score>best()&&!celebratedBest;celebratedBest ||= newBest;
        announce(newBest?'NEW PERSONAL BEST!':exact?'PERFECT FIT!':streak>=3?streak+' FIT COMBO!':'NICE FIT!');
        celebrate(exact,newBest);
        host.classList.remove('gate-hit');host.classList.add('gate-success');
        tone(streak>=3&&streak%3===0?'combo':exact?'perfect':'pass');haptic(12);ui(score,streak);burst(0x83f9e5);passing=true;
      }else{
        lives--;streak=0;host.classList.remove('gate-success');host.classList.add('gate-hit');
        const missing=points.filter(p=>!opening.includes(p)).length;
        announce((missing===1?'NEAR MISS':'COLLISION')+' · '+lives+' LIVES LEFT');tone('hit');haptic(35);ui(score,streak);burst(0xff7896);passing=false;
      }
      header();
      if(!lives){
        alive=false;
        const complete=()=>{if(stopped)return;if(isPaused()){completionTimer=setTimeout(complete,100);return;}finish(score,bestStreak,['Gates cleared: '+score,'Best streak: '+bestStreak,'Stage reached: '+gate.stage],'Shape Fit 3D Run Over');};
        completionTimer=setTimeout(complete,480);
      }
    }
    function burst(color){
      if(!THREE||reduced.matches)return;
      for(let i=0;i<particles.length;i++){
        const p=particles[i];p.life=.55+(i%5)*.09;p.mesh.visible=true;p.mesh.material.color.setHex(i%4===0?0xffe68a:color);
        p.mesh.position.set(offset*.78,0,1.6);
        const theta=(i/particles.length)*Math.PI*2;
        p.vx=Math.cos(theta)*6;p.vy=Math.sin(theta)*5;p.vz=-2-(i%3);
      }
    }
    function tick(t){
      if(!alive&&lock<=0)return;
      raf=requestAnimationFrame(tick);
      const delta=Math.min(.25,Math.max(0,(t-previous)/1000||0));previous=t;
      if(isPaused()){if(!pauseRendered)render();pauseRendered=true;return;}
      pauseRendered=false;
      if(renderer&&alive){frameTime+=delta;frames++;if(frameTime>3){if(frames/frameTime<42&&quality>.7){quality=.7;renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.1));viewWidth=0;}frameTime=0;frames=0;}}
      courseClock+=delta;
      if(celebrationTime>0){celebrationTime=Math.max(0,celebrationTime-delta);if(!celebrationTime){celebration.classList.remove('gate-celebrate');host.classList.remove('gate-celebrating');}}
      if(lock>0){
        passElapsed+=delta;
        lock=Math.max(0,lock-delta);
        distance-=gate.speed*delta;
        if(wall&&passing)wall.position.z=-2.4+Math.min(1,passElapsed/passTotal)*15;
        if(wall&&passing&&!reduced.matches){
          for(const tile of wall.children){
            if(tile===aim)continue;
            tile.position.x+=Math.sign(tile.position.x||1)*delta*2.8;
            tile.position.y+=Math.sign(tile.position.y||1)*delta*2.1;
            tile.rotation.z+=Math.sign(tile.position.x||1)*delta*.65;
          }
        }
        if(!lock&&alive){passing=false;host.classList.remove('gate-hit','gate-success');const prior=gate.level;setGate();if(gate.level!==prior){announce(gate.stage.toUpperCase()+' UNLOCKED');tone('stage');}}
      }else if(alive){
        age+=delta;distance-=gate.speed*delta;
        if(wall){
          wall.position.z=-distance;
          if(gate.rotating)wall.rotation.z=Math.min(1,Math.max(0,(age-1.4)/.55))*Math.PI/2;
          if(gate.moving&&Math.round(Math.sin(age*1.8)*.6)!==Math.round(Math.sin((age-delta)*1.8)*.6))makeWall();
        }
        if(distance<11&&!lastWarning){lastWarning=true;tone('warn');host.classList.add('gate-approaching');}
        if(distance<=2.4){host.classList.remove('gate-approaching');resolve();}
      }
      if(road&&!reduced.matches)road.position.z=(road.position.z+delta*gate.speed)%5;
      if(environment&&!reduced.matches)environment.position.z=(environment.position.z+delta*gate.speed*.18)%10;
      if(player){
        const blend=Math.min(1,delta*15);
        player.position.x+=(offset*.78-player.position.x)*blend;
        for(let n=0;n<3;n++)player.rotation[['x','y','z'][n]]+=(visualRotation[n]-player.rotation[['x','y','z'][n]])*blend;
        if(!reduced.matches)player.position.y=Math.sin(t*.003)*.06;
      }
      if(camera&&!reduced.matches)camera.position.z+=( (passing?9.9:10.8)-camera.position.z)*Math.min(1,delta*8);
      for(const p of particles)if(p.life>0){
        p.life=Math.max(0,p.life-delta);p.mesh.visible=p.life>0;
        p.mesh.position.x+=p.vx*delta;p.mesh.position.y+=p.vy*delta;p.mesh.position.z+=p.vz*delta;
      }
      if(lights&&!reduced.matches)lights.intensity=42+Math.sin(t*.0018)*5;
      if(notice>0){notice=Math.max(0,notice-delta);if(!notice)callout.textContent='';}
      flightHud();
      render(false);
    }
    function onPointerDown(e){if(e.isPrimary===false)return;pointer={id:e.pointerId,x:e.clientX,y:e.clientY};}
    function onPointerUp(e){
      if(!pointer||e.pointerId!==pointer.id)return;
      const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;pointer=null;
      if(Math.max(Math.abs(dx),Math.abs(dy))<24)return;
      e.preventDefault();
      if(Math.abs(dx)>Math.abs(dy)){
        const direction=dx>0?'right':'left';
        for(let n=0;n<Math.min(2,Math.max(1,Math.floor(Math.abs(dx)/100)));n++)move(direction);
      }else move(dy<0?'z':'zback');
    }
    const keydown=e=>{
      if(!alive||isPaused()||e.repeat||e.altKey||e.metaKey||e.ctrlKey||e.target?.closest?.('input,textarea,select,dialog,.modal-backdrop'))return;
      const action={'ArrowLeft':'left','ArrowRight':'right','ArrowUp':'x','ArrowDown':'y',' ':'switch','z':'z','x':'x','y':'y','a':'left','d':'right'}[e.key];
      if(action){e.preventDefault();move(action);}
    };
    const click=e=>{const action=e.target.closest('[data-action]')?.dataset.action;if(action)move(action);};
    host.addEventListener('click',click);canvas.addEventListener('pointerdown',onPointerDown);canvas.addEventListener('pointerup',onPointerUp);
    document.addEventListener('keydown',keydown);window.addEventListener('resize',render);
    return {
      start(){
        try{tutorialDone=localStorage.getItem('shapeFit3dTutorialSeen')==='1';}catch{tutorialDone=false;}
        tutorialStep=0;stopped=false;alive=true;score=0;streak=0;bestStreak=0;lives=3;lock=0;passing=false;courseClock=0;celebrationTime=0;celebration.classList.remove('gate-celebrate');host.classList.remove('gate-celebrating');celebratedBest=false;setGate();announce('FLY THROUGH THE NEXT PORTAL',2.8);
        import('./arcade-three.module.min.js').then(setup).catch(activateFallback);
        previous=performance.now();raf=requestAnimationFrame(tick);
      },
      adjustPauseTime(){previous=performance.now();pointer=null;},
      stop(){
        stopped=true;alive=false;lock=0;celebrationTime=0;celebration.classList.remove('gate-celebrate');host.classList.remove('gate-celebrating');clearTimeout(completionTimer);clearInterval(musicTimer);musicTimer=0;cancelAnimationFrame(raf);pointer=null;
        host.removeEventListener('click',click);canvas.removeEventListener('pointerdown',onPointerDown);canvas.removeEventListener('pointerup',onPointerUp);document.removeEventListener('keydown',keydown);window.removeEventListener('resize',render);
        if(THREE){disposeGroup(wall);disposeGroup(player);disposeGroup(road);disposeGroup(environment);if(particles.length){particles[0].mesh.geometry.dispose();for(const p of particles){p.mesh.material.dispose();p.mesh.parent?.remove(p.mesh);}}renderer?.dispose();renderer?.forceContextLoss();}
        try{hum?.stop();}catch{}hum=null;humGain=null;
        audio?.close().catch(()=>{});audio=null;
      }
    };
  }
  root.ShapeFitGame={create};
})(window);
