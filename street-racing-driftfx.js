// Cosmetic world-space rear-tire effects. All aging uses simulation time.
// Neither particles nor marks touch collision, traction, economy or objectives.
const STEP=1/20, PUFF_LIFE=1.28, MARK_LIFE=8, MAX_PUFFS=48, MAX_MARKS=100;
const {sin,cos,hypot,min,max,atan2}=Math;
const clamp=(n,a,b)=>min(b,max(a,n));
const mix=(a,b,t)=>a+(b-a)*t;
const rear=(pose,side)=>[pose.x+side*.81*cos(pose.heading)-1.275*sin(pose.heading),
  pose.z-side*.81*sin(pose.heading)-1.275*cos(pose.heading)];
const poseOf=s=>({x:s.x,z:s.z,heading:s.heading,time:s.time,drift:s.drift||0,speed:s.speed||0,offroad:!!s.offroad,carId:s.carId});
const active=s=>s.drift>.16&&s.speed>4&&!s.collision;
const farFirst=(a,b)=>b.distance-a.distance;

// Emission order is chronological. Only the oldest prefix can expire.
function trim(items,limit,time,life){
  let n=max(0,items.length-limit);
  while(n<items.length&&time-items[n].birth>=life)n++;
  if(n){items.copyWithin(0,n);items.length-=n}
}
// Write the renderer's two triangles directly, keeping the original winding,
// UVs and ten-float vertex layout. No intermediate point or number arrays.
function vertex(data,i,x,y,z,u,v,alpha,kind){
  data[i]=x;data[i+1]=y;data[i+2]=z;
  data[i+3]=0;data[i+4]=1;data[i+5]=0;
  data[i+6]=u;data[i+7]=v;data[i+8]=alpha;data[i+9]=kind;
}
function quad(data,i,x0,y0,z0,x1,y1,z1,x2,y2,z2,x3,y3,z3,alpha,kind){
  vertex(data,i,   x0,y0,z0,0,0,alpha,kind);
  vertex(data,i+10,x1,y1,z1,0,1,alpha,kind);
  vertex(data,i+20,x2,y2,z2,1,1,alpha,kind);
  vertex(data,i+30,x0,y0,z0,0,0,alpha,kind);
  vertex(data,i+40,x2,y2,z2,1,1,alpha,kind);
  vertex(data,i+50,x3,y3,z3,1,0,alpha,kind);
  return i+60;
}
export function createDriftEffects(){
  const puffs=[],marks=[],smoke=[];
  let last=null,lastContact=null,next=0,serial=0,time=0;
  function reset(){puffs.length=marks.length=smoke.length=0;last=null;lastContact=null;next=0;serial=0;time=0}
  function advance(s,enabled=true){
    if(!enabled||!Number.isFinite(s.x)||!Number.isFinite(s.z)||!Number.isFinite(s.heading)||!Number.isFinite(s.time)){reset();return;}
    const pose=poseOf(s), dt=last?pose.time-last.time:0;
    if(!last||dt<0||dt>.25||pose.carId!==last.carId||hypot(pose.x-last.x,pose.z-last.z)>max(.3,dt*65)){
      reset();last=pose;time=pose.time;next=time+STEP;return;
    }
    time=pose.time;
    if(active(s))emit(pose,dt);
    else{lastContact=null;next=time+STEP;}
    trim(puffs,MAX_PUFFS,time,PUFF_LIFE);
    trim(marks,MAX_MARKS,time,MARK_LIFE);
    last=pose;
  }
  function emit(pose,dt){
    // Interpolate the rear wheel contacts between actual sampled poses.
    // At most five emissions in one frame; do not bridge reset/teleport gaps.
    for(let i=0;next<=time+1e-8&&i<5;i++,next+=STEP){
      const f=dt?clamp((next-last.time)/dt,0,1):1;
      const angle=atan2(sin(pose.heading-last.heading),cos(pose.heading-last.heading));
      const point={x:mix(last.x,pose.x,f),z:mix(last.z,pose.z,f),heading:last.heading+angle*f};
      const strength=clamp(mix(last.drift,pose.drift,f),.18,1);
      const contacts=[rear(point,-1),rear(point,1)];
      for(let j=0;j<2;j++){
        const [x,z]=contacts[j],seed=++serial,wave=sin(seed*12.9898);
        const side=j?1:-1;
        puffs.push({x,z,birth:next,strength,dust:pose.offroad,
          waveWidth:1+.12*sin(seed*3.73),waveY:.075*sin(seed*2.7),
          age:0,t:0,drawX:0,drawZ:0,distance:0,
          dx:side*cos(point.heading)*(.35+.23*wave)-.7*sin(point.heading),
          dz:-side*sin(point.heading)*(.35+.23*wave)-.7*cos(point.heading)});
        if(lastContact&&!pose.offroad&&!lastContact.offroad){
          const [px,pz]=lastContact.contacts[j],length=hypot(x-px,z-pz);
          if(length>.025&&length<3.1)marks.push({x,z,px,pz,birth:next,strength,
            a:(z-pz)/length*.118,b:-(x-px)/length*.118});
        }
      }
      lastContact={contacts,offroad:pose.offroad};
    }
    if(next<=time)next=time+STEP;
  }
  function geometry(view,cx,cz,low=false){
    const trails=low?min(marks.length,64):marks.length;
    const count=low?min(puffs.length,28):puffs.length;
    // Each returned buffer remains an independent snapshot across cameras.
    const data=new Float32Array((trails+count)*60);
    let i=0;
    for(let j=marks.length-trails;j<marks.length;j++){
      const m=marks[j],{a,b}=m;
      const alpha=(.38+.42*m.strength)*(1-clamp((time-m.birth-2)/(MARK_LIFE-2),0,1));
      i=quad(data,i,m.px-a,.025,m.pz-b,m.x-a,.025,m.z-b,m.x+a,.025,m.z+b,m.px+a,.025,m.pz+b,alpha,31);
    }
    // Refill in birth order before each stable sort, including distance ties.
    // Scratch fields never overwrite the origin used for the next projection.
    smoke.length=count;
    for(let j=0;j<count;j++){
      const p=puffs[puffs.length-count+j];
      p.age=max(0,time-p.birth);p.t=clamp(p.age/PUFF_LIFE,0,1);
      p.drawX=p.x+p.dx*p.age;p.drawZ=p.z+p.dz*p.age;
      p.distance=hypot(p.drawX-cx,p.drawZ-cz);
      smoke[j]=p;
    }
    if(count>1)smoke.sort(farFirst);
    const c=count?cos(view):0,s=count?sin(view):0;
    for(const p of smoke){
      const width=(.48+1.03*p.t)*(.83+.3*p.strength)*p.waveWidth,height=width*(.82+.24*p.t);
      const y=max(height+.025,.27+.78*p.t+p.waveY*(.4+.6*p.t)),wx=c*width,wz=-s*width;
      const alpha=(.30+.39*p.strength)*(1-p.t)**1.35*min(1,.48+10*p.age);
      const x=p.drawX,z=p.drawZ;
      i=quad(data,i,x-wx,y-height,z-wz,x-wx,y+height,z-wz,x+wx,y+height,z+wz,x+wx,y-height,z+wz,alpha,p.dust?32:30);
    }
    return {data,marksCount:trails*6,smokeCount:count*6,puffs:count,marks:trails};
  }
  return {advance,geometry,reset};
}
