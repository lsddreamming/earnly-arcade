/* Spuddy Defense • Gloop cast. Character paths, gradients and gear are baked at first use.
   The simulation owns identities, health, status and timing. No mutation or RNG here. */
(() => {
  'use strict';
  const ink='#231c46', white='#fffef7', gold='#ffd84b', tau=Math.PI*2;
  const cast={
    // World width, portrait half-extent, vertical portrait centre, primary material.
    pip:     [39,43,-7.5, ['#baffff','#32edfc','#1486e7','#2445ab']],
    zip:     [43,51,-1.5, ['#fffec3','#ffea2a','#ff9b00','#cc5012']],
    puff:    [44,45,-2, ['#fff1fa','#ff9bdd','#ed4394','#ad3c99']],
    split:   [46,46,0, ['#ffe4ff','#d992ff','#9044e0','#6434ae']],
    tin:     [43,42,-5.5, ['#e4ffff','#6ddfeb','#3275a6','#1c3763']],
    moss:    [42,45,-7, ['#eeff9a','#a4ee32','#35b646','#087b61']],
    bubble:  [38,43,-4, ['#b5ffff','#5eb6ff','#4465ea','#412c9e']],
    ghost:   [41,44,0, ['#ffffff','#f0f9ff','#bcbeff','#8b80cf']],
    dash:    [45,49,-13, ['#fffc9a','#ffaf22','#fa4928','#bb2136']],
    nest:    [47,48,-9,['#ffddef','#d679ff','#913acb','#551790']],
    chrome:  [48,48,-6, ['#d6faff','#83eedd','#057296','#244e73']],
    phantom: [46,48,-7, ['#f7b5ff','#ae75ff','#6842be','#33246e']],
    king:    [90,57,-11,['#fed3ff','#bf6aff','#782cc5','#462478']],
    queen:   [94,59,-10,['#ffdfd3','#ff719c','#df268b','#8f1367']]
  };
  const cache=new Map();
  function oval(c,x,y,w,h,color,angle=0,border='',weight=3){
    c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);c.fillStyle=color;c.fill();
    if(border){c.strokeStyle=border;c.lineWidth=weight;c.stroke();}
  }
  function stamp(id,blink=false) {
    const key=blink?id+'-blink':id;
    if(cache.has(key))return cache.get(key);
    const boss=id==='king'||id==='queen', side=boss?144:128;
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=side*(boss?2:1.5);
    const c=canvas.getContext('2d'), factor=canvas.width/side;
    c.scale(factor,factor);c.translate(side/2,side/2);
    c.lineCap=c.lineJoin='round';
    const pal=cast[id][3], sides=[-1,1];
    const dot=(x,y,r,color,edge,w)=>oval(c,x,y,r,r,color,0,edge,w);
    function draw(d,fill,stroke=ink,width=3.6){
      const p=new Path2D(d);
      if(fill){c.fillStyle=fill;c.fill(p);}
      if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(p);}
      return p;
    }
    const line=(d,color,w)=>draw(d,null,color,w);
    const mirror=fn=>{for(const s of sides){c.save();c.scale(s,1);fn(s);c.restore();}};
    function stops(g,colors){colors.forEach((k,i)=>g.addColorStop(i/(colors.length-1),k));return g;}
    const shade=(a,b,...colors)=>stops(c.createLinearGradient(0,a,0,b),colors);
    const lamp=(x,y,r,colors)=>stops(c.createRadialGradient(x,y,0,x,y,r),colors);
    const steel=(a,b)=>shade(a,b,'#fff','#d3f1ff','#66a1b6','#354979','#99c4d3');
    const brass=(a,b)=>shade(a,b,'#fff6a4','#ffda30','#ffad13','#ce580c','#ffe96b');
    const hot=(a,b)=>shade(a,b,'#ff8a44','#ff4235','#bb1c44','#8f144a');
    function glint(x,y,w=8){
      oval(c,x,y,w,w*.55,'#ffffffe8',-.57);dot(x+w*1.35,y-w*.58,w*.29,white);
    }
    function jelly(path,colors=pal,r=36) {
      const p=draw(path,lamp(-10,-22,64,colors),ink,4.6);
      c.save();c.clip(p);
      c.lineWidth=9;c.strokeStyle=shade(-30,29,'#ffffffe5','#fffffe14','#fff7dd77');c.stroke(p);
      oval(c,0,-25,r*.86,17,'#ffffff32',-.12);
      oval(c,5,31,r*.64,6,'#fff6d452',-.06);
      c.restore();
    }
    const bun='M-36 8C-36 -17 -21 -33 0 -33S36 -17 36 8C36 27 22 34 0 34S-36 27 -36 8Z';
    function face(mood='joy'){
      const fierce=['angry','grit','royal','queen'].includes(mood);
      for(const s of sides){
        const x=14*s;
        if(mood!=='royal')oval(c,x*1.66,10,7,4.3,'#ff6297cd',s*-.15);
        if(mood==='happy'||blink){
          line('M'+(x-7)+' 3q7 -10 14 0',ink,4.8);
          continue;
        }
        if(fierce){c.save();c.scale(s,1);c.clip(new Path2D('M2 -1Q15 -4 25 -11L27 15L2 15Z'));c.scale(s,1);}
        if(fierce||mood==='peek')oval(c,x,1,10,11,white,s*-.12,ink,1.8);
        oval(c,x-s*1.3,1,6.7,9.6,shade(-8,10,'#211433','#180e31','#563982'),0,ink,1.3);
        dot(x-2-s, -3,3.2,white);dot(x+1,5.4,1.55,'#9de7ff');
        if(fierce)c.restore();
      }
      if(fierce&&!blink)mirror(()=>{
        line('M4 -2Q15 -4 24 -11',ink,4.7);
        if(mood==='queen')line('M19 -7Q26 -6 30 -12',ink,3.5);
      });
      if(mood==='joy'||mood==='angry'||mood==='royal'){
        draw('M-9 12Q0 15 9 12C10 27 -10 27 -9 12Z','#531338',ink,2.6);
        draw('M-6 19Q0 15 6 19Q0 26 -6 19','#ff698a',null);
        if(mood!=='joy')mirror(()=>draw('M4 14L8 13L6 18Z',white,null));
      }else if(mood==='peek') oval(c,0,15,4.7,5.5,ink);
      else if(mood==='grit')draw('M-10 14L10 11Q6 25 -10 18Z',white,ink,2.9);
      else if(mood==='queen')line('M-6 13Q1 20 8 11',ink,3.5);
      else line('M-8 13Q0 22 8 13',ink,3.5);
    }
    function gem(x,y,r,a,b){
      c.save();c.translate(x,y);c.scale(r/10,r/10);
      draw('M0 -12L10 0L0 12L-10 0Z',shade(-12,12,white,a,b),ink,2.4);
      draw('M0 -10L0 0L-8 0Z',white,null);draw('M0 0L8 0L0 10Z',b,null);
      c.restore();
    }
    function leaf(x,y,angle,size=1){
      c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
      draw('M0 1C-13 -5 -15 -20 0 -28C13 -21 14 -6 0 1Z',shade(-26,1,'#f8ff60','#8dee21','#149b44'),ink,3.8);
      line('M0 -2L0 -16','#228741',2.9);c.restore();
    }
    function racer(flame){
      if(flame) {
        draw('M-33 5Q-47 -9 -37 -33L-26 -25Q-25 -47 -6 -57Q-9 -43 8 -32Q20 -32 21 -46Q40 -26 33 2Z',hot(-55,-18));
        draw('M-23 -13L-16 -37L-10 -23L-3 -44L16 -16Z','#fff239',null);
      }else{
        mirror(()=>{
          draw('M22 1Q45 4 48 -23L29 -19L34 -34Q17 -32 10 -18Z',hot(-30,0));
          line('M26 -11L37 -15','#ffba36',3);
        });
      }
      jelly('M-37 6Q-36 -30 -2 -31Q32 -31 37 4Q41 31 0 31T-37 6Z');
      if(flame){
        draw('M-38 -12Q-25 -31 36 -16L37 -6Q-5 -13 -37 0Z',hot(-23,0));
        draw('M-1 -31L-12 -17L-3 -17L-10 -5L8 -21L0 -21L7 -31Z',white,ink,1.8);
      }else{
        glint(-14,-21);
        draw('M-36 -7L-21 -11L0 -8L20 -12L36 -7L34 2L-34 4Z',ink);
        mirror(()=>oval(c,15,0,13.5,13,'#ff9312',0,ink,3));
      }
      c.translate(0,1);face(flame?'angry':'grit');
    }
    function armor(chrome){
      if(chrome)mirror(()=>{
        draw('M18 -20L44 -42Q49 -6 31 1Z',brass(-39,-1));
      });
      else draw('M-10 -28Q-12 -50 14 -43Q18 -33 9 -27Z',hot(-43,-30));
      draw('M-37 -11Q-32 -36 0 -36T37 -11L38 18Q37 32 22 33L-22 33Q-38 32 -38 17Z',steel(-35,32),ink,4.8);
      draw('M-29 3L29 3L29 19Q25 28 0 29Q-25 28 -29 19Z',lamp(-7,12,34,pal),ink,2);
      if(chrome){
        draw('M-37 -24L-9 -33L0 -21L9 -33L37 -24L31 -3L-31 -3Z',steel(-30,1));
        mirror(()=>draw('M18 16L43 5L44 28L30 36L10 29Z',steel(7,34)));
        gem(0,-24,11,'#38feff','#0066da');
      }else{
        draw('M-6 -36L6 -36L7 -6L-7 -6Z',brass(-36,-8),ink,2);
        line('M-23 -23L-15 -28',white,4.5);
      }
      draw('M-39 -14L0 -8L39 -14L39 9L0 14L-39 9Z',shade(-10,14,'#10182c','#303564','#131539'));
      for(const s of sides){
        dot(s*34,-2,4,gold,ink,1.6);dot(34*s-1,-3,1.5,white);
        oval(c,15*s,0,8,blink?1.2:4.6,chrome?'#42fff9':'#ffbf35',-.34*s);
        if(!blink)oval(c,s*14,-1,5,1.7,white,-s*.33);
      }
      if(chrome)for(const x of [-7,0,7])line('M'+x+' 19v6',ink,3);
      else line('M-7 23Q0 18 7 23',ink,3.4);
    }
    function spook(plum){
      if(plum)mirror(()=>{
        draw('M9 -28Q38 -27 44 -47Q50 -12 27 -9Z',shade(-44,-14,'#ffd37b','#a046df','#30135a'));
      });
      jelly('M-36 8Q-39 -33 -3 -36Q33 -40 35 -3Q37 15 41 27Q33 35 24 26Q13 43 1 29Q-13 43 -25 27Q-37 35 -40 28Z');
      draw('M-30 0Q-28 -22 0 -16Q28 -22 30 0C28 19 7 8 0 15C-7 8 -28 19 -30 0Z',shade(-13,13,'#180c39','#462775','#6e56ad'),ink,2.7);
      for(const s of sides){
        oval(c,s*14,-1,6.2,blink?1:8.4,plum?'#ffe136':'#76fffb',-s*.43);
        if(!blink)dot(s*14-1,-3,3,white);
        oval(c,s*29,19,7,10,pal[1],s*.68,ink,2.5);
      }
      if(plum){gem(0,-23,9,'#ff69c8','#be1e5c');line('M-7 18Q4 27 9 14',ink,3);}
      else{glint(-16,-24);oval(c,0,19,4.4,5.2,ink);}
    }
    function royal(queen){
      const primary=queen?'#28f9ff':'#fa387b', dark=queen?'#0161be':'#940731';
      mirror(()=>{
        draw('M8 -4Q31 -6 43 -24Q44 -10 50 -4L44 3L54 28Q40 40 11 37Z',shade(-20,42,queen?'#ffaaf7':'#ff8245',queen?'#bd2784':'#d91f43','#670d49'));
        line('M25 34L45 29',gold,3);
        if(queen){
          for(let i=0;i<3;i++)oval(c,37+i*3,-13+i*10,7,15,shade(-18,17,white,'#ff83ac'),.58+i*.28,ink,2.2);
        } else for(let i=0;i<5;i++)dot(35+Math.sin(i)*3,-14+i*10,6,white,ink,2);
      });
      jelly(queen?bun:'M-38 9Q-36 -30 0 -30Q36 -30 38 9Q44 33 0 34Q-44 33 -38 9Z');
      c.save();c.translate(0,queen?1:3);face(queen?'queen':'royal');c.restore();
      if(queen){
        mirror(()=>{
          draw('M0 -22Q-24 3 -31 -6Q-43 -35 -7 -34Z',shade(-34,-5,'#fff38f','#ffa21a','#bc5213'),ink,2.5);
          gem(34,10,6.8,primary,dark);
          dot(27,31,5,white,ink,1.6);
          dot(16,34,5,white,ink,1.6);
        });gem(0,35,9,primary,dark);
      }else{
        mirror(()=>draw('M0 14C15 3 18 28 31 12Q31 31 5 21Z',shade(10,21,'#ffe587','#bc6412'),ink,2.3));
      }
      c.save();c.translate(queen?0:-4,-23);c.rotate(queen?0:-.12);
      draw('M-25 2L-32 -26L-15 -17L0 -41L15 -17L32 -26L25 2Z',brass(-40,1),ink,3.7);
      draw('M-28 -7Q0 -13 28 -7L27 2Q0 -2 -27 2Z',brass(-11,2),ink,2.5);
      for(const s of sides){dot(31*s,-27,4.3,gold,ink,2.6);dot(18*s,-5,3,white,ink,1.3);}
      gem(0,-12,queen?12:10,primary,dark);
      c.restore();
    }
    switch(id){
      case 'pip':
        jelly('M-35 8Q-33 -14 -15 -19Q-2 -22 1 -34Q11 -26 15 -20Q34 -13 36 8Q39 32 0 32Q-39 32 -35 8Z');
        leaf(-1,-23,-.84,.82);leaf(0,-24,.48,.95);
        glint(-21,-10,6);c.translate(0,2);face();break;
      case 'zip':case 'dash':racer(id==='dash');break;
      case 'tin':case 'chrome':armor(id==='chrome');break;
      case 'ghost':case 'phantom':spook(id==='phantom');break;
      case 'queen':case 'king':royal(id==='queen');break;
      case 'puff':
        jelly('M-39 2Q-46 -17 -27 -21Q-24 -39 -8 -34Q6 -49 18 -31Q40 -32 34 -14Q49 -2 37 10Q41 31 21 29Q11 42 -2 33Q-23 41 -28 28Q-45 23 -39 2Z');
        line('M-12 -21C0 -7 19 -23 6 -30Q-2 -32 -3 -25','#d43787',3.7);
        glint(-22,-25);face('happy');break;
      case 'split':
        for(const s of sides){
          c.save();c.translate(s*15,-s*5);c.rotate(s*.14);c.scale(.8,.8);
          jelly(bun,s===1?pal:['#ffeaff','#ee9aff','#bd4ae4','#8425b7']);glint(-14,-21);
          c.translate(s*4,0);c.scale(.87,.94);face(s===1?'joy':'happy');c.restore();
        }break;
      case 'moss':
        jelly(bun);mirror(()=>leaf(7,-19,1.1,1.12));leaf(0,-18,-.25,1.12);
        dot(13,-22,8,hot(-30,-12),ink,2.7);dot(10,-25,3,white);
        face('peek');draw('M-8 13Q2 15 9 12L6 21Q-7 28 -8 13Z',ink);
        draw('M0 18L6 16Q7 30 0 27Z','#ff7a7d',ink,2);break;
      case 'bubble':
        jelly(bun);face('peek');glint(-14,-22);
        for(const [x,y,r] of [[23,-28,10],[-26,-36,7],[4,-40,4],[-31,23,7]]){
          dot(x,y,r,lamp(x-2,y-3,r*1.5,['#fff','#74fcff','#5863df']),ink,2.4);dot(x-r*.32,y-r*.34,r*.33,white);
        }break;
      case 'nest':
        jelly(bun);face('grit');
        for(const [x,y,k] of [[0,-36,1.1],[-23,-27,.95],[23,-27,.95]]){
          c.save();c.translate(x,y);c.scale(k,k);dot(0,0,15,lamp(-4,-4,22,['#fff2e0','#ffac2f','#e04d22']),ink);
          dot(-5,0,2.7,ink);dot(5,0,2.7,ink);glint(-4,-8,4);c.restore();
        }
        draw('M-38 -23L-24 -16L-12 -24L1 -15L14 -24L23 -15L38 -23L33 -10Q0 -17 -34 -9Z',shade(-26,-10,'#fff8e0','#faa5ca'),ink,2.6);break;
    }
    const result={canvas,side};cache.set(key,result);return result;
  }
  function portrait(c,id,x,y,size,blink=false){
    const meta=cast[id];if(!meta)return;
    const art=stamp(id,blink), k=size/(2*meta[1]), w=art.side*k;
    c.drawImage(art.canvas,x-w*.5,y-w*.5-meta[2]*k,w,w);
  }
  function glow(color){
    if(cache.has(color))return cache.get(color);
    const img=document.createElement('canvas');img.width=img.height=144;
    const c=img.getContext('2d'), g=c.createRadialGradient(72,72,0,72,72,72);
    g.addColorStop(0,color+'00');g.addColorStop(.53,color+'18');
    g.addColorStop(.76,color+'aa');g.addColorStop(1,color+'00');
    oval(c,72,72,72,72,g);cache.set(color,img);return img;
  }
  function halo(c,r,color,angle){
    const w=r*2.65;
    c.drawImage(glow(color),-w/2,-w/2,w,w);
    c.lineWidth=2;c.strokeStyle=color;c.beginPath();c.arc(0,0,r,0,tau);c.stroke();
    c.strokeStyle=white;c.lineWidth=3;c.beginPath();c.arc(0,0,r,angle,angle+.7);c.stroke();
    c.beginPath();c.arc(0,0,r,angle+2.7,angle+3);c.stroke();
  }
  function vitality(c,e,r,boss){
    const hp=Math.max(0,Math.min(1,e.hp/e.maxHp));
    const w=boss?78:r*1.6,h=boss?6:3.6,x=-w*.5,y=-r-(boss?10:6);
    c.fillStyle='#251b40';c.fillRect(x-1.6,y-1.6,w+3.2,h+3.2);
    c.fillStyle=boss?'#fa594d':hp<.25?'#ff674d':'#69f674';c.fillRect(x,y,w*hp,h);
    c.fillStyle='#ffffff70';c.fillRect(x,y,w*hp,h*.38);
    if(boss){
      c.fillStyle=ink;c.fillRect(x+w*.33,y,2,h);c.fillRect(x+w*.67,y,2,h);
      if(e.shield>0){
        c.fillRect(x-1.6,y+h,w+3.2,6);
        c.fillStyle='#48f2ff';c.fillRect(x,y+h+1,w*Math.min(1,e.shield/(e.maxHp*.12)),3);
      }
    }
  }
  function draw(c,e,time,turn=0,reduced=false){
    const id=e.type, meta=cast[id];if(!meta)return;
    const r=meta[0]/2,boss=id==='queen'||id==='king',stealth=id==='ghost'||id==='phantom';
    const floating=stealth||id==='bubble'||id==='queen',metal=id==='tin'||id==='chrome';
    const tick=Math.round(time/(window.SpuddyDefense?.DT||1/30));
    const cloaked=stealth&&!(e.revealedUntil>=tick), chilled=e.slow<1;
    const enraged=e.stage===2||(id==='dash'&&e.hp<e.maxHp*.5);
    const phase=(e.id||0)*1.71, pace=chilled?3:enraged?15:floating?4:boss||metal?5:id==='zip'?13:9;
    const swing=reduced?0:Math.sin(time*pace+phase),bounce=floating?swing:Math.abs(swing);
    const hit=reduced?0:Math.max(0,Math.min(1,1-(tick-(e.hitTick??-999))/5)),bob=bounce*(boss||floating?3:metal?1:2.6);
    const squash=1+(reduced||metal ? 0 : (floating ? -bounce*.28 : .5-bounce)*(boss ? .06 : .13))+hit*.11;
    c.save();c.translate(e.x,e.y);c.rotate(-turn);
    oval(c,1,r*.7+2,r*.86,r*.36,'#1b133432');
    oval(c,0,r*.68,r*(floating ? .42 : .62),r*.25,'#1c163842');
    c.translate(0,-bob-2);
    if(enraged||boss){
      const size=r*(2.65+swing*.09);
      c.drawImage(glow(enraged?'#ff5c27':e.stage===1?'#5cf4ff':'#ffd842'),-size/2,-size/2,size,size);
    }
    c.save();
    if(cloaked)c.globalAlpha*=.69;
    c.rotate(swing*(boss||metal ? .03 : .067));
    c.scale(squash,1/squash);
    portrait(c,id,0,0,meta[0],!reduced&&(time+phase)%3.55<.095);
    if(hit>0)oval(c,0,0,r*.8,r*.74,'rgba(255,255,240,'+hit*.33+')');
    c.restore();
    const spin=reduced?0:time*2.7+phase;
    if(e.shield>0)halo(c,r+3,'#56e8ff',spin);
    if(chilled){
      c.beginPath();c.arc(0,0,r+1,.06,Math.PI-.06);c.strokeStyle='#28bfff';c.lineWidth=4;c.stroke();
      c.lineWidth=2;c.strokeStyle='#e9ffff';c.stroke();
      for(let i=0;i<3;i++)oval(c,(i-1)*r*.64,r*(i===1?1:.82),2.4,4.5,white,.5-i*.5,'#26beff',1.6);
    }
    if((id==='moss'||id==='phantom')&&e.hp<e.maxHp&&tick-e.hitTick>75){
      const x=r*.86,y=-r*.38-(reduced?0:((time+phase)%1)*7);
      c.fillStyle='#0f573b';c.fillRect(x-7,y-3,14,6);c.fillRect(x-3,y-7,6,14);
      c.fillStyle='#99ff62';c.fillRect(x-6,y-1.7,12,3.4);c.fillRect(x-1.7,y-6,3.4,12);
    }
    if(boss||e.hp<e.maxHp)vitality(c,e,r,boss);
    c.restore();
  }
  window.PatchGloops={draw,portrait};
})();
