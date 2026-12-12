/* Dimensional night-market scenery, cleaver artwork and synthesized slicing audio. */
(() => {
  'use strict';
  // Bake the complete 2.5D station once so gameplay frames only blit one image.
  const backdrop=document.createElement('canvas');backdrop.width=720;backdrop.height=1080;
  const c=backdrop.getContext('2d');c.scale(2,2);
  const sky=c.createLinearGradient(0,0,360,540);sky.addColorStop(0,'#111a38');sky.addColorStop(.42,'#091329');sky.addColorStop(1,'#020812');c.fillStyle=sky;c.fillRect(0,0,360,540);
  for(const [x,y,color,r] of [[45,150,'#24dce944',230],[322,210,'#ff6daa30',210],[180,420,'#ffb45b16',250]]){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'#00000000');c.fillStyle=g;c.fillRect(0,0,360,540);}
  // Distant market silhouettes and window light create a real place behind the station.
  c.fillStyle='#050a18';
  for(const [x,w,h] of [[0,55,112],[48,42,76],[86,64,130],[145,46,92],[187,68,145],[250,44,96],[290,70,126]])c.fillRect(x,166-h,w,h);
  c.fillStyle='#ffd58b55';
  for(let x=12;x<350;x+=24)for(let y=58;y<154;y+=22)if((x+y)%3<1)c.fillRect(x,y,5,8);
  // Canopy, hanging bulbs and structural posts.
  const canopy=c.createLinearGradient(0,0,0,82);canopy.addColorStop(0,'#263e63');canopy.addColorStop(.55,'#12223f');canopy.addColorStop(1,'#071126');c.fillStyle=canopy;c.beginPath();c.moveTo(0,0);c.lineTo(360,0);c.lineTo(338,78);c.lineTo(22,78);c.closePath();c.fill();
  c.strokeStyle='#75f3f2';c.lineWidth=2;c.shadowColor='#38e7ed';c.shadowBlur=14;c.beginPath();c.moveTo(18,78);c.lineTo(28,24);c.lineTo(332,24);c.lineTo(342,78);c.stroke();c.shadowBlur=0;
  c.textAlign='center';c.fillStyle='#eaffff';c.font='900 16px system-ui';c.fillText('N E O N  S L I C E',180,47);
  c.fillStyle='#ffc981';c.font='700 7px system-ui';c.fillText('NIGHT MARKET CUTTING STATION',180,63);
  c.strokeStyle='#33465f';c.lineWidth=2;c.beginPath();c.moveTo(16,87);c.quadraticCurveTo(180,115,344,87);c.stroke();
  for(let x=18;x<350;x+=28){const y=87+26*(x/360)*(1-x/360);c.fillStyle='#ffe0a2';c.shadowColor='#ffb450';c.shadowBlur=9;c.beginPath();c.arc(x,y,2.3,0,7);c.fill();}c.shadowBlur=0;
  const post=c.createLinearGradient(0,0,18,0);post.addColorStop(0,'#07101e');post.addColorStop(.45,'#50718a');post.addColorStop(.62,'#a8d5df');post.addColorStop(1,'#101d2c');c.fillStyle=post;c.fillRect(8,76,16,430);c.fillRect(336,76,16,430);
  c.fillStyle='#5ef2ee';c.fillRect(21,88,2,400);c.fillRect(337,88,2,400);
  // Back prep wall, inset shelves and utensils.
  const wall=c.createLinearGradient(0,118,0,350);wall.addColorStop(0,'#182a45');wall.addColorStop(1,'#081421');c.fillStyle=wall;c.beginPath();c.moveTo(24,88);c.lineTo(336,88);c.lineTo(316,352);c.lineTo(44,352);c.closePath();c.fill();
  c.strokeStyle='#6584a122';c.lineWidth=1;
  for(let y=115;y<350;y+=29){c.beginPath();c.moveTo(30,y);c.lineTo(330,y);c.stroke();}
  for(let x=45;x<330;x+=45){c.beginPath();c.moveTo(x,96);c.lineTo(x-10,349);c.stroke();}
  c.fillStyle='#09101d';c.fillRect(50,118,92,48);c.fillRect(218,118,92,48);
  c.strokeStyle='#4f7792';c.strokeRect(50,118,92,48);c.strokeRect(218,118,92,48);
  c.fillStyle='#75f3f2';c.font='800 8px system-ui';c.textAlign='left';c.fillText('ORDER 01',58,133);c.fillText('FRESH PREP',226,133);
  c.fillStyle='#ffcf87';c.fillRect(58,144,60,3);c.fillStyle='#82a3bc';c.fillRect(58,152,42,2);c.fillRect(226,144,68,3);c.fillRect(226,152,48,2);
  // Perspective counter and inset cutting board.
  const counter=c.createLinearGradient(0,332,0,540);counter.addColorStop(0,'#55758b');counter.addColorStop(.08,'#263e52');counter.addColorStop(.52,'#0e1f30');counter.addColorStop(1,'#050b14');c.fillStyle=counter;c.beginPath();c.moveTo(43,332);c.lineTo(317,332);c.lineTo(360,540);c.lineTo(0,540);c.closePath();c.fill();
  c.strokeStyle='#9ce8ee';c.lineWidth=1;c.beginPath();c.moveTo(43,332);c.lineTo(317,332);c.lineTo(360,540);c.lineTo(0,540);c.closePath();c.stroke();
  const board=c.createLinearGradient(0,355,0,520);board.addColorStop(0,'#314c62');board.addColorStop(.45,'#162d40');board.addColorStop(1,'#091725');c.fillStyle=board;c.beginPath();c.moveTo(67,354);c.lineTo(293,354);c.lineTo(329,514);c.lineTo(31,514);c.closePath();c.fill();
  c.strokeStyle='#67e8e4';c.lineWidth=2;c.shadowColor='#42dedb';c.shadowBlur=10;c.stroke();c.shadowBlur=0;
  // Board grooves and a bright front bevel sell depth without moving the hit plane.
  c.strokeStyle='#9dd4df20';c.lineWidth=1;
  for(let y=378;y<500;y+=20){const inset=(y-354)*.11;c.beginPath();c.moveTo(66-inset,y);c.lineTo(294+inset,y);c.stroke();}
  c.fillStyle='#7dece8';c.beginPath();c.moveTo(31,514);c.lineTo(329,514);c.lineTo(324,522);c.lineTo(36,522);c.closePath();c.fill();
  c.fillStyle='#0a1725';c.beginPath();c.moveTo(36,522);c.lineTo(324,522);c.lineTo(312,540);c.lineTo(48,540);c.closePath();c.fill();
  function background(ctx){ctx.drawImage(backdrop,0,0,360,540);}
  function spatula(ctx,p,angle){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(angle);ctx.scale(.74,.74);
    ctx.shadowColor='#000b';ctx.shadowBlur=8;ctx.shadowOffsetY=5;ctx.fillStyle='#06111c';ctx.beginPath();ctx.roundRect(-34,-6,27,13,5);ctx.fill();ctx.shadowBlur=0;ctx.shadowOffsetY=0;
    const steel=ctx.createLinearGradient(-8,-12,31,12);steel.addColorStop(0,'#ffffff');steel.addColorStop(.22,'#bfefff');steel.addColorStop(.52,'#557e97');steel.addColorStop(.72,'#e9ffff');steel.addColorStop(1,'#36566d');ctx.fillStyle=steel;
    ctx.beginPath();ctx.moveTo(-8,-10);ctx.lineTo(30,-8);ctx.lineTo(25,10);ctx.lineTo(-8,8);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#efffff';ctx.lineWidth=1.2;ctx.stroke();ctx.strokeStyle='#71e8ec';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-6,7);ctx.lineTo(24,9);ctx.stroke();
    ctx.fillStyle='#142c42';ctx.beginPath();ctx.roundRect(-35,-6,29,12,5);ctx.fill();ctx.strokeStyle='#7098ae';ctx.stroke();
    for(const x of [-27,-17]){ctx.fillStyle='#bce8ef';ctx.beginPath();ctx.arc(x,0,1.6,0,7);ctx.fill();}
    ctx.restore();}
  function shadow(ctx,o){
    const r=o.r||25,depth=Math.max(.45,Math.min(1,(o.y+80)/620));
    ctx.save();ctx.translate(o.x+5,o.y+r*.82);ctx.scale(1,.28);ctx.globalAlpha=.18+.2*depth;ctx.fillStyle='#000';ctx.beginPath();ctx.ellipse(0,0,r*.9,r*.9,0,0,7);ctx.fill();ctx.globalAlpha=.16;ctx.fillStyle='#5ae7ed';ctx.beginPath();ctx.ellipse(-r*.16,-2,r*.46,r*.38,0,0,7);ctx.fill();ctx.restore();
  }
  function fragment(ctx,e,calm,color){
    const x=calm?e.stillX:e.x,y=calm?e.stillY:e.y,size=e.size||3,angle=calm?0:Math.atan2(e.vy,e.vx);
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.fillStyle='#07111d';ctx.beginPath();ctx.moveTo(-size*.2,size);ctx.lineTo(size*1.35,0);ctx.lineTo(-size*.25,-size);ctx.closePath();ctx.fill();
    ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(-size,0);ctx.lineTo(size*.75,-size*.72);ctx.lineTo(size*1.15,size*.18);ctx.lineTo(-size*.35,size*.78);ctx.closePath();ctx.fill();
    ctx.globalAlpha=.65;ctx.strokeStyle='#fff7d2';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(-size*.35,-size*.1);ctx.lineTo(size*.65,-size*.48);ctx.stroke();ctx.restore();
  }
  let audio=null,lastSwipe=-Infinity,lastHit=-Infinity,noise=null,voice=0;
  function unlock(){try{if(!audio){const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;audio=new Audio();noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.18),audio.sampleRate);const data=noise.getChannelData(0);let seed=173;for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=seed/2147483648-1;}}if(audio.state==='suspended')audio.resume().catch(()=>{});}catch{audio=null;}}
  function sound(hit){
    if(!audio||audio.state!=='running')return;
    const t=audio.currentTime;
    // Give contact its own cooldown so a preceding air swipe cannot swallow it.
    if(hit){if(t-lastHit<.085)return;lastHit=t;}else{if(t-Math.max(lastSwipe,lastHit)<.14)return;lastSwipe=t;}
    const pitch=[1,1.06,.97,1.03][voice++%4];
    const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
    source.buffer=noise;filter.type='bandpass';filter.Q.value=1.8;
    filter.frequency.setValueAtTime(1600*pitch,t);filter.frequency.exponentialRampToValueAtTime(7200*pitch,t+.025);filter.frequency.exponentialRampToValueAtTime(2100*pitch,t+.16);
    gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(hit?.065:.04,t+.006);gain.gain.exponentialRampToValueAtTime(.0001,t+.17);
    source.connect(filter).connect(gain).connect(audio.destination);source.start(t);source.stop(t+.18);
    source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
    // Inharmonic steel resonances: a bright blade "shing", not a pitched beep.
    const partials=hit?[[2300,.038,.22],[3670,.018,.15],[5910,.009,.09]]:[[3100,.014,.16],[4960,.006,.10]];
    for(const [frequency,level,decay] of partials){
      const ring=audio.createOscillator(),volume=audio.createGain();ring.type='sine';
      ring.frequency.setValueAtTime(frequency*pitch*1.12,t);ring.frequency.exponentialRampToValueAtTime(frequency*pitch,t+.035);
      volume.gain.setValueAtTime(.0001,t);volume.gain.exponentialRampToValueAtTime(level,t+.003);volume.gain.exponentialRampToValueAtTime(.0001,t+decay);
      ring.connect(volume).connect(audio.destination);ring.start(t);ring.stop(t+decay);
      ring.onended=()=>{ring.disconnect();volume.disconnect();};
    }
  }
  let lastWarning=-Infinity;
  function warning(){
    if(!audio||audio.state!=='running'||audio.currentTime-lastWarning<.8)return;
    const t=lastWarning=audio.currentTime;
    // A brief low double tick stands apart from the high steel slicing sound.
    for(const offset of [0,.11]){const tone=audio.createOscillator(),gain=audio.createGain();tone.type='triangle';tone.frequency.setValueAtTime(440,t+offset);tone.frequency.exponentialRampToValueAtTime(220,t+offset+.065);gain.gain.setValueAtTime(.0001,t+offset);gain.gain.exponentialRampToValueAtTime(.045,t+offset+.005);gain.gain.exponentialRampToValueAtTime(.0001,t+offset+.075);tone.connect(gain).connect(audio.destination);tone.start(t+offset);tone.stop(t+offset+.08);tone.onended=()=>{tone.disconnect();gain.disconnect();};}
  }
  // A short service-bell chord rewards a completed swipe, not every hit.
  function combo(hits){
    if(!audio||audio.state!=='running')return;
    const t=audio.currentTime,base=hits>=5?880:660;
    for(const [ratio,offset] of [[1,0],[1.25,.055],[1.5,.11]]){
      const tone=audio.createOscillator(),gain=audio.createGain();
      tone.type='sine';tone.frequency.value=base*ratio;
      gain.gain.setValueAtTime(.0001,t+offset);
      gain.gain.exponentialRampToValueAtTime(.035,t+offset+.008);
      gain.gain.exponentialRampToValueAtTime(.0001,t+offset+.24);
      tone.connect(gain).connect(audio.destination);tone.start(t+offset);tone.stop(t+offset+.25);
      tone.onended=()=>{tone.disconnect();gain.disconnect();};
    }
  }
  window.NeonSlicePresentation={sceneVersion:'night-market-3d-v1',background,spatula,shadow,fragment,unlock,sound,warning,combo};
})();
