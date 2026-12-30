/* Spuddy Defense • all eight crews share a pivot at the tower's world position.
   Bake the platform, operator and weapon separately. Only the weapon turns. */
(() => {
  'use strict';
  const ink = '#342039', leather = '#653627', shadow = '#2c19356b', white = '#fffceb';
  const gold = ['#fffda5','#ffc32d','#a44414'];
  const metal = ['#f7ffff','#93aabf','#39405e'];
  const blue = ['#edffff','#42dffc','#2856a6'];
  const paint = [
    ['#efff91','#8edb24','#2e681d'], ['#fff289','#ff841e','#972920'],
    ['#ecffff','#62d9ff','#2960bb'], ['#ffc8fb','#fa3581','#7a1657'],
    ['#ffdeff','#bf54ff','#462098'], ['#fffca9','#ffb924','#b13913'],
    ['#e3f18a','#82a549','#354f35'], ['#a6ffff','#2671d8','#253066']
  ];
  const layers = new Map();
  const TAU = Math.PI*2;

  function stamp(c,key,x,y,w,h,painter,type,tier) {
    let canvas = layers.get(key);
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.width = w*3;
      canvas.height = h*3;
      const g = canvas.getContext('2d');
      g.scale(3,3); g.translate(-x,-y);
      g.lineJoin = g.lineCap = 'round';
      painter(g,type,tier);
      layers.set(key,canvas);
    }
    c.drawImage(canvas,x,y,w,h);
  }

  function shades(gradient,colors) {
    colors.forEach((v,i) => gradient.addColorStop(i/(colors.length-1),v));
    return gradient;
  }
  function strip(c,top,bottom,colors) {
    return shades(c.createLinearGradient(0,top,0,bottom),colors);
  }
  function gloss(c,x,y,r,colors) {
    return shades(c.createRadialGradient(x-r*.35,y-r*.45,0,x,y,r),colors);
  }
  function fill(c,color,edge,width) {
    if (color) { c.fillStyle = color; c.fill(); }
    if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke(); }
  }
  function oval(c,x,y,w,h,color,edge,width=1.4) {
    c.beginPath(); c.ellipse(x,y,w,h,0,0,TAU); fill(c,color,edge,width);
  }
  function orb(c,x,y,r,palette,edge=ink,width=1.2) {
    oval(c,x,y,r,r,gloss(c,x,y,r,palette),edge,width);
  }
  function poly(c,points,color,edge,width=1.4) {
    c.beginPath(); c.moveTo(points[0],points[1]);
    for (let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
    if (color) c.closePath();
    fill(c,color,edge,width);
  }
  function bar(c,x,y,w,h,colors,edge=ink,width=1.2,r=1.8) {
    const radius = Math.min(w/2,h/2,r);
    c.beginPath();
    c.moveTo(x+radius,y); c.arcTo(x+w,y,x+w,y+h,radius);
    c.arcTo(x+w,y+h,x,y+h,radius); c.arcTo(x,y+h,x,y,radius);
    c.arcTo(x,y,x+w,y,radius);
    fill(c,Array.isArray(colors)?strip(c,y,y+h,colors):colors,edge,width);
  }
  function gem(c,x,y,r,colors) {
    poly(c,[x,y-1.35*r,x+r,y,x,y+1.35*r,x-r,y],strip(c,y-r,y+r,colors),ink,1);
    poly(c,[x,y-r,x+.55*r,y,x,y+.4*r,x-.6*r,y],white);
  }

  function platform(c,t,b) {
    const p=paint[t], rim=b===3?blue:b===2?gold:metal;
    // Contact and lifted shadow.
    oval(c,2,12,25,14,shadow);
    oval(c,0,12,23,13,'#25162974');
    switch(t) {
      case 0:
        for (const s of [-1,1]) {
          c.save(); c.scale(s,1);
          poly(c,[12,13,13,-3,23,-7,20,3,27,1,25,10,18,16],strip(c,-5,13,p),ink);
          c.restore();
        }
        break;
      case 2: case 4:
        for (const s of [-1,1]) {
          c.save(); c.scale(s,1);
          poly(c,[10,14,14,-5,18,-12,22,4,26,0,23,13],strip(c,-8,13,p),ink);
          poly(c,[18,-9,18,6,15,-4],white);
          c.restore();
        }
        break;
      case 3: case 7:
        poly(c,[-25,2,-15,-5,15,-5,25,2,23,14,13,20,-13,20,-23,14],strip(c,-5,20,p),ink,2);
        break;
      case 1: case 5: case 6:
        for (const s of [-1,1]) {
          bar(c,s*18-6,-5,12,23,t===6?['#7e8772','#2f3742']:p,ink,1.6,4);
          for (let i=0;i<4;i++) bar(c,s*18-6,-3+i*5,12,4,t===5?gold:metal,ink,1);
        }
        break;
    }
    const rock=t===0?['#ecb65b','#a45221','#62353b']:['#7591a5','#475367','#28223e'];
    oval(c,0,11,21,12,strip(c,10,22,rock),ink,1.8);
    oval(c,0,7,21,12,strip(c,10,19,p),ink,1.6);
    oval(c,0,5,21,12,strip(c,-6,17,rim),ink);
    oval(c,0,5,18,9.5,strip(c,7,15,p),ink,1);
    oval(c,0,5,14,7,'#27113585');
    for (const s of [-1,1]) {
      orb(c,s*15,13,1.8,rim);
      if (b>0) {
        c.save(); c.scale(s,1);
        poly(c,[14,16,18,9,20,1-b*3,23,-b*4,24,9,20,17],strip(c,0,14,blue),ink);
        if (b===3) poly(c,[20,12,26,4,26,12,21,15],strip(c,6,15,gold),ink);
        c.restore();
      }
    }
    if(t===0) {
      for (const s of [-1,1]) {
        c.save(); c.scale(s,1);
        c.beginPath(); c.moveTo(0,20); c.quadraticCurveTo(5,9,14,15);
        c.quadraticCurveTo(7,23,0,20);
        fill(c,strip(c,13,21,p),ink,1.2);
        poly(c,[1,19,9,16],null,p[0],.8);
        c.restore();
      }
    }
    if(t===7) gem(c,0,18,4,gold);
    else if(t===4||t===5) poly(c,[0,14,6,14,2,17,6,17,-4,24,-1,19,-6,19],gold[1],ink);
    else if(t!==0) poly(c,[-7,16,0,18,7,16,4,20,0,21,-4,20],strip(c,16,21,rim),ink,1);
  }

  function goggles(c) {
    bar(c,-14,-11,28,5,['#bd7436','#673428'],ink,1.3);
    for (const x of [-5.5,6.5]) {
      oval(c,x,-8.5,6,5.4,strip(c,-14,-3,metal),ink,1.25);
      oval(c,x,-8.5,4.3,3.8,strip(c,-13,-5,['#122c5d','#009dcb','#c2fbff']),ink,.85);
      poly(c,[x-2,-11,x+1,-6],null,'#ffffffa6',1.8);
    }
  }

  function operator(c,t,blink) {
    const p=paint[t], red=['#ffcc68','#fa3943','#921d33'];
    // Back-worn equipment and boots.
    if (t===0||t===4) {
      bar(c,-19,-9,10,20,p,ink,1.5,5);
      bar(c,-17,-11,6,3,metal);
      bar(c,-19,4,10,4,gold);
    }
    if(t===5) poly(c,[-10,-9,-20,-13,-24,-7,-17,-6,-22,0,-15,-1],strip(c,-13,0,red),ink);
    if(t===7) {
      poly(c,[-14,-4,-21,13,19,13,13,-5],strip(c,0,13,red),ink,1.8);
      for(const x of [-14,14]) oval(c,x,4,5.8,4,strip(c,0,8,gold),ink);
    }
    for(const x of [-8,8]) oval(c,x,12,6,4,gloss(c,x,12,5,['#c98042','#864326','#422432']),ink);
    // The pear shape, rim light and tiny skin dimples echo the title character.
    c.beginPath();
    c.moveTo(0,-17); c.bezierCurveTo(12,-17,17,-4,15,5);
    c.bezierCurveTo(13,16,-10,16,-14,7); c.bezierCurveTo(-19,-3,-11,-17,0,-17);
    fill(c,gloss(c,0,-1,17,['#fff3ab','#ffcf64','#f59b30','#a54416']),ink,1.9);
    for(const [x,y,r] of [[-11,6,1.1],[-7,8,.7],[-12,-1,.65],[7,7,.7],[10,6,.45]]) {
      oval(c,x,y+.5,r,r*.8,'#ffdc75'); oval(c,x,y,r,r*.8,'#c06a287d');
    }
    oval(c,-1,-6,14,4,'#a44b222f');
    for (const x of [-7.8,11]) oval(c,x,3,2.6,1.65,'#f56038a1');
    if(t===2||t===7) {
      c.beginPath(); c.moveTo(-15,5); c.quadraticCurveTo(-1,13,14,5);
      c.quadraticCurveTo(14,18,-11,13); c.closePath();
      fill(c,strip(c,6,14,t===2?blue:red),ink,1);
    }
    if(t!==3) {
      for(const x of [-3.8,8]) {
        if (blink) {
          poly(c,[x-2,1,x,-.2,x+2,1],null,ink,1.55);
          continue;
        }
        oval(c,x,.1,2.15,3.1,strip(c,-1,3,['#180f24','#452323']),ink,.7);
        oval(c,x-.65,-1,.87,.96,white);
        if(t!==2) poly(c,[x-2.8,-4.5-(x<0?1:-1),x+2.4,-4.5+(x<0?1:-1)],null,'#3d1c20',1.75);
      }
    }
    c.beginPath(); c.moveTo(-1,3); c.quadraticCurveTo(2,4,5.6,2.6);
    c.bezierCurveTo(6,9,-1,10,-1,3);
    fill(c,'#682030','#481a21',1);
    oval(c,2.4,6.4,2.1,1.2,'#ff766e');
    if(t===5||t===1) poly(c,[-.4,3.8,4.9,3.4,4.3,5,.4,5.5],white);
    // Glove gripping the side of the mount.
    orb(c,-12,7,4.25,['#e69e4d','#91471f','#492235'],ink,1.1);
    oval(c,-13,5.3,1.3,.8,'#ffdfa088');
    // Helmets and headgear have different silhouettes even in the small shop row.
    if(t===0||t===1||t===3||t===6) {
      const helmet=t===0?['#84ffda','#0da193','#09515c']:t===3?['#8986bb','#3d325a','#1f1f40']:p;
      if(t===3) for (const s of [-1,1]) {
        c.save(); c.scale(s,1);
        poly(c,[8,-11,20,-22,16,-2,11,0],strip(c,-20,-3,p),ink); c.restore();
      }
      c.beginPath(); c.moveTo(-16,-5); c.bezierCurveTo(-17,-26,12,-28,15,-9);
      c.quadraticCurveTo(0,-11,-16,-5);
      fill(c,gloss(c,0,-6,16,[helmet[1],helmet[1],helmet[2]]),ink,1.8);
      c.beginPath(); c.moveTo(-13,-11); c.quadraticCurveTo(-10,-19,-2,-19);
      c.strokeStyle=helmet[0]; c.lineWidth=1.8; c.stroke();
      bar(c,-17,-10,34,4,helmet,ink,1.3);
      if(t===0||t===1) goggles(c);
      if(t===0) {
        c.beginPath(); c.moveTo(3,-14); c.bezierCurveTo(1,-14,-2,-16,0,-18);
        c.quadraticCurveTo(3,-18,3,-14); c.bezierCurveTo(3,-19,6,-20,8,-19);
        c.quadraticCurveTo(8,-15,3,-14); fill(c,'#fffbb2');
      }
      if(t===1) bar(c,-3,-22,6,8,metal,ink,1);
      if(t===3) {
        bar(c,-15,-7,31,10,['#642257','#120c2d','#5b2251'],ink,1.65,4);
        poly(c,[-11,-4,3,-1,13,-4,11,0,3,1,-9,-1],'#ff348e');
        poly(c,[-8,-3,3,-1,11,-3],null,'#fff3fa',1.2);
        gem(c,1,-12,4,p);
      }
      if(t===6) {
        poly(c,[-6,-15,-2,-15,0,-19,2,-15,6,-15,3,-12,4,-8,0,-11,-4,-8,-3,-12],gold[0],leather,.7);
        bar(c,-17,-6,6,10,metal,ink);
        orb(c,12,-9,4.6,red);
        oval(c,11,-10,1.45,1.2,white);
      }
    }
    if(t===2) {
      c.beginPath(); c.moveTo(-15,-9); c.bezierCurveTo(-15,-25,13,-25,15,-9);
      c.closePath(); fill(c,gloss(c,0,-14,14,p),ink,1.65);
      for(const x of [-14,14]) oval(c,x,-2,4.4,6,strip(c,-8,5,['#fff','#dafdff','#679ed0']),ink,1.4);
      orb(c,-5,-21,4.9,['#fff','#edffff','#6bb2ee']);
      bar(c,-16,-12,32,6,['#fff','#dcfcff','#6dbef7'],ink,1.25,3);
      gem(c,2,-10,4,blue);
    }
    if(t===4) {
      poly(c,[-14,-5,-20,-16,-12,-13,-14,-21,-5,-16,-1,-25,4,-15,15,-22,12,-13,19,-16,14,-6],strip(c,-20,-5,p),ink,1.75);
      poly(c,[-10,-12,-10,-16,-4,-12,0,-20,3,-10,10,-16,8,-10],strip(c,-19,-9,['#fff','#f4a2ff']));
      bar(c,-15,-10,30,4,gold);
      for(const x of [-14,14]) orb(c,x,-5,4,gold);
      gem(c,2,-8,4,p);
    }
    if(t===5) {
      bar(c,-15,-13,30,7,red,ink,1.4,3);
      poly(c,[-7,-11,-5,-8,-2,-11,0,-8,3,-11],null,'#fff8d3',1);
      bar(c,-16,-6,5,11,metal,ink);
      poly(c,[-14,1,-11,5,-6,5],null,ink,1.6);
      oval(c,-6,5,2.4,1.5,ink);
    }
    if(t===7) {
      poly(c,[-13,-6,-16,-20,-6,-14,0,-24,6,-14,16,-20,13,-6],strip(c,-20,-6,gold),ink,1.7);
      for (const x of [-15,0,15]) orb(c,x,x===0?-23:-20,2.8,gold);
      bar(c,-14,-10,28,5,gold);
      gem(c,1,-11,4.2,red);
      for(const x of [-5,5]) {
        c.save(); c.translate(2,0); c.scale(Math.sign(x),1);
        c.beginPath(); c.moveTo(0,5); c.bezierCurveTo(6,0,7,9,12,4);
        c.quadraticCurveTo(9,12,0,6); fill(c,strip(c,2,9,['#995137','#4b2122']),ink,1);
        c.restore();
      }
    }
  }
  function weapon(c,t,a) {
    const p=paint[t], trim=a>=2?gold:metal;
    function muzzle(x,y,d,coat) {
      bar(c,x-4,y-d,5,d*2,coat);
      oval(c,x+1,y,Math.max(2,d*.55),d,strip(c,y-d,y+d,trim),ink);
      oval(c,x+1.5,y,d*.33,d*.67,strip(c,y-d,y+d,['#150f21','#693c27']));
    }
    if(a>=2) {
      for (const s of [-1,1]) {
        c.save(); c.scale(1,s);
        poly(c,[6,1,3,12,11,10,16,15,19,8,28,6,24,1],strip(c,3,15,a===3?gold:p),ink);
        poly(c,[10,6,16,12,17,7],white); c.restore();
      }
    }
    switch(t) {
      case 0:
        bar(c,5,-5,21,10,p,ink,1.5);
        muzzle(25,0,6,trim);
        bar(c,3,-7,14,14,p,ink,1.5,3);
        bar(c,6,-4,8,8,white,leather,.8);
        poly(c,[8,2,8,-2,10,0,13,-3,11,2],p[2]);
        break;
      case 1:
        bar(c,3,-8,23,16,p,ink,1.6,4);
        for (const x of [7,15]) bar(c,x,-9,4,18,gold,ink,1);
        muzzle(26,0,10,trim);
        orb(c,7,0,5,metal);
        break;
      case 2:
        bar(c,4,-9,17,18,p,ink,1.5,6);
        orb(c,19,0,13.5,metal,ink,1.75);
        orb(c,19,0,11,['#439ce5','#2d81b2','#162959']);
        break;
      case 3:
        bar(c,2,-6,19,12,metal);
        for (const s of [-1,1]) {
          c.save(); c.scale(1,s);
          poly(c,[3,1,9,9,26,9,19,3],strip(c,3,10,p),ink);
          c.restore();
        }
        poly(c,[12,0,20,-8,31,0,20,8],strip(c,-7,7,p),ink,1.7);
        poly(c,[13,0,20,-7,29,0,20,-2],p[0]); oval(c,20,0,4.8,2,white);
        break;
      case 4:
        bar(c,3,-4,21,8,['#ffebff','#823ab4','#321654']);
        for(let i=0;i<3;i++) {
          const r=9-i;
          bar(c,4+i*5,-r,4,2*r,p,ink,1.2);
          bar(c,5+i*5,-r+1,1.3,r*2-2,'#ffdcff',null);
        }
        orb(c,24,0,7.5,p,ink,1.6); oval(c,23,-1,3.4,3.4,white);
        break;
      case 5:
        for(const y of [-7,0,7]) {
          bar(c,7,y-3,18,6,metal,ink,1.3); muzzle(26,y,3.6,metal);
        }
        bar(c,6,-12,6,24,gold); bar(c,16,-11,4,22,trim); break;
      case 6:
        bar(c,3,-11,16,22,p,ink,1.75,6);
        orb(c,17,0,12,p,ink,1.6);
        orb(c,20,0,10,trim,ink,1.4);
        orb(c,21,0,7,['#973a22','#522435','#190f25']);
        oval(c,20,-2,3.5,3,'#fe6625');
        break;
      case 7:
        for(const y of [-5.5,5.5]) {
          bar(c,6,y-5,19,10,p); muzzle(25,y,5.2,gold);
        }
        bar(c,6,-11,7,22,gold); gem(c,10,0,5,paint[3]); break;
    }
    if(a>0) {
      bar(c,2,-8,6,16,trim); gem(c,5,0,3.5,a===3?paint[3]:p);
    }
    if(a===3) for(const y of [-10,10]) orb(c,18,y,3.7,gold);
  }

  function fan(c) {
    for(let i=0;i<5;i++) {
      c.rotate(TAU/5);
      c.beginPath(); c.moveTo(0,0); c.quadraticCurveTo(5,-6,9,-5);
      c.quadraticCurveTo(11,-3,10,2); c.quadraticCurveTo(3,1,0,0);
      fill(c,strip(c,-5,1,['#fff','#7be9ff']), '#1966b3',.6);
    }
    orb(c,0,0,3.6,blue);
    oval(c,-.6,-.6,1.5,1.5,white);
  }

  function draw(c,tower,ghost=false,turn=0,tools,time=0) {
    const t=tower.type, a=tower.a||0, b=tower.b||0;
    const angle=(tower.angle||0)+turn, dx=Math.cos(angle), dy=Math.sin(angle);
    const flash=(tower.flash||0)/5, recoil=time?flash*4:0;
    const phase=time*2+(tower.id||t);
    c.save(); c.translate(tower.x,tower.y); c.rotate(-turn);
    if(ghost) c.globalAlpha*=.68;
    stamp(c,t*4+b,-29,-15,58,44,platform,t,b);
    const front=dy>=-.4;
    for(let layer=0;layer<2;layer++) {
      c.save();
      if(front===(layer===1)) {
        c.rotate(angle); c.translate(-recoil,0);
        const scale=1+a*.045;
        c.scale(scale,dx<0?-scale:scale);
        stamp(c,64+t*4+a,0,-17,35,34,weapon,t,a);
        if(t===2) {
          c.save(); c.translate(19,0); c.rotate(time*3);
          stamp(c,96,-12,-12,24,24,fan); c.restore();
        }
        if(flash) {
          c.globalAlpha*=flash;
          poly(c,[24,0,30,-8,31,-3,38,0,31,3,30,8],paint[t][0]);
          oval(c,30,0,4.8,3.6,white);
        }
      } else {
        c.translate(-dx*(7.25+recoil*.6),-6-dy*3.5+(time?Math.sin(phase)*.85:0));
        if(dx<0) c.scale(-1,1);
        const blink=time>0&&phase%9<.22;
        stamp(c,(blink?40:32)+t,-26,-28,52,46,operator,t,blink);
      }
      c.restore();
    }
    if(a+b>0) {
      // Gold and cyan pips show the two upgrade routes, even when firing down.
      const n=a+b;
      c.translate(0,20);
      bar(c,-n*3-1,-3.4,n*6+2,7,ink,ink,.8,3);
      for(let i=0;i<n;i++) {
        const x=(i-(n-1)/2)*6;
        if(i<a) poly(c,[x-2.5,2,x,-2.6,x+2.5,2],'#ffcb26');
        else oval(c,x,0,2.25,2.25,'#58ebff');
      }
    }
    c.restore();
  }

  window.drawPatchCrew=draw;
  window.PatchCrewPortrait=(c,type,x,y,size) => {
    const scale=size/65;
    c.save(); c.translate(x,y); c.scale(scale,scale);
    draw(c,{type,x:type===5?0:-1,y:3,angle:.24});
    c.restore();
  };
})();
