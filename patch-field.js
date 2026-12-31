/* Presentation is decoupled from the 30 Hz simulation. A view can zoom, pan,
   change orientation or finish a pop animation without changing a replay. */
(() => {
  'use strict';
  const E=SpuddyDefense, tau=Math.PI*2;
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  function dot(c,x,y,r,fill,stroke,width=2) {
    c.beginPath(); c.arc(x,y,r,0,tau);
    if(fill){ c.fillStyle=fill; c.fill(); }
    if(stroke){ c.strokeStyle=stroke; c.lineWidth=width; c.stroke(); }
  }
  function line(c,points,width,color) {
    c.beginPath(); c.lineCap=c.lineJoin='round';
    points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    c.strokeStyle=color; c.lineWidth=width; c.stroke();
  }
  function star(c,x,y,r,color){
    c.beginPath();
    for(let i=0;i<8;i++) {
      const k=i%2?r*.29:r,a=i*tau/8;
      c.lineTo(x+Math.cos(a)*k,y+Math.sin(a)*k);
    }
    c.closePath(); c.fillStyle=color; c.fill();
  }
  function effect(c,f,turn,q,labels) {
    const {x,y,tx,ty,kind,color}=f;
    c.save(); c.globalAlpha=Math.min(1,(1-q)*1.6);
    if(tx==null) {
      const pop=kind==='pop',r=4+Math.sqrt(q)*f.r;
      dot(c,x,y,r,null,color,3*(1-q));
      if(!reduce.matches)for(let i=0;i<(pop?9:5);i++){
        const a=i*2.4+x,d=r*(1+(i%3)*.35);
        star(c,x+Math.cos(a)*d,y+Math.sin(a)*d, (pop?7:4)*(1-q),i%2?color:'#fff9c2');
      }
      if(f.label&&labels){
        c.translate(x,y);c.rotate(-turn);c.font='900 '+(pop?18:14)+'px system-ui';c.textAlign='center';
        c.strokeStyle='#201935';c.lineWidth=4;c.lineJoin='round';c.strokeText(f.label,0,-20-q*25);
        c.fillStyle=pop?'#ffea65':'white';c.fillText(f.label,0,-20-q*25);
      }
    } else if(kind==='arc'||kind==='beam'||kind==='laser'){
      const pts=[[x,y]],len=Math.hypot(tx-x,ty-y)||1;
      if(kind==='arc')for(let i=1;i<8;i++){
        const d=(i%2?1:-1)*(6+4*Math.sin(i+y+Math.floor(q*5)));
        pts.push([x+(tx-x)*i/8+d*(ty-y)/len,y+(ty-y)*i/8-d*(tx-x)/len]);
      }
      pts.push([tx,ty]);
      line(c,pts,15*(1-q),color+'55');line(c,pts,7*(1-q),color);line(c,pts,2.3,'#fff');
      star(c,tx,ty,12*(1-q),'#fff');
    } else if(kind==='frost') {
      const r=f.r*Math.sqrt(q);
      dot(c,tx,ty,r,'#59eaff55','#d1fcff',4);
      for(let i=0;i<8;i++){
        const a=i*tau/8+q*.5;
        star(c,tx+Math.cos(a)*r,ty+Math.sin(a)*r,7,'#f4ffff');
      }
    } else {
      const bomb=['mortar','blast','command'].includes(kind), u=Math.min(1,q*(bomb?2.3:3.5));
      const dx=tx-x, dy=ty-y, height=kind==='mortar'?67:bomb?32:4;
      const at=t=>[x+dx*t+Math.sin(turn)*height*Math.sin(t*Math.PI),y+dy*t-Math.cos(turn)*height*Math.sin(t*Math.PI)];
      if(u<1) {
        const [px,py]=at(u);
        dot(c,x+u*dx+2,y+u*dy+4,bomb?7:4,'#16341e5c');
        line(c,[at(Math.max(0,u-.18)),[px,py]],bomb?7:4,bomb?'#ffbd47':'#fcffb4');
        dot(c,px,py,bomb?8:5,bomb?'#414267':color,bomb?'#ffea8f':'#315324',2);
        dot(c,px-1.6,py-2,1.8,'white');
      } else if(bomb) {
        const r=Math.sqrt((q-1/2.3)*1.76)*f.r;
        dot(c,tx,ty,r,'#ff631b48','#ff972d',6);
        dot(c,tx,ty,r*.85,'#ffd55d63','#fff6a2',3);
        for(let i=0;i<9;i++) {
          const a=i*tau/9;
          star(c,tx+Math.cos(a)*r,ty+Math.sin(a)*r,12*(1-q),'#fff9b9');
        }
      }
    }
    c.restore();
  }
  function range(c,t,valid,clock){
    const st=E.stats(t),color=valid?'#eefffd':'#ff5862';
    c.save();
    dot(c,t.x,t.y,st.range,valid?'#a7fcff38':'#ef263c55','#15355477',5);
    c.setLineDash([13,6]);c.lineDashOffset=-clock*18;
    dot(c,t.x,t.y,st.range,null,color,3);
    if(st.minRange)dot(c,t.x,t.y,st.minRange,'#ae273740','#ffbc7d',2);
    c.setLineDash([]);
    dot(c,t.x,t.y,31,valid?'#ffffbb8a':'#ef415a99',color,4);
    c.restore();
  }
  function create(canvas){
    const c=canvas.getContext('2d',{alpha:false});
    const mapCanvas=document.createElement('canvas');
    let mapKey='',cx=480,cy=300,z=1,turn=0,sx=1,sy=1,w,h,oldTick=-1,after=0;
    let suggestions=[],suggestionKey='',sparks=[];
    function constrain(){
      const halfX=Math.min(480,(turn?h:w)/sx/2),halfY=Math.min(300,(turn?w:h)/sy/2);
      cx=clamp(cx,halfX,960-halfX);cy=clamp(cy,halfY,600-halfY);
    }
    function layout(){
      const b=canvas.getBoundingClientRect();
      w=b.width;h=b.height;
      turn=h>w?Math.PI/2:0;
      const ax=(turn?h:w)/960,ay=(turn?w:h)/600;
      // Small aspect differences fill the screen. Keep circles round on ultrawide devices.
      sx=Math.min(ax,ay*1.075)*z;sy=Math.min(ay,ax*1.075)*z;
      constrain();
      return b;
    }
    function point(x,y) {
      const b=layout(),dx=x-b.left-w/2,dy=y-b.top-h/2;
      return {x:Math.round(cx+(turn?dy:dx)/sx),y:Math.round(cy+(turn?-dx:dy)/sy)};
    }
    function pan(dx,dy) {
      cx-=(turn?dy:dx)/sx;cy-=(turn?-dx:dy)/sy;constrain();
    }
    function zoom(delta,x,y){
      const anchor=x!=null?point(x,y):null;
      z=clamp(z+delta,1,2.75);layout();
      if(anchor){const p=point(x,y);cx+=anchor.x-p.x;cy+=anchor.y-p.y;constrain();}
    }
    function drawHints(game,clock) {
      const key=game.map.id+':'+game.state.towers.map(t=>t.id).join(',');
      if(key!==suggestionKey) {
        suggestionKey=key;suggestions=[];
        for(const [x,y] of game.map.path.slice(1,-1)){
          const offsets=[[64,64],[-64,64],[-64,-64],[64,-64]];
          const pts=offsets.map(([dx,dy])=>({x:x+dx,y:y+dy})).filter(p=>game.canPlace(p.x,p.y));
          for(const p of pts){
            p.score=0;
            for(let d=0;d<game.geometry.length;d+=25){
              const q=E.point(game.geometry,d);
              if(Math.hypot(q.x-p.x,q.y-p.y)<140)p.score++;
            }
          }
          const best=pts.sort((a,b)=>b.score-a.score)[0];
          if(best&&!suggestions.some(p=>Math.hypot(p.x-best.x,p.y-best.y)<112))suggestions.push(best);
          if(suggestions.length===4)break;
        }
      }
      for(const p of suggestions){
        dot(c,p.x,p.y,19+Math.sin(clock*3),'#1958387a','#f7ffe3',2);
        line(c,[[p.x-7,p.y],[p.x+7,p.y]],4,'white');
        line(c,[[p.x,p.y-7],[p.x,p.y+7]],4,'white');
      }
    }
    function render(game,view){
      layout();
      if(!w||!h)return;
      const d=Math.min(devicePixelRatio||1,2), m=game.map,s=game.state;
      if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
        canvas.width=Math.round(w*d); canvas.height=Math.round(h*d);
      }
      const key=m.id+turn;
      if(mapKey!==key){
        mapCanvas.width=1920;mapCanvas.height=1200;
        const bg=mapCanvas.getContext('2d',{alpha:false});bg.scale(2,2);
        PatchWorlds.paint(bg,m,turn);mapKey=key;
      }
      const clock=reduce.matches?0:view.clock;
      c.setTransform(d,0,0,d,0,0);
      c.fillStyle='#0c1d36';c.fillRect(0,0,w,h);
      c.translate(w/2,h/2);c.rotate(turn);c.scale(sx,sy);c.translate(-cx,-cy);
      // Dim reflected scenery to either side of the playable board.
      if((turn?h:w)>960*sx+1||(turn?w:h)>600*sy+1) {
        c.save();c.globalAlpha=.32;
        for(const sign of [-1,1]){
          c.save(); c.translate(sign===1?1920:0,0);c.scale(-1,1);c.drawImage(mapCanvas,0,0,960,600);c.restore();
          c.save(); c.translate(0,sign===1?1200:0);c.scale(1,-1);c.drawImage(mapCanvas,0,0,960,600);c.restore();
        }
        c.restore();
      }
      c.save();c.beginPath();c.rect(0,0,960,600);c.clip();
      c.drawImage(mapCanvas,0,0,960,600);
      PatchWorlds.animate(c,m,turn,clock,reduce.matches);
      if(s.phase==='build'){
        for(let n=92+(clock*70)%165;n<game.geometry.length-77;n+=165){
          const p=E.point(game.geometry,n),b=E.point(game.geometry,n+4);
          c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(b.y-p.y,b.x-p.x));
          line(c,[[-5,-8],[3,0],[-5,8]],7,'#452f3133');line(c,[[-5,-8],[3,0],[-5,8]],4,'#ffffe3bd');c.restore();
        }
      }
      if(view.hints)drawHints(game,clock);
      const focus=view.selected||view.placement;
      if(focus)range(c,focus,!view.placement||game.canPlace(focus.x,focus.y),clock);
      for(const t of s.towers){
        if(t.type!==7)continue;
        const radius=E.stats(t).range,show=t===view.selected;
        if(!show&&!view.placement)continue;
        for(const ally of s.towers){
          if(ally===t||Math.hypot(t.x-ally.x,t.y-ally.y)>=radius)continue;
          line(c,[[t.x,t.y],[ally.x,ally.y]],3,'#ffd446aa');
          dot(c,ally.x,ally.y,29,'#fff69f33','#ffed87',3);
        }
      }
      if(s.freezeUntil>s.tick){
        c.fillStyle='#4bcfff45';c.fillRect(0,0,960,600);
        for(let i=0;i<55;i++)star(c,(i*193+clock*9)%960,(i*73+clock*85)%600,i%4+2,'#f5ffff');
      }
      c.restore();
      if(oldTick!==s.tick){after=0;oldTick=s.tick;}
      if(s.phase!=='wave')after+=view.dt*30;
      for(const t of s.towers){
        const unit=after&&t.flash?{...t,flash:Math.max(0,t.flash-after)}:t;
        drawPatchCrew(c,unit,false,turn,null,clock);
      }
      const bosses=[];
      for(const e of s.enemies){
        if(e.type==='queen'||e.type==='king')bosses.push(e);
        else PatchGloops.draw(c,e,s.tick*E.DT,turn,reduce.matches);
      }
      for(const boss of bosses)PatchGloops.draw(c,boss,s.tick*E.DT,turn,reduce.matches);
      let labels=0;
      for(const f of s.effects) {
        if(f.life<=after||f.kind==='clear')continue;
        const label=f.label&&(f.kind==='pop'||s.effects.length<8)&&labels++<6;
        effect(c,f,turn,(12-f.life+after)/12,label);
      }
      if(view.placement)drawPatchCrew(c,{...view.placement,angle:-turn+.24},true,turn,null,clock);
      if(!reduce.matches){
        for(const p of sparks){
          p.age+=view.dt;const q=p.age/.65;
          if(q>=1)continue;
          c.save();c.translate(p.x,p.y);c.rotate(-turn);c.globalAlpha=1-q;
          dot(c,0,0,24+q*28,null,'#fffbc2',5*(1-q));
          for(let i=0;i<11;i++){
            const a=i*tau/11;
            star(c,Math.cos(a)*(25+30*q),Math.sin(a)*(26+36*q)-22*q,8*(1-q),i%2?'#fff':'#ffda43');
          }
          c.restore();
        }
        sparks=sparks.filter(p=>p.age<.65);
      }
    }
    return {render,point,zoom,pan,get zoomLevel(){return z;},
      nearHint(v){return suggestions.find(p=>Math.hypot(p.x-v.x,p.y-v.y)<=20);},
      reset(){cx=480;cy=300;z=1;oldTick=-1;after=0;sparks=[];suggestionKey='';},
      celebrate(t){if(t&&!reduce.matches)sparks.push({x:t.x,y:t.y,age:0});}};
  }
  window.SpuddyDefenseArt={create};
})();
