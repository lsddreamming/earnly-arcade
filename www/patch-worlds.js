/* Spuddy Defense. All scenery is painted once per map / orientation.
 * Draw in screen-facing coordinates so that perspective and light stay
 * consistent when the board rotates. Decoration never changes collision. */
(() => {
  'use strict';
  const tau = 2 * Math.PI;
  const schemes = {
    meadows:  ['#286e43','#77bd30','#c8ed38','#52b63b','#327434','#abc83b','#90411e','#d47b3c','#ffb969','#ffe6a2'],
    tropical: ['#0a8285','#36b879','#8ce060','#18aaa1','#1c8752','#a8db4f','#ae7240','#f9c154','#ffe68c','#fffacf'],
    city:     ['#3d7573','#7da58e','#b3ca97','#64928c','#39605e','#35475a','#687483','#decea4','#526177','#818d95'],
    factory:  ['#3d74a0','#7fb9da','#d5f6fa','#8bc8e8','#267fa6','#3884ad','#195b82','#f7fbfa','#437ca5','#75b7d9'],
    neon:     ['#141437','#372c67','#52408a','#1e2156','#211444','#241943','#45195d','#dd6df8','#444491','#9a76ea']
  };

  function brush(c) {
    function fill(color, line, width) {
      if (color) { c.fillStyle = color; c.fill(); }
      if (line) { c.lineWidth = width || 1.5; c.strokeStyle = line; c.stroke(); }
    }
    function oval(x,y,w,h,color,line,width,angle=0) {
      c.beginPath(); c.ellipse(x,y,w,h,angle,0,tau); fill(color,line,width);
    }
    function box(x,y,w,h,r,color,line,width) {
      c.beginPath();
      if (c.roundRect) c.roundRect(x,y,w,h,r);
      else {
        r=Math.min(r,w/2,h/2);
        c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r);
        c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath();
      }
      fill(color,line,width);
    }
    function poly(points,color,line,width) {
      c.beginPath(); c.moveTo(points[0],points[1]);
      for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
      if(color)c.closePath();
      fill(color,line,width);
    }
    function stroke(points,color,width) { poly(points,null,color,width); }
    function stops(g,colors) { colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v)); return g; }
    function sky(y,h,...colors) { return stops(c.createLinearGradient(0,y,0,y+h),colors); }
    function glow(x,y,r,...colors) { return stops(c.createRadialGradient(x,y,0,x,y,r),colors); }
    function at(x,y,s,a,draw) {
      c.save(); c.translate(x,y); if(a)c.rotate(a); if(s!==1)c.scale(s,s); draw(); c.restore();
    }
    function shadow(x,y,r) {
      oval(x+3,y+2,r,r*.5,'#142c413b');
      oval(x,y,r*.85,r*.36,'#11152f47');
    }
    return {oval,box,poly,stroke,sky,glow,at,shadow};
  }
  function paint(c,m,turn=0) {
    c.save();
    c.lineJoin=c.lineCap='round';
    const {oval,box,poly,stroke,sky,glow,at,shadow}=brush(c);
    const w=turn?600:960, h=turn?960:600;
    if(turn){ c.translate(0,600); c.rotate(-turn); }
    const project=([x,y,r])=>turn?[600-y,x,r]:[x,y,r];
    const path=m.path.map(project), props=m.props.map(project);
    const city=m.id==='city', ice=m.id==='factory', neon=m.id==='neon', beach=m.id==='tropical', tech=city||ice||neon;
    const p=schemes[m.id];
    // Omit subpixel details on the map picker thumbnails.
    const small=c.canvas?.width<480;
    let seed=9237;
    function rand(n=1){ seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296*n; }
    const pick=a=>a[Math.floor(rand(a.length))];
    const road=[];
    for(let i=1;i<path.length;i++){
      const [x,y]=path[i-1],dx=path[i][0]-x,dy=path[i][1]-y;
      road.push({x,y,a:Math.atan2(dy,dx),length:Math.hypot(dx,dy)});
    }
    const nearRoad=(x,y,r)=>road.some(s=>{
      const dx=x-s.x,dy=y-s.y,a=Math.cos(s.a),b=Math.sin(s.a);
      const d=Math.min(s.length,Math.max(0,dx*a+dy*b));
      return (dx-d*a)**2+(dy-d*b)**2<r*r;
    });

    function stone(x,y,r){
      at(x,y,r/10,0,()=>{
        shadow(0,3,11);
        poly([-10,1,-6,-7,2,-9,8,-6,11,1,6,5,-3,6],ice?'#6288bc':neon?'#48367e':'#8a806a',neon?'#2b1d52':'#23373980');
        poly([-10,1,-6,-7,2,-9,8,-6,5,0,-3,3],ice?'#ccf4ff':neon?'#876eca':'#d3be9a');
        poly([-7,-4,-6,-7,2,-9,6,-7,1,-5],ice?'white':neon?'#d694fc':'#fbe5b4');
      });
    }
    function flower(x,y,r,color) {
      oval(x+1,y+2,r+1,r*.8,'#164d454d');
      for(let j=0;j<5;j++)oval(x+Math.cos(j*tau/5)*r*.65,y+Math.sin(j*tau/5)*r*.5,r*.46,r*.42,color);
      oval(x,y,r*.44,r*.4,'#ffac19');
    }
    // Forest canopies use overlapping, rim-lit clusters with a cool shadow side.
    const leafy=beach?['#075660','#0d9281','#5dca63','#bdec5a']:
      neon?['#181642','#352076','#7545c8','#d382ff']:
      ['#154e3d','#297c37','#5ab436','#b8e642'];
    const lightLeaf=['#175637','#428b30','#91c832','#e2f65d'];
    function tuft(x,y,r,colors=leafy) {
      oval(x,y,r,r*.85,glow(x-r*.27,y-r*.59,r*1.38,colors[3],colors[2],colors[1],colors[0]),colors[0],1.35);
      if(small) return;
      for(let i=0;i<4;i++){
        const a=i*.48+3.3;
        oval(x+Math.cos(a)*r*.74,y+Math.sin(a)*r*.63,r*.28,r*.17,colors[3]+'a0',null,0,a+.85);
      }
      for(let i=0;i<5;i++){
        const dx=rand(1.26)-.63,dy=rand(.95)-.33;
        oval(x+dx*r,y+dy*r,r*.16,r*.07,dy<0?'#f9ff9055':'#124e422e',null,0,rand(2)-1);
      }
    }
    function bush(x,y,r,colors=leafy) {
      shadow(x,y+r*.55,r*1.15);
      tuft(x+r*.43,y+r*.3,r*.6,colors);
      tuft(x-r*.5,y+r*.29,r*.54,colors);
      tuft(x-r*.07,y-r*.16,r*.78,colors);
    }
    function tree() {
      shadow(0,30,47);
      poly([-20,35,-9,23,-11,-8,8,-14,9,21,19,32,7,30,2,38,-3,31],
        '#854432','#4a3829',2);
      stroke([-10,29,-4,20,-5,8],'#cd8144',3);
      bush(20,31,12); bush(-21,30,11);
      for(const [x,y,r] of [[3,0,37],[27,-6,22],[-24,-9,25],[-7,-27,28],[8,-10,21]]){
        tuft(x,y,r);
      }
      for(const [x,y] of [[-32,-6],[18,-12],[-7,-28],[30,-3],[-11,5]]){
        oval(x,y+2,5,5,'#542b24a8');oval(x,y,4.5,4.5,'#ff5031');oval(x-1,y-2,2,1,'#ffbf70');
      }
    }
    function palm() {
      shadow(2,32,29);
      for(let i=0;i<8;i++){
        const y=26-i*4.3, x=6*Math.sin(i*.5);
        poly([x-5,y+7,x-9,y-2,x+9,y-4,x+6,y+6],'#bf6d30','#693a2c');
        stroke([x-6,y,x-1,y-1],'#ffca62',3);
      }
      for(let i=0;i<9;i++)at(2,-11,i%2?.8:1,tau*i/9,()=>{
        c.beginPath(); c.moveTo(0,0); c.bezierCurveTo(16,-24,45,-15,49,6);
        c.lineTo(32,0); c.lineTo(29,-5); c.lineTo(29,1); c.lineTo(20,1);c.lineTo(16,-3);c.lineTo(15,2);
        c.lineTo(0,0); c.fillStyle=sky(-14,17,'#d8f74a','#5ec723','#138054');c.fill();c.strokeStyle='#106843';c.lineWidth=2;c.stroke();
        stroke([5,-2,18,-8,30,-7,42,0],'#cbf846',1.6);
      });
      for(const [x,y] of [[0,-4],[9,-6],[3,1]])oval(x,y,5,6,'#b4622b','#793719');
      bush(-14,29,14); flower(-14,23,7,'#ff5674');
    }
    function pine(x,y,r) {
      at(x,y,r/35,0,()=>{
        shadow(0,15,29); box(-5,-2,10,20,2,'#703e28');
        for(let i=0;i<3;i++)at(0,-i*15,1-i*.19,0,()=>{
          const tri=[-27,8,-14,-9,0,-37,16,-8,26,6,14,6,15,10,4,7,1,13,-9,8,-17,11,-16,6];
          poly(tri,sky(-22,31,'#409ead','#155885'),'#1a446b');
          poly([-24,3,-11,-16,0,-38,13,-14,22,0,11,-5,10,0,0,4,-4,-3,-17,2,-13,-4],sky(-30,32,'#fff','#d0edff','#88bed4'));
          stroke([-14,-8,-4,-22],'#fff',3);
        });
      });
    }
    function gems(x,y,r) {
      shadow(x,y+r*.6,r);
      for(const [dx,s,a] of [[.42,.72,.53],[-.33,.81,-.46],[.07,1.05,0],[-.5,.44,-1]]){
        at(x+dx*r,y+r*.62,s*r/38,a,()=>{
          poly([-10,0,-16,-43,0,-68,16,-44,9,0],sky(-66,66,'#bcffff',ice?'#46cbff':'#fa4df1',ice?'#1880da':'#6c20b5'),'#fff8',1.8);
          poly([-10,0,-16,-43,0,-68,-6,-41,-2,-4],'#eaffffa0');
          poly([0,-68,16,-44,9,0,4,-41],'#493f9770');
          stroke([-16,-43,-5,-39,16,-44],'#fff6',1.5);
        });
      }
      for(let i=-1;i<=1;i++)stone(x+i*r*.4,y+r*.6,r*.23);
      oval(x,y-r*.3,r*1.6,r*1.6,glow(x,y-r*.3,r*1.6,ice?'#45e9ff99':'#ed55ff80','#c056ee00'));
    }

    // Sunlit patches and shadow pockets. Keep contrast low in buildable areas.
    c.fillStyle=sky(0,h,p[0],p[1],p[3]); c.fillRect(0,0,w,h);
    for(let i=0;i<34;i++){
      const x=rand(w),y=rand(h),r=70+rand(210);
      oval(x,y,r,r,glow(x,y,r,(i%4?p[2]:p[0])+'cc',p[2]+'00'));
    }
    if(tech){
      const d=city&&!small?36:64;
      for(let y=-d;y<h;y+=d)for(let x=-d;x<w;x+=d){
        const a=x+(city&&(y/d)%2===0?d/2:0);
        box(a,y,d-1,d-1,city?5:8,pick(['#f4ecd610','#1935690d','#d2ffff09']),p[0]+'51');
        stroke([a+6,y+2,a+d-7,y+2],'#ffffff30',1.2);
        if (ice&&rand()>.35) {
          poly([a+1,y+44,a+42,y+2,a+61,y+2,a+2,y+60],'#d5fcff41');
          poly([a+23,y+63,a+63,y+23,a+63,y+27,a+27,y+63],'#f3ffff4e');
        }
        if(!city){
          for(const i of [7,d-7])oval(a+i,y+d-7,1.8,1.8,p[4]+'9c');
          if(neon&&rand()>.68)stroke([a+32,y+1,a+32,y+18,a+48,y+34,a+48,y+64],'#76cbff39',2);
        }
      }
    }else{
      if(!small)for(let i=0;i<530;i++){
        const x=rand(w),y=rand(h),r=4+rand(23);
        for(let j=0;j<3;j++)oval(x+rand(r),y+rand(r*.5),r*.66,r*.37,pick(['#d6f36813','#bbed4017','#41822913','#24713410']));
      }
      if(!small)for(let i=0;i<850;i++){
        const x=rand(w),y=rand(h);
        const color=pick(['#ffef7870','#29743d47','#5797314d','#e7ff8359']);
        if(i%3===0)poly([x-4,y-5,x,y-2,x+2,y-7,x+3,y-2,x+7,y-4,x+3,y+1,x-2,y],color);
        else oval(x,y,2+rand(2),1.6,color);
      }
    }
    if(!small)for(let i=0;i<64;i++){
      const x=rand(w),y=rand(h);
      if(nearRoad(x,y,49))continue;
      if(ice||neon){
        for(let j=0;j<4;j++)oval(x+rand(16),y+rand(10),1+rand(2),1,neon?'#fa8aff70':'#ffffffe0');
      } else if(!city&&i%2){
        const hue=pick(['#fffceb','#ffed3f','#fc89aa','#fffccb']);
        for(let j=0;j<3;j++)flower(x+rand(20),y+rand(13),2+rand(2),hue);
      }else {
        oval(x,y,4,3,p[0]+'82');oval(x-5,y-4,2,1,p[0]+'63');oval(x,y-1,3,2,'#e9f493a3');
      }
    }
    // A shared fillet for the trail and verge keeps every turn textured.
    // At a right angle the center shifts by at most 12 px inside a 58 px lane.
    const route=[path[0]];
    for(let i=1;i<path.length-1;i++){
      const [x,y]=path[i], a=road[i-1].a, b=road[i].a;
      for(let j=0;j<=12;j++){
        const t=j/12, back=-32*(1-t)**2, ahead=32*t*t;
        route.push([x+Math.cos(a)*back+Math.cos(b)*ahead,y+Math.sin(a)*back+Math.sin(b)*ahead]);
      }
    }
    route.push(path[path.length-1]);
    function trail(width,color,dy=0){
      c.beginPath(); c.moveTo(route[0][0],route[0][1]+dy);
      for(let i=1;i<route.length;i++)c.lineTo(route[i][0],route[i][1]+dy);
      c.strokeStyle=color;c.lineWidth=width;c.stroke();
    }
    trail(90,'#11182d14',3);trail(82,'#11182d1f',3);
    trail(74,p[4],2);trail(72,p[5]);trail(66,p[6],2);trail(62,p[7]);trail(58,p[8],1);
    trail(51,p[9]+'55');trail(42,p[9]+'40');
    if(tech){
      c.setLineDash(city?[16,14]:[4,20]); trail(city?3:4,neon?'#56f4fd8c':ice?'#94deff':'#ffe9a3'); c.setLineDash([]);
    } else {
      trail(63,'#6d2a2826',4);trail(54,'#ffedb254',2);
      if(!small)for(let i=1;i<route.length;i++) {
        const [x,y]=route[i-1],dx=route[i][0]-x,dy=route[i][1]-y,l=Math.hypot(dx,dy);
        at(x,y,1,Math.atan2(dy,dx),()=>{
          for(let j=0;j<l*.38;j++){
            const u=rand(l),v=(rand()<.5?-1:1)*(26-23*rand()**1.6);
            const r=.7+rand(2.5);
            oval(u,v,r*1.3,r*.77,pick(['#b5662855','#fff6c2b0','#de883457']));
            if(j%6===0)oval(u,v-1,r*.98,r*.51,'#fff4bf');
          }
          for(const sign of [-1,1]){
            for(let u=rand(6);u<l;u+=rand(10)+3){
              const v=(34+rand(4))*sign;
              oval(u,v,3+rand(7),2+rand(3),pick([p[4],p[1],p[5]]));
              if(rand()>.62)oval(u,v-sign*6,2+rand(4),1+rand(2),'#a5572699');
              if(rand()>.61)poly([u-4,v,u-7,v-6,u-1,v-4,u+2,v-9,u+4,v],p[2]);
            }
          }
        });
      }
    }
    if(tech)road.forEach((s,index)=>at(s.x,s.y,1,s.a,()=>{
      for(let x=43;x<s.length-36;x+=26)for(const y of [-32,32]){
        box(x-9,y-2.5,19,5,1,city?'#fdf2cc':ice?'#ffe261':'#f9b6ff');
      }
      if(city&&s.length>180&&index)for(let y=-24;y<25;y+=8)box(47,y,13,4,1,'#faf8e789');
    }));
    // Shade under the canopy. The two pairs of gradients extend across
    // entire edges so the corners darken without any hard seams.
    for(const [x,y,a,length] of [[0,0,0,w],[w,0,tau/4,h],[w,h,tau/2,w],[0,h,-tau/4,h]]){
      at(x,y,1,a,()=>{
        c.fillStyle=sky(0,85,neon?'#08061dad':'#04253e75','#08394a00');
        c.fillRect(0,0,length,85);
      });
    }
    if(!tech){
      for(const [x,y,r] of [[w*.24,h*.27,160],[w*.62,h*.51,178],[w*.82,h*.8,124]]){
        oval(x,y,r,r,glow(x,y,r,'#fffe9e32','#ffffa300'));
      }
    }

    function pond() {
      oval(0,0,48,39,'#489642','#23634f',2);
      oval(0,0,46,37,sky(-37,72,'#146aa1','#20b8ce','#73f7d8'),beach?'#fae696':'#bbd665',4);
      oval(-4,-4,33,26,null,'#a0f6ff7b',2);
      for(let i=0;i<12;i++){
        const x=rand(50)-25,y=rand(48)-24;
        stroke([x,y,x+rand(9)+2,y],'#d9ffffa0',1.35);
      }
      for(const [x,y,r] of [[-33,-24,10],[-22,-33,8],[29,27,10],[39,20,7],[19,32,8],[-42,8,6]])stone(x,y,r);
      for(const [x,y,r] of [[19,-9,12],[10,-19,8],[-23,14,8],[-10,21,6]]) {
        oval(x,y+2,r,r*.71,'#096558');oval(x,y,r,r*.71,'#92df42');
        poly([x,y,x+r,y,x+r,y-4],'#319c65');
      }
      flower(18,-13,8,'#ff75aa');flower(-20,11,5,'#fffbc7');
      for(let i=-1;i<=1;i++){
        const x=-34+4*i;
        stroke([x,25,x+i*3,9],'#356742',2);
        oval(x+i*3,8,2,5,'#98432a');
      }
    }
    function flag(x,y){
      stroke([x,y+17,x,y-2],'#533334',2);
      poly([x,y,x+9,y-2,x+20,y+1,x+16,y+5,x+20,y+11,x+9,y+7,x,y+9],'#ff5336','#863023',1.5);
      stroke([x+1,y+1,x+9,y-1,x+16,y+1],'#ffbc54',1.7);
      oval(x,y-2,2.5,2.5,'#ffdf5a','#84351d');
    }
    function mill() {
      shadow(0,29,42);
      poly([-26,30,-16,-17,16,-17,26,30,13,36,-14,36],sky(-18,54,'#d38543','#fff5ae','#c98b57'),'#7c4028',2);
      box(-7,12,14,22,6,'#7b4736','#593936',2);
      box(-9,28,18,8,2,'#72412f');oval(3,23,2,2,'#ffd868');
      for(let y=-8;y<29;y+=13)stroke([12,y,16,y],'#aa734b',2);
      poly([-23,-12,-11,-29,0,-36,11,-29,23,-12,11,-8,-15,-8],sky(-36,28,'#ffcb4d','#f74d22','#982723'),'#862923',2);
      flag(0,-48);
      bush(-22,27,12);bush(21,28,11);flower(17,26,6,'#fff7bf');
    }
    function factory() {
      shadow(0,27,44);
      for(const x of [-22,14]){
        box(x-9,-40,18,64,4,'#446489','#1f3253',3);
        for(let y=-37;y<-4;y+=11)box(x-8,y,16,6,1,'#f9883c');
        box(x-12,-43,24,8,2,'#3082b6','#194379',2);
        box(x-12,-45,24,5,2,'#d9ffff');
      }
      box(-36,-11,72,46,6,sky(-12,44,'#2f446c','#77afbc','#305381'),'#153062',3);
      box(-40,-18,80,13,4,'#7287b3','#174067',2);
      box(-40,-20,79,7,3,'#e5ffff');box(-18,-16,7,10,4,'#e5ffff');
      for(const x of [-24,22])box(x-5,1,10,21,2,'#ffae30','#283765',2);
      oval(0,11,17,17,'#6176a5','#1c3961',3);
      oval(0,11,13,13,'#182c56','#9fcbe2',2);
      for(let i=0;i<5;i++)at(0,11,1,tau*i/5,()=>oval(0,6,3,6,'#a5bece',null,0,.42));
      oval(0,11,4,4,'#ffe444');
      for(let i=0;i<4;i++)oval(i*18-28,34,13,3+rand(5),'#fff');
    }
    function townhouse() {
      const trim=pick([['#ffa950','#ee562b','#ac2d2b'],['#68e4e1','#198fbd','#2a4380'],['#fd9fb4','#dc3e5a','#9e304b']]);
      shadow(0,28,49);
      box(-35,-18,70,54,6,sky(-12,48,'#b47641','#ffe89b','#de9559'),'#6e4839',3);
      box(-9,9,18,28,4,'#4d686b','#553330',2);
      for(const x of [-22,22]){
        box(x-7,9,14,15,3,'#396d96','#784932',2);box(x-6,11,7,7,2,'#84f2f7');
        stroke([x-9,25,x+9,25],'#fff6c4',3);
      }
      for(let x=-32;x<33;x+=8){
        box(x-4,-4,9,12,4,x%16?'#fffcda':'#df4339','#8c4b31',1);
      }
      box(13,-34,14,18,2,'#c16743','#783120',2);
      box(11,-39,18,8,2,'#ffcb7e','#912b21',2);
      for(let i=0;i<3;i++)at(0,-30+i*10,1,0,()=>{
        const d=27+i*4;
        poly([-d,0,d,0,d+6,12,-d-6,12],sky(0,12,...trim),'#6d3935',1.5);
        for(let j=-2;j<=2;j++)stroke([j*d*.34,1,j*(d+5)*.34,11],trim[2],1.5);
      });
      bush(-28,29,9);bush(28,29,8);
    }
    function mushroom(x,y,r) {
      at(x,y,r/10,0,()=>{
        shadow(0,6,9);
        box(-4,-3,8,12,3,'#fbe6b7','#84462a',1);
        oval(0,-4,10,7,sky(-11,14,'#ffad5b','#ff5442','#bc2e31'),'#902d23',1.2);
        for(const [dx,dy] of [[-5,-4],[0,-8],[5,-3]])oval(dx,dy,2.3,1.7,'#fffbd5');
      });
    }
    function hedgeFence(x,y,a) {
      at(x,y,1,a,()=>{
        for(let i=0;i<2;i++) {
          box(-33,i*10,66,6,2,'#bf6b2e','#6e3b20',1.6);
          stroke([-32,i*10+1,32,i*10+1],'#ffda7d',1.8);
        }
        for(let i=-1;i<=1;i++){
          const x=i*27;
          box(x-4,-5,8,25,2,'#e78e3d','#803c21',1.6);
          box(x-4,-6,8,5,2,'#ffde83','#803c21',1.3);
          oval(x,8,1.2,1.2,'#884027');
        }
      });
    }
    // Keep edge decoration narrow, outside the main buildable area.
    for(let side=0;side<4;side++){
      const len=side%2?h:w;
      const loc=(u,v)=>[[u,v],[w-v,u],[u,h-v],[v,u]][side];
      for(let i=0;i<len;i+=14){
        const [x,y]=loc(i,0);
        if(!nearRoad(x,y,54))oval(x,y,28,27,p[0]+'93');
      }
      if(beach){
        // A single irregular coastline. Leave the lane mouths uncovered.
        const shore=[];
        for(let i=-8;i<=len+8;i+=4)shore.push(...loc(i,7+5*Math.sin(i*.034)+4*Math.cos(i*.074)));
        const sections=[[]];
        for(let j=0;j<shore.length;j+=2){
          const line=sections[sections.length-1];
          if(!nearRoad(shore[j],shore[j+1],53))line.push(shore[j],shore[j+1]);
          else if(line.length)sections.push([]);
        }
        for(const line of sections)if(line.length>=4){
          for(const [size,tint] of [[37,'#9c763e'],[34,'#ffda81'],[25,'#fffade'],[20,'#4aeadd'],[11,'#00b4df']])stroke(line,tint,size);
        }
      }
      if(!tech&&!beach){
        for(let i=55;i<len-44;i+=160+rand(100)){
          const [x,y]=loc(i,side<2?13:21);
          if(!nearRoad(x,y,86))hedgeFence(x,y,side%2?Math.PI/2:0);
        }
      }
      for(let u=0;u<len;u+=(small?26:15)+rand(22)){
        const r=14+rand(16),[x,y]=loc(u,17-r+rand(8));
        if(nearRoad(x,y,34+r))continue;
        if(beach){
          oval(x,y,rand(4)+1,rand(2)+1,'#fffada');
        }else if(ice){
          oval(x,y,r*1.3,r*1.3,'#e4faff');
          if(u%5<2) pine(x,y+8,r); else stone(x,y,r*.72);
        }else if(city&&rand()>.65)at(x,y,r/34,0,townhouse);
        else if(neon&&rand()>.5)gems(x,y,r);
        else bush(x,y,r,!neon&&rand()>.7?lightLeaf:leafy);
      }
      if(!small)for(let u=0;u<len;u+=22+rand(58)){
        const [x,y]=loc(u,10+rand(7));
        if(nearRoad(x,y,49))continue;
        if(tech)stone(x,y,5+rand(5));
        else if(!beach&&rand()>.78) {
          mushroom(x,y,9); mushroom(x+8,y+4,5);
        }
        else if(beach&&rand()>.51)at(x,y,.37+rand(.15),0,palm);
        else if(rand()<.46) {
          bush(x,y,10+rand(6),leafy);flower(x-6,y-1,5,pick(['#fff9d5','#ff8272','#ffcd4b']));
        } else stone(x,y,6+rand(7));
      }
    }
    props.forEach(([x,y,r],i)=>{
      const ground=glow(x,y,r*1.8,neon?'#fa5aff44':'#073b34a6','#0b405500');
      oval(x,y,r*1.8,r*1.8,ground);
      if(!tech&&!small) {
        for(let n=0;n<9;n++){
          const u=x+Math.cos(n*2.4)*r*.91,v=y+Math.sin(n*2.4)*r*.84;
          if(n%3===0)bush(u,v,5+rand(5));
          else if(n%2)flower(u,v,4+rand(2),pick(['#fff9c4','#ffae2f','#ff634c']));
          else stone(u,v,4+rand(3));
        }
      }
      if(neon) {
        oval(x,y+r*.39,r*1.04,r*.67,'#271846','#a169f9',2);
        oval(x,y+r*.39,r*.91,r*.57,'#6231a3','#54eaff',2);
        gems(x,y,r);
      } else if(ice&&i===3)gems(x,y,r);
      else if(city&&i===0)at(x,y,r/48,0,()=>{
        shadow(0,28,45);
        box(-28,-30,56,61,5,sky(-30,61,'#a36435','#f4d288','#c28345'),'#61352c',3);
        box(-33,23,66,12,3,'#e19a53','#845023',2);
        for(const x of [-17,-4,9])box(x,9,8,16,3,'#314660','#ffe196',1.6);
        poly([-33,-24,0,-51,33,-24,30,-20,-30,-20],sky(-50,31,'#7ce6f5','#049ab5','#175795'),'#1c365b',2);
        stroke([-24,-26,-3,-43],'#d9fbff',2);
        oval(0,-10,18,18,'#ffe061','#733824',2);
        oval(0,-10,14,14,'#fff6d9','#b56741');
        stroke([0,-20,0,-10,7,-7],'#533349',3);
        oval(0,-10,2.3,2.3,'#e25c29');
        bush(-28,27,11);bush(27,29,10);
      });
      else if(ice&&i===2)pine(x,y+r*.44,r*1.08);
      else at(x,y,r/46,0,city?townhouse:beach?(i===1?pond:palm):ice?factory:[tree,tree,pond,mill][i]);
    });

    // Breach and home gate. These are drawn upright, including on a portrait board.
    const [[ix,iy]]=path,[ex,ey]=path[path.length-1];
    at(ix+(turn?0:30),iy+(turn?32:0),.83,0,()=>{
      shadow(0,24,37);
      oval(0,0,24,27,glow(0,-5,27,'#160d35','#431972','#a831cf'),'#59296e',6);
      for(let i=0;i<9;i++)at(0,0,1,(i-4)*.58,()=>{
        poly([-9,-23,-11,-33,5,-37,11,-32,8,-23],sky(-37,14,'#a78ac0','#504076','#df6dff'),'#342948',2);
      });
      for(const s of [-1,1]){
        poly([s*20,-21,s*13,-42,s*31,-31],'#fadfc6','#4e2a58',1.7);
        oval(s*9,-6,6,3,'#ff447e',null,0,-s*.38);
        oval(s*9,-6,2,2,'#fffab3');
      }
      poly([0,-37,7,-28,0,-19,-7,-28],'#ed41fa','#ffbdd1',2);
      oval(0,1,43,43,glow(0,1,43,'#fa41ef33','#f640f500'));
    });
    at(ex-(turn?0:38),ey-(turn?35:0),.82,0,()=>{
      shadow(0,25,41);
      const wall=sky(-18,48,'#e39252','#fff8c2','#d18c58');
      box(-30,-15,60,46,3,wall,'#652e22',3);
      for(const s of [-1,1]){
        const x=s*25;
        box(x-10,-20,20,49,3,wall,'#6f4831',2);
        box(x-3,-4,6,13,3,'#563744','#ab744d');
        poly([x-17,-12,x,-39,x+17,-12,x+8,-8,x-8,-8],sky(-39,31,'#8ff6f4','#248fd1','#103e91'),'#23335b',2);
        stroke([x-8,-17,x-2,-29],'#fff9',2);
      }
      box(-13,1,26,39,13,'#994820','#7f4235',3);
      box(-11,7,22,25,3,'#823722');
      for(let i=-1;i<=1;i++)stroke([i*7,9,i*7,30],'#cf7f3a',3);
      for(const y of [13,24])stroke([-11,y,11,y],'#43354b',3);
      box(-16,-21,32,9,2,'#ffcd58','#8e451c',2);
      poly([-10,-17,10,-17,8,-5,0,2,-8,-5],'#377ec9','#ffca4c',2);
      poly([0,-14,4,-10,0,-5,-4,-10],'#fffcbf');
      flag(0,-44);
    });
    c.restore();
  }

  function animate(c,m,turn=0,time=0,reduced=false) {
    const {oval,box,stroke,at}=brush(c);
    c.save(); c.lineJoin=c.lineCap='round';
    if(m.id==='meadows'){
      const [x,y,r]=m.props[3];
      at(x,y,r/46,-turn,()=>at(0,-7,1,reduced ? .5 : time*.42,()=>{
        for(let i=0;i<4;i++){
          c.rotate(tau/4);
          stroke([0,0,40,0],'#5d301f',4);
          box(12,-8,26,9,2,'#fff8d5','#7b431d',1.5);
          for(let j=17;j<37;j+=6)stroke([j,0,j,-7],'#e4b36b',1.6);
        }
        oval(0,0,6,6,'#ffaa21','#643022',2);
        oval(-1,-1,2,2,'#fff4bb');
      }));
    }
    // Keep the entry marker visible even with motion disabled.
    at(70,m.path[0][1],1,0,()=>{
      for(let i=0;i<2;i++){
        const x=i*12+(reduced?0:Math.sin(time*3)*3);
        stroke([x,-8,x+6,0,x,8],'#75238e',7);
        stroke([x,-8,x+6,0,x,8],'#ffdeff',4);
      }
    });
    if(!reduced){
      const ice=m.id==='factory', neon=m.id==='neon';
      // Low-cost atmospheric flakes, glints and fireflies.
      const n=ice?46:18;
      for(let i=0;i<n;i++){
        const t=time+i*37.2;
        const x=(43*i+73*i*i+30*Math.sin(t*.34)+960)%960;
        const y=(358*i+91+(ice?(turn?0:time*21):Math.cos(t*.78)*20))%600;
        const k=.5+.5*Math.sin(i*6.71+t*1.5);
        if(k<.1)continue;
        c.globalAlpha=k*.78;
        oval(ice&&turn?(x+time*21)%960:x,y,k*2+.8,k*2+.8,ice?'#fff':neon?'#72ffff':'#ffffb5');
      }
      c.globalAlpha=1;
      if(m.id==='tropical'||m.id==='meadows'){
        const [x,y,r]=m.props[m.id==='meadows'?2:1];
        at(x,y,r/46,-turn,()=>{
          for(let i=0;i<3;i++){
            const q=(time*.39+i*.33)%1;
            c.globalAlpha=(1-q)*.75;
            oval(0,6,q*30,q*15,null,'#fff',1.6);
          }
        });
      }
      if(ice)for(let i=0;i<2;i++){
        const [x,y,r]=m.props[i];
        at(x,y,r/46,-turn,()=>{
          for(let j=0;j<5;j++){
            const q=(time*.75+j*.2)%1;
            c.globalAlpha=(1-q)*.65;
            oval((i?14:-22)+q*20,-45-q*49,5+q*12,6+q*12,'#edffff');
          }
        });
      }
      if(neon)m.props.forEach(([x,y,r],i)=>{
        const k=Math.sin(time*2.7+i*3.8);
        if(k<=0)return;
        at(x,y,r/38,-turn,()=>{
          c.globalAlpha=k;
          stroke([-7,-46,7,-46],'#fce6ff',2.3);
          stroke([0,-55,0,-37],'#fce6ff',2.3);
        });
      });
      if(m.id==='meadows'||m.id==='tropical'){
        const [x,y,r]=m.props[0];
        const a=time*.87;
        at(x+r*Math.cos(a),y+.7*r*Math.sin(a*1.27),1,-turn+.3*Math.sin(a*4),()=>{
          const k=1.5+Math.abs(Math.sin(time*13))*2.5;
          for(const s of [-1,1])oval(s*k,-8,k,5,'#ffdc43','#77501d',1,-s*.45);
          stroke([0,-9,0,-4],'#6b4d30',2);
        });
      }
    }
    c.restore();
  }
  window.PatchWorlds={paint,animate};
})();

