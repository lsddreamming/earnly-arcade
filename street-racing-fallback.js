// Canvas compatibility view. Use the same chase lens, colliders, vehicle poses
// and checkpoint data as the normal renderer. No input or simulation here.
import {createChase} from './street-racing-chase.js';
import {paintStyle,neonStyle} from './street-racing-livery.js';

export function createFallbackRenderer(canvas,world) {
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx) throw new Error('Canvas graphics unavailable.');
  const {sin,cos,hypot,PI,min,max}=Math;
  const scenery=[...world.buildings,...world.roadside,...(world.quayFixtures||[])];
  const follow=createChase(scenery);
  let stopped=false;
  function resize(){
    const w=canvas.clientWidth||640,h=canvas.clientHeight||360;
    const scale=min(globalThis.devicePixelRatio||1,1.5,Math.sqrt(920000/(w*h)));
    const width=max(1,Math.floor(w*scale)),height=max(1,Math.floor(h*scale));
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  }
  resize();
  function render(state,settings={}){
    if(stopped)return;
    const W=canvas.width,H=canvas.height,night=settings.time==='night',wet=settings.weather==='rain';
    const inspect=Number.isFinite(settings.inspectAngle),angle=state.heading+settings.inspectAngle;
    const {cx,cz,height,pitch,view,zoom}=inspect?
      {cx:state.x-6*sin(angle),cz:state.z-6*cos(angle),height:settings.inspectCabin?2.6:1.9,
       pitch:settings.inspectCabin?.28:.18,view:angle,zoom:min(2,1.8*W/H)}:follow(state,W/H);
    const a=sin(view),b=cos(view),p=sin(pitch),q=cos(pitch),f=H*zoom/2;
    const horizon=H/2-f*p/q;
    const sky=ctx.createLinearGradient(0,0,0,max(1,horizon));
    sky.addColorStop(0,night?'#141b45':wet?'#5b7996':'#368ecb');
    sky.addColorStop(1,night?'#755487':wet?'#bccad0':'#ffe2ba');
    ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    ctx.fillStyle=night?'#302e40':'#a7a394';ctx.fillRect(0,horizon,W,H-horizon);
    const depth=(x,z)=>(x-cx)*a+(z-cz)*b;
    // Clip world polygons in camera space before the perspective divide.
    function poly(points,color){
      const v=points.map(([x,z,y=0])=>{
        const d=depth(x,z),h=y-height;
        return [(x-cx)*b-(z-cz)*a,h*q+d*p,d*q-h*p];
      });
      const near=.4;
      let prev=v[v.length-1],started=false;
      ctx.beginPath();
      function point([x,y,d]){
        const u=W/2+f*x/d,w=H/2-f*y/d;
        if(started)ctx.lineTo(u,w);else{ctx.moveTo(u,w);started=true;}
      }
      for(const cur of v){
        if((cur[2]>=near)!==(prev[2]>=near)){
          const t=(near-prev[2])/(cur[2]-prev[2]);
          point([prev[0]+t*(cur[0]-prev[0]),prev[1]+t*(cur[1]-prev[1]),near]);
        }
        if(cur[2]>=near)point(cur);
        prev=cur;
      }
      if(started){ctx.closePath();ctx.fillStyle=color;ctx.fill();}
    }
    function local(x,z,yaw=0){
      const c=cos(yaw),s=sin(yaw);
      return (u,v,h=0)=>[x+c*u+s*v,z+c*v-s*u,h];
    }
    const quad=(at,l,r,start,end,y=0)=>[at(l,start,y),at(r,start,y),at(r,end,y),at(l,end,y)];
    for(const {x,z,w,d} of world.water)poly(quad(local(x,z),-w/2,w/2,-d/2,d/2),night?'#134467':'#3589a1');
    for(const {a:[x,z],b:[X,Z],width} of world.roads){
      const L=hypot(X-x,Z-z),r=width/2,at=local(x,z,Math.atan2(X-x,Z-z));
      poly(quad(at,-r,r,-r,L+r),night?'#222636':wet?'#495868':'#545c65');
      for(const side of [-1,1])poly(quad(at,(r-.38)*side,(r-.2)*side,0,L),night?'#74c3d2':'#eee8d3');
      for(let i=8;i<L-4;i+=10){
        const [u,v]=at(0,i);
        if(hypot(u-cx,v-cz)<140)poly(quad(at,-.11,.11,i,i+4),'#ffd16c');
      }
    }
    for(const m of state.checkpoint?[state.checkpoint]:(settings.contacts||[])){
      const tone=m===state.checkpoint?(state.mission?.aligned?'#78ffd2':'#ffcf43'):'#55ecff';
      const at=local(m.x,m.z,m.parking?.heading||0),w=m.parking?.halfWidth||m.radius||6,d=m.parking?.halfLength||w;
      const ring=m.parking?quad(at,-w,w,-d,d):Array.from({length:28},(_,i)=>at(w*sin(i*PI/14),w*cos(i*PI/14)));
      poly(ring,tone+'55');
      ring.forEach(([x,z],i)=>{const [X,Z]=ring[(i+1)%ring.length];poly([[x,z],[X,Z],[X,Z,.22],[x,z,.22]],tone);});
      if(m.parking)poly([at(0,d*.9),at(-w*.6,d*.4),at(w*.6,d*.4)],tone);
      else for(const u of [-w,w])poly([at(u-.13,0),at(u+.13,0),at(u+.13,0,4),at(u-.13,0,4)],tone);
    }
    // Draw camera-facing sides of each oriented box, then its visible roof.
    function box(at,w,d,bottom,top,tint,roof=tint){
      const base=quad(at,-w,w,-d,d,bottom),lid=quad(at,-w,w,-d,d,top);
      for(let i=0;i<4;i++){
        const j=(i+1)%4,[x,z]=base[i],[X,Z]=base[j];
        if((X-x)*(cz-z)-(Z-z)*(cx-x)>=0)continue;
        const wall=[base[i],base[j],lid[j],lid[i]];
        poly(wall,tint);
        if(i%2)poly(wall,'#0a173d4d');
      }
      if(height>top)poly(lid,roof);
    }
    const rgb=values=>'rgb('+values.slice(0,3).map(x=>Math.round(x*255)).join(',')+')';
    function vehicle(car,index){
      const at=local(car.x,car.z,car.heading),paint=paintStyle(car.paintId).rgb;
      const color=car===state?(paint[3]?rgb(paint):car.carId==='CAR-002'?'#4f9dde':'#f58632'):
        ['#40b8b0','#4359d0','#c8cfe2'][index%3];
      poly(quad(at,-1.16,1.16,-2.21,2.21),'#14152caf');
      if(night&&car.neonId&&car.neonId!=='off')poly(quad(at,-1.09,1.09,-2.14,2.14),rgb(neonStyle(car.neonId).rgb));
      box(at,1.01,2,.08,.46,'#1a2030');
      box(at,1.02,2.08,.4,1,color);
      box(at,.84,1.18,1,1.48,'#223850',color);
      for(const end of [-1,1]){
        const [x,z]=at(0,2.09*end);
        if((cx-x)*(x-car.x)+(cz-z)*(z-car.z)<0)continue;
        for(const side of [-1,1]){
          const lamp=end>0?'#fff7ca':car.brake?'#ffb399':'#fb2332';
          poly([at(.4*side,2.09*end,.66),at(.97*side,2.09*end,.66),at(.97*side,2.09*end,.9),at(.4*side,2.09*end,.9)],lamp);
        }
      }
    }
    const visible=scenery.filter(o=>depth(o.x,o.z)>-max(o.w,o.d)&&hypot(o.x-cx,o.z-cz)<230);
    const rivals=state.opponents||[];
    visible.push(...rivals);
    visible.sort((l,r)=>depth(r.x,r.z)-depth(l.x,l.z));
    for(const o of visible){
      if(rivals.includes(o)){vehicle(o,rivals.indexOf(o));continue;}
      const at=local(o.x,o.z),w=o.w/2,d=o.d/2;
      if(o.kind==='causeway-rail'){
        box(at,w,d*.8,.84,.98,'#b4c0c8');
        box(at,w,d*.64,.41,.51,'#687a87');
        for(const x of o.end?[o.x-w+.12,o.x+w-.12]:[o.x-w+.12]) box(local(x,o.z),.11,d,0,1,'#607482');
        if(o.reflector)box(at,.11,d,.85,.97,night?'#ffd16c':'#d7a54a');
        continue;
      }
      const h=o.h||({'crane-foot':14,bollard:1,'gate-foot':9}[o.kind]||7);
      box(at,w,d,0,h,o.color||'#7d8996','#8698a5');
      if(o.kind==='palm')box(at,2,2,h-1.6,h,'#207b5d');
      if(o.kind==='lamp')box(at,.48,.48,h-.45,h,night?'#ffebad':'#cdd9dc');
      if(o.color&&o.kind!=='container'){
        for(let y=3;y<h-1;y+=max(4,h/8))box(at,w+.03,d+.03,y,y+.85,night?'#89dbfb':'#4e738c');
      }
    }
    vehicle(state,0);
    ctx.fillStyle='#10263ce0';ctx.fillRect(8,H-28,83,20);
    ctx.font='bold 12px sans-serif';ctx.fillStyle='#f4fcff';ctx.fillText('Lite · 2D',18,H-14);
  }
  return {render,resize,dispose(){stopped=true;}};
}
