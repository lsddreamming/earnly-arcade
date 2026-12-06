(function (root) {
  'use strict';
  const E = root.SpuddyTurfEngine;
  const SIZE = E.SIZE, TILE = 26, TAU = Math.PI * 2;
  const COLORS = ['', '#51d7ff', '#bf90ff', '#ff9a53', '#9dde51'];
  const SOIL = ['', '#137da6', '#8152af', '#be612d', '#59892f'];
  const LIGHT = ['', '#b0f5ff', '#eed1ff', '#ffe1a8', '#e3ffad'];
  const SLANT = -.19, PITCH = .77;
  const CLAIM_REVEAL_SECONDS = 1.2;

  function poly(c, points, color) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.closePath(); c.fill();
  }
  function oval(c, x, y, rx, ry, color, tilt = 0) {
    c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, tilt, 0, TAU); c.fill();
  }
  function stroke(c, points, color, width) {
    c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.stroke();
  }
  function randomSource() {
    let seed = 104729;
    return () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
  }

  // Bake the meadow once. All terrain detail is paint on the playable surface.
  function meadow() {
    const surface = document.createElement('canvas');
    const extent = SIZE * TILE;
    surface.width = surface.height = extent;
    const c = surface.getContext('2d'), random = randomSource();
    const sun = c.createLinearGradient(0, 0, extent, extent);
    sun.addColorStop(0, '#a8be64'); sun.addColorStop(.43, '#92b663'); sun.addColorStop(1, '#608f61');
    c.fillStyle = sun; c.fillRect(0, 0, extent, extent);
    for (let i = 0; i < 170; i++) {
      const x = random()*extent, y = random()*extent, r = 14+random()*70;
      oval(c, x, y, r, r*.42, i%3 ? '#326c4b10' : '#fee5a119', -.38);
    }
    // Gentle sandy footpaths and a mosaic at the heart of the island.
    for (const [width, color] of [[43,'#7d945946'],[35,'#c8b776'],[28,'#d1bc84']]) {
      c.strokeStyle = color; c.lineWidth = width; c.beginPath();
      c.moveTo(-30,extent*.24);
      c.bezierCurveTo(extent*.30,extent*.10,extent*.28,extent*.60,extent*.52,extent*.50);
      c.bezierCurveTo(extent*.72,extent*.43,extent*.71,extent*.73,extent+30,extent*.70);
      c.stroke();
    }
    const mid = extent/2;
    oval(c,mid,mid,52,52,'#8d9266'); oval(c,mid,mid,47,47,'#d4c790');
    oval(c,mid,mid,39,39,'#b5b480');
    for (let i=0; i<8; i++) {
      c.save(); c.translate(mid,mid); c.rotate(i*Math.PI/4);
      poly(c,[0,-34,7,-9,0,-3,-7,-9],i%2?'#8e9876':'#e0d5a0'); c.restore();
    }
    for (let y=0; y<SIZE; y++) for (let x=0; x<SIZE; x++) {
      const u=x*TILE, v=y*TILE;
      c.fillStyle = (x+y)%2?'#fbffd506':'#174a4b06'; c.fillRect(u,v,TILE,TILE);
      // Short corner seams retain a steering grid without covering the landscape.
      stroke(c,[u+4,v,u,v,u,v+4],'#325e553a',1);
      const a=u+3+random()*(TILE-6), b=v+3+random()*(TILE-6);
      const pick=random();
      if (pick<.28) {
        stroke(c,[a-3,b-2,a,b+1,a+3,b-4],'#527c4e',1.3);
        stroke(c,[a,b,a+1,b-4],'#c4d781',1.1);
        if(pick<.065) { oval(c,a+3,b-4,2.2,1.8,'#fff4bf'); oval(c,a+3,b-4,.9,.8,'#edac4d'); }
      } else if (pick>.94) {
        oval(c,a+1,b+1,4,2,'#60845d'); poly(c,[a-4,b,a-2,b-3,a+2,b-3,a+4,b,a,b+1],'#a5ae90');
      }
    }
    return surface;
  }

  function spud(c,x,y,r,id,dir,stride) {
    c.save(); c.translate(x,y); c.scale(r,r);
    oval(c,.12,.12,.83,.32,'#203c464d');
    const bounce=Math.abs(stride)*.10;
    c.translate(0,-bounce);
    for (const side of [-1,1]) {
      oval(c,side*.36,.06+side*stride*.09,.31,.17,'#394352',-.16*side);
      oval(c,side*.37,.02+side*stride*.09,.22,.10,SOIL[id]);
    }
    const body=c.createRadialGradient(-.3,-1.1,.03,.12,-.52,1.06);
    body.addColorStop(0,'#fff0b4'); body.addColorStop(.47,'#efb974'); body.addColorStop(.82,'#c78246'); body.addColorStop(1,'#85472d');
    c.strokeStyle='#61452f'; c.lineWidth=.075;
    c.beginPath(); c.moveTo(-.69,-.37); c.bezierCurveTo(-.82,-.81,-.56,-1.55,-.04,-1.58);
    c.bezierCurveTo(.40,-1.67,.68,-1.29,.76,-.84); c.bezierCurveTo(.98,-.07,.43,.14,-.04,.12);
    c.bezierCurveTo(-.42,.13,-.61,-.02,-.69,-.37); c.closePath(); c.fillStyle=body; c.fill(); c.stroke();
    oval(c,-.48,-.63,.07,.045,'#b87c4c'); oval(c,.55,-.47,.08,.045,'#b87c4c');
    oval(c,-.39,-1.26,.15,.055,'#fff1c5',-.5);
    poly(c,[-.6,-.27,.58,-.29,.46,-.03,-.45,-.01],SOIL[id]);
    poly(c,[-.58,-.29,.57,-.32,.5,-.20,-.53,-.15],COLORS[id]);
    const dx=E.DIRS[dir][0]*.16, dy=E.DIRS[dir][1]*.05;
    for (const side of [-1,1]) {
      oval(c,side*.246+dx,-.76+dy,.113,.16,'#3e302e');
      oval(c,side*.246+dx-.033,-.81+dy,.037,.048,'#fff5ce');
    }
    stroke(c,[dx-.11,-.48+dy,dx,-.44+dy,dx+.12,-.51+dy],'#713e35',.048);
    const cap=c.createLinearGradient(-.5,-1.5,.6,-1.04);
    cap.addColorStop(0,LIGHT[id]); cap.addColorStop(.45,COLORS[id]); cap.addColorStop(1,SOIL[id]);
    c.beginPath(); c.moveTo(-.66,-1.09); c.quadraticCurveTo(-.48,-1.78,.10,-1.66);
    c.quadraticCurveTo(.52,-1.67,.66,-1.16); c.quadraticCurveTo(.04,-.98,-.66,-1.09); c.fillStyle=cap;c.fill();
    poly(c,[-.68,-1.12,.66,-1.22,.84,-1.13,.54,-1.02,-.66,-1.01],SOIL[id]);
    oval(c,-.06,-1.37,.16,.14,'#ffffd9');
    poly(c,[-.08,-1.47,.03,-1.39,-.06,-1.28,-.15,-1.37],SOIL[id]);
    if(id===2){
      oval(c,-.16,-1.58,.48,.18,'#9d68c4',-.18);
      oval(c,-.31,-1.66,.11,.08,'#efc7ff');
    }else if(id===3){
      poly(c,[-.70,-1.18,-.91,-1.51,-.58,-1.37,-.49,-1.19],LIGHT[id]);
      poly(c,[.56,-1.24,.88,-1.57,.81,-1.25,.66,-1.13],LIGHT[id]);
    }else if(id===4){
      oval(c,-.14,-1.69,.24,.09,'#478351',.55);
      oval(c,.16,-1.74,.28,.11,'#99c761',-.52);
    }
    c.restore();
  }

  function pine(c,x,y,k) {
    oval(c,x+3*k,y+2*k,9*k,3*k,'#24494f50');
    c.fillStyle='#76573f'; c.fillRect(x-k,y-12*k,2*k,12*k);
    for(let i=0;i<3;i++){
      const w=(9-i*2)*k, base=y-(4+i*4)*k;
      poly(c,[x-w,base,x,base-14*k,x+w,base],['#316654','#44815c','#68a36a'][i]);
      poly(c,[x-w,base,x,base-14*k,x-k,base-k],['#54865c','#73a266','#9bbd77'][i]);
    }
  }

  // Small scenery is anchored at tile corners. Yield the foreground to actors
  // and remove a prop immediately when its cell becomes territory or trail.
  const scenery=[
    [3,4,'fir'],[13,4,'stones'],[20,5,'bloom'],[35,3,'fir'],[1,12,'bloom'],
    [11,13,'tree'],[18,12,'bloom'],[24,10,'fir'],[34,13,'tree'],[3,22,'fir'],
    [12,23,'bloom'],[17,17,'stones'],[23,23,'tree'],[30,19,'bloom'],[38,24,'fir'],
    [4,31,'stones'],[13,32,'tree'],[20,28,'fir'],[23,35,'bloom'],[35,35,'tree']
  ];
  function landmark(c,x,y,k,kind) {
    c.save();c.translate(x,y);c.scale(k,k);
    oval(c,.32,.06,.77,.23,'#344f573b',.15);
    if(kind==='fir'){
      pine(c,0,0,.088);pine(c,.53,.06,.046);
    }else if(kind==='tree'){
      poly(c,[-.18,.03,-.09,-.88,.12,-.91,.10,-.23,.23,0,.08,.05],'#8a6241');
      stroke(c,[0,-.43,-.30,-.80],'#76533d',.10);
      oval(c,.04,-1.13,.70,.66,'#3f765d',-.15);
      oval(c,-.24,-1.17,.55,.49,'#569263',-.25);
      oval(c,.24,-1.34,.42,.40,'#71a768');
      oval(c,-.18,-1.53,.39,.28,'#91b969',-.29);
      for(const [u,v] of [[-.37,-1.14],[.22,-1.38],[.05,-.99]]){
        oval(c,u,v,.083,.10,'#d78953');oval(c,u-.02,v-.03,.035,.03,'#f2c47e');
      }
    }else if(kind==='stones'){
      for(const [u,v,r] of [[.26,-.01,.64],[-.13,0,.83],[-.42,.1,.42]]){
        c.save();c.translate(u,v);c.scale(r,r);
        poly(c,[-.36,0,-.25,-.45,.10,-.57,.36,-.25,.31,-.02,0,.08],'#788985');
        poly(c,[-.36,0,-.25,-.45,.10,-.57,.04,-.23],'#c4c4a5');
        poly(c,[.04,-.23,.10,-.57,.36,-.25,.31,-.02],'#96a69c');c.restore();
      }
    }else{
      oval(c,0,-.06,.54,.24,'#689752');
      for(const [u,v,r] of [[-.27,.05,.72],[.17,-.03,1],[.40,.1,.58]]){
        c.save();c.translate(u,v);c.scale(r,r);
        stroke(c,[0,0,-.02,-.30],'#e7d9a2',.09);
        oval(c,0,-.32,.24,.13,'#a8563d');oval(c,-.02,-.37,.19,.14,'#e89352');
        oval(c,-.07,-.41,.05,.03,'#fff1c3');c.restore();
      }
    }
    c.restore();
  }

  function banner(canvas) {
    const c=canvas.getContext('2d'), w=canvas.width,h=canvas.height;
    c.save(); c.scale(w/720,h/206);
    const sky=c.createLinearGradient(0,0,0,206);
    sky.addColorStop(0,'#5c9fb0');sky.addColorStop(.62,'#f4d995');sky.addColorStop(1,'#56a9a6');
    c.fillStyle=sky;c.fillRect(0,0,720,206);
    oval(c,528,65,42,42,'#fff3bf');
    for(const [x,y,k] of [[88,42,.9],[333,23,.66],[626,48,.83]]){
      oval(c,x,y,44*k,5*k,'#ffefd6');oval(c,x-9*k,y-4*k,21*k,7*k,'#ffefd6');
    }
    poly(c,[0,99,65,76,106,86,156,52,210,90,310,105,375,80,419,98,493,78,555,91,625,67,720,96,720,148,0,148],'#809f92');
    c.fillStyle='#69b5b1';c.fillRect(0,110,720,96);
    for(let i=0;i<35;i++){const x=i*193%716,y=116+i*19%85;stroke(c,[x,y,x+17+(i%5)*5,y],'#cde2bc',1.4);}
    poly(c,[30,146,265,88,671,118,702,143,625,187,231,207,45,171],'#856750');
    poly(c,[30,146,265,88,671,118,694,137,617,163,223,194,45,160],'#cab178');
    poly(c,[30,141,265,83,671,113,694,132,617,152,223,185,45,155],'#9fbe67');
    poly(c,[95,143,252,104,366,115,207,160],'#208cb2');
    poly(c,[105,140,251,106,350,115,207,155],'#69d3e4');
    poly(c,[480,117,539,104,627,117,575,132],'#ad8fcc');
    for(const [x,y,k] of [[64,143,1],[75,139,1.35],[324,99,.7],[628,118,.9],[650,119,1.1]]) pine(c,x,y,k);
    spud(c,508,121,23,2,2,0); spud(c,356,159,64,1,0,.25); spud(c,183,147,28,3,0,.4);
    c.restore();
  }

  function create(canvas) {
    const c=canvas.getContext('2d'), field=meadow();
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let cx=8.5, cy=20.5, effects=[];
    function reset(s) {cx=s.actors[0].x+.5;cy=s.actors[0].y+.5;effects=[];}
    function event(e) {
      const claim=!!(e.type==='claim'&&e.id===1&&Array.isArray(e.cells)&&e.cells.length);
      if (claim||(e.type==='cut'&&!reduced.matches)) {
        effects.push({x:e.x+.5,y:e.y+.5,id:e.id,cut:e.type==='cut',claim,age:0,
          cells:claim?e.cells.slice(0,SIZE*SIZE):[]});
        if(effects.length>12)effects.shift();
      }
    }
    function draw(s,dt=0) {
      const bounds=canvas.getBoundingClientRect(), w=bounds.width,h=bounds.height;
      if(!w||!h)return;
      const ratio=Math.min(2,devicePixelRatio||1);
      if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
        canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
      }
      c.setTransform(ratio,0,0,ratio,0,0);
      const cell=Math.min(w,h)/17.5, step=Math.min(1,s.clock/(s.mode==='practice'?.18:.145));
      const player=s.actors[0],px=player.px+(player.x-player.px)*step+.5,py=player.py+(player.y-player.py)*step+.5;
      const smooth=dt?1-Math.exp(-dt*13):1;
      cx+=(px-cx)*smooth; cy+=(py-cy)*smooth;
      const sx=(x,y)=>w*.5+cell*(x-cx+SLANT*(y-cy));
      const sy=y=>h*.55+cell*PITCH*(y-cy);
      const width=w/cell, height=h/(cell*PITCH);
      const reach=width*.5+Math.abs(SLANT)*height*.6+2;
      const x0=Math.max(0,Math.floor(cx-reach)),x1=Math.min(SIZE,Math.ceil(cx+reach));
      const y0=Math.max(0,Math.floor(cy-height*.55)-2),y1=Math.min(SIZE,Math.ceil(cy+height*.45)+3);
      for(const e of effects)e.age+=dt;
      const sea=c.createLinearGradient(0,0,w,h);
      sea.addColorStop(0,'#266f84');sea.addColorStop(.6,'#49a8ac');sea.addColorStop(1,'#9fd4b9');
      c.fillStyle=sea;c.fillRect(0,0,w,h);
      const seaPhase=reduced.matches?0:s.time;
      for(let i=0;i<52;i++) {
        const x=((i*131.7-cx*2.4)%(w+36)+w+36)%(w+36)-18;
        const y=((i*67.9-cy*1.8)%(h+12)+h+12)%(h+12)-5;
        stroke(c,[x,y,x+6,y+1,x+12+i%11,y+Math.sin(i+seaPhase)*1.4],'#d3f2d957',1.2);
      }

      c.save();
      c.transform(cell,0,SLANT*cell,PITCH*cell,sx(0,0),sy(0));
      // Wide shallow water, a pale surf line and stratified ochre cliffs.
      for(const [pad,drop,color] of [[1.4,1.15,'#5ec3b5'],[.78,1.18,'#9eded0'],[.43,1.14,'#e2edd1'],[.24,1.12,'#d3c19a']]) {
        c.fillStyle=color;c.fillRect(-pad,drop-pad,SIZE+2*pad,SIZE+2*pad);
      }
      c.fillStyle='#a77d60';c.fillRect(0,.40,SIZE,SIZE+.63);
      for(let x=0;x<SIZE;x++) {
        const inset=.07+(x*11%7)*.04;
        poly(c,[x,SIZE,x+1,SIZE,x+1,SIZE+.8+inset,x+.4,SIZE+1.02,x,SIZE+.86],x%3===0?'#946d58':'#b58b65');
        poly(c,[x+.12,SIZE+.3,x+.54,SIZE+.22,x+.42,SIZE+.53,x+.13,SIZE+.65],'#d3ad7f');
      }
      c.fillStyle='#c4a671';c.fillRect(0,.27,SIZE,SIZE);
      c.fillStyle='#67834e';c.fillRect(0,.12,SIZE,SIZE);
      c.drawImage(field,0,0,SIZE,SIZE);
      // A checkered curb marks the playable boundary even beside a claimed tile.
      c.strokeStyle='#f6dca3';c.lineWidth=.14;c.strokeRect(0,0,SIZE,SIZE);
      c.setLineDash([.47,.53]);c.strokeStyle='#895f4c';c.lineWidth=.11;c.strokeRect(0,0,SIZE,SIZE);c.setLineDash([]);

      for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++) {
        const id=s.grid[y*SIZE+x];if(!id)continue;
        const p=y*SIZE+x;
        c.fillStyle=SOIL[id];c.fillRect(x,y,1.012,1.012);
        c.fillStyle=COLORS[id];c.globalAlpha=.68+(x*3+y*7)%5*.045;
        c.fillRect(x+.018,y+.018,.965,.86);c.globalAlpha=1;
        stroke(c,[x+.09,y+.18,x+.09,y+.09,x+.46,y+.09],LIGHT[id],.045);
        if(x===0||s.grid[p-1]!==id)stroke(c,[x+.025,y,x+.025,y+1],LIGHT[id],.075);
        if(y===0||s.grid[p-SIZE]!==id)stroke(c,[x,y+.035,x+1,y+.035],LIGHT[id],.08);
        if(x===SIZE-1||s.grid[p+1]!==id)stroke(c,[x+.96,y,x+.96,y+1],SOIL[id],.12);
      }
      // Show exactly what the local player just banked before it settles into
      // the normal blue patch. Reduced motion keeps one stable, non-pulsing wash.
      for(const e of effects)if(e.claim&&e.age<CLAIM_REVEAL_SECONDS) {
        const fade=reduced.matches?1:Math.max(0,1-e.age/CLAIM_REVEAL_SECONDS);
        c.save();c.globalAlpha=.72*fade;c.fillStyle='#fff0a6';c.strokeStyle='#ffffff';c.lineWidth=.075;
        for(const p of e.cells){
          const x=p%SIZE,y=Math.floor(p/SIZE);if(x<x0||x>=x1||y<y0||y>=y1)continue;
          c.fillRect(x+.075,y+.075,.85,.85);c.strokeRect(x+.075,y+.075,.85,.85);
        }
        c.restore();
      }
      // Paint each unbanked run as a continuous raised, glossy cord.
      for(const b of s.actors) {
        if(!b.alive||!b.path.length)continue;
        const points=[];
        for(const p of b.path)points.push(p%SIZE+.5,Math.floor(p/SIZE)+.5);
        const bx=b.px+(b.x-b.px)*step+.5,by=b.py+(b.y-b.py)*step+.5;
        points.push(bx,by);c.lineJoin='round';c.lineCap='round';
        stroke(c,points,'#293e49',.54);stroke(c,points,COLORS[b.id],.37);
        for(let j=0;j<b.path.length;j++){
          const p=b.path[j],x=p%SIZE+.5,y=Math.floor(p/SIZE)+.5;
          oval(c,x,y,.17,.17,COLORS[b.id]);oval(c,x-.035,y-.055,.066,.055,LIGHT[b.id]);
        }
      }
      const guide=E.trailStatus(s);
      if(guide.exposed&&guide.home) {
        const x=guide.home.x+.5,y=guide.home.y+.5;
        oval(c,x,y,.52,.52,'#174c61');c.strokeStyle=guide.nearbyRival?'#ffd277':'#e5fff5';c.lineWidth=.09;
        c.beginPath();c.arc(x,y,.55,0,TAU);c.stroke();
        stroke(c,[x-.28,y,x,y-.26,x+.28,y],LIGHT[1],.09);
        stroke(c,[x-.18,y-.09,x-.18,y+.19,x+.18,y+.19,x+.18,y-.09],LIGHT[1],.075);
      }
      c.restore();

      // World objects stand upright on their projected footprints.
      for (const [gx,gy,k] of [[-.4,4,.11],[-.6,17,.12],[-.7,30,.10],[8,-.5,.11],[24,-.4,.12],[36,-.35,.11],[40.6,12,.13],[40.7,32,.1],[31,40.85,.10]]) {
        const x=sx(gx,gy),y=sy(gy);if(x>-cell&&x<w+cell&&y>-cell&&y<h+2*cell)pine(c,x,y,k*cell);
      }
      const objects=[];
      const camps=[[6,18],[28,6],[29,29],[6,5]];
      for(const b of s.actors) {
        const [gx,gy]=camps[b.id-1];
        if(s.grid[gy*SIZE+gx]===b.id)objects.push({flag:true,x:gx+.28,y:gy+.40,id:b.id});
        if(b.alive)objects.push({x:b.px+(b.x-b.px)*step+.5,y:b.py+(b.y-b.py)*step+.5,id:b.id,dir:b.dir});
      }
      for(const [x,y,kind] of scenery){
        if(x<x0||x>=x1||y<y0||y>=y1)continue;
        const index=y*SIZE+x;
        if(!s.grid[index]&&!s.trails[index])objects.push({x:x+.2,y:y+.8,kind});
      }
      objects.sort((a,b)=>a.y-b.y);
      for(const o of objects){
        const x=sx(o.x,o.y),y=sy(o.y);
        if(x<-cell*2||x>w+cell*2||y<-cell||y>h+cell*3)continue;
        if(o.kind){
          // Ghost nearby scenery so the route and the player always read first.
          c.globalAlpha=objects.some(b=>b.dir!==undefined&&Math.abs(o.x-b.x)<1.4&&Math.abs(o.y-b.y)<2.5)?.30:1;
          landmark(c,x,y,cell*.97,o.kind);c.globalAlpha=1;
        }else if(o.flag){
          c.save();c.translate(x,y);c.scale(cell,cell);
          oval(c,.19,.04,.35,.11,'#2b53634f');
          poly(c,[-.24,0,-.15,-.18,.12,-.18,.25,0,.02,.08],'#d1c79d');
          stroke(c,[0,-.08,0,-1.75],'#5b5549',.075);
          poly(c,[0,-1.72,.72,-1.62,.50,-1.38,.70,-1.19,0,-1.28],SOIL[o.id]);
          poly(c,[.05,-1.66,.49,-1.59,.32,-1.39,.05,-1.43],LIGHT[o.id]);
          oval(c,0,-1.78,.08,.08,'#ffdb7b');c.restore();
        } else {
          if(o.id===1) {
            const [dx,dy]=E.DIRS[o.dir], vx=dx+dy*SLANT,vy=dy*PITCH;
            c.save();c.translate(x+vx*cell*.96,y+vy*cell*.96);c.rotate(Math.atan2(vy,vx));c.scale(cell,cell);
            poly(c,[.33,0,-.17,-.22,-.07,0,-.17,.22],'#244c62');
            poly(c,[.22,0,-.09,-.13,-.02,0,-.09,.13],'#fffad6');c.restore();
          }
          spud(c,x,y,cell*.77,o.id,o.dir,reduced.matches?0:Math.sin(s.time*21+o.id));
        }
      }
      for(const e of effects){
        if(reduced.matches)continue;
        const t=Math.min(1,e.age/.55),x=sx(e.x,e.y),y=sy(e.y);
        c.globalAlpha=1-t;
        if(!e.cut){c.strokeStyle=LIGHT[e.id];c.lineWidth=2.3;c.beginPath();c.ellipse(x,y,cell*(.5+2.4*t),cell*(.32+1.4*t),0,0,TAU);c.stroke();}
        for(let i=0;i<8;i++){
          const a=i*TAU/8,rad=cell*(.3+1.9*t);
          oval(c,x+Math.cos(a)*rad,y+Math.sin(a)*rad*.62-cell*Math.sin(t*Math.PI)*.8,2.6,1.7,e.cut?'#ffe3a0':LIGHT[e.id],a);
        }
        c.globalAlpha=1;
      }
      effects=effects.filter(e=>e.age<(e.claim?CLAIM_REVEAL_SECONDS:.55));
      minimap(c,s,w,cx,cy,width,height);
    }
    return {reset,event,draw};
  }
  function minimap(c,s,w,cx,cy,width,height) {
    const size=Math.min(60,w*.15),unit=size/SIZE,mx=w-size-10,my=10;
    c.fillStyle='#163d40ed';c.beginPath();c.roundRect(mx-4,my-4,size+8,size+8,7);c.fill();
    c.fillStyle='#638a70';c.fillRect(mx,my,size,size);
    for(let i=0;i<s.grid.length;i++)if(s.grid[i]){
      c.fillStyle=COLORS[s.grid[i]];c.fillRect(mx+(i%SIZE)*unit,my+Math.floor(i/SIZE)*unit,unit+.15,unit+.15);
    }
    c.save();c.beginPath();c.rect(mx,my,size,size);c.clip();
    const top=cy-height*.55,bottom=top+height;
    function viewportX(y,side){return mx+(cx-SLANT*(y-cy)+side*width/2)*unit;}
    stroke(c,[viewportX(top,-1),my+top*unit,viewportX(top,1),my+top*unit,viewportX(bottom,1),my+bottom*unit,viewportX(bottom,-1),my+bottom*unit,viewportX(top,-1),my+top*unit],'#ffffff8c',.8);
    for(const b of s.actors)if(b.alive){
      const x=mx+(b.x+.5)*unit,y=my+(b.y+.5)*unit;
      oval(c,x,y,2.4,2.4,'#163438');oval(c,x,y,1.65,1.65,b.id===1?'#fff':LIGHT[b.id]);
    }
    c.restore();
  }
  root.SpuddyTurfRenderer={create,COLORS,banner};
})(window);
