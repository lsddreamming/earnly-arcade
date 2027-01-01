// Camera Mode: finds the player's face and follows it. Everything stays on the device; no picture is saved or sent.
import{scan}from'./spud-slopes-face.js';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),rad=Math.PI/180;
// The follower works on a grey picture W by H. It is separate from the camera so recordings can be tested.
// The phone stands still, so anything that looks like a face but never moves is part of the wall ("decoy").
export function makeFollower(W,H){
 const CELL=6,cw=W/CELL|0,ch=H/CELL|0,ref=new Uint8Array(cw*ch),moved=new Float32Array(cw*ch);
 let face=null,tick=0,quiet=0,still=0,first=[],decoys=[],clock=0,refT=0;
 const near=(a,b,k)=>Math.hypot(a.x-b.x,a.y-b.y)<Math.max(a.s,b.s)*k;
 function groups(hits){const G=[];for(const h of hits){let m=null;for(const k of G)if(Math.hypot(k.x/k.n-h[0],k.y/k.n-h[1])<h[2]*.42){m=k;break}
   if(!m)G.push(m={x:0,y:0,s:0,t:0,n:0});m.x+=h[0];m.y+=h[1];m.s+=h[2];m.t+=h[3];m.n++}
  return G.map(k=>({x:k.x/k.n,y:k.y/k.n,s:k.s/k.n,t:k.t/k.n,n:k.n}))}
 // faces against a bright window look flat and grey: bring out the detail before searching
 const crisp=new Int16Array(W*H),ink=new Int32Array((W+1)*(H+1)),P=W+1;
 function sharpen(g){for(let y=0,k=0;y<H;y++){let t=0;for(let x=0;x<W;x++,k++){t+=g[k];ink[(y+1)*P+x+1]=ink[y*P+x+1]+t}}
  for(let y=0,k=0;y<H;y++){const a=Math.max(0,y-3),b=Math.min(H,y+4);for(let x=0;x<W;x++,k++){const c=Math.max(0,x-3),d=Math.min(W,x+4),m=(ink[b*P+d]-ink[a*P+d]-ink[b*P+c]+ink[a*P+c])/((b-a)*(d-c));crisp[k]=g[k]*4+(g[k]-m)*8+2100}}}
 // the whole picture. Players start next to the phone and then step back, so when they are lost any size may be right.
 let size=0,skin=null,rgba=null,gone=0;
 function sweep(g,tilts,all){const hits=[],lo=size&&!all?Math.max(24,size*.8):24,hi=size&&!all?size*1.5:H*.28;for(const t of tilts)for(let s=lo;s<hi;s*=1.19)scan(crisp,W,H,W/2,H*.45,W/2-s*.3,H*.42,s,t,hits,2);return groups(hits)}
 // average colour of the middle of a face, without brightness. It is learned from the player, not assumed.
 function tint(f){let R=0,G=0,B=0;for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const k=(clamp(Math.round(f.y+j*f.s*.13),0,H-1)*W+clamp(Math.round(f.x+i*f.s*.13),0,W-1))*4;R+=rgba[k];G+=rgba[k+1];B+=rgba[k+2]}const t=R+G+B+1;return[R/t,G/t]}
 const wrong=k=>{if(!rgba||!skin)return 0;const c=tint(k);return Math.min(9,Math.max(0,Math.hypot(c[0]-skin[0],c[1]-skin[1])-.018)*170)};
 function learn(f,k){if(!rgba)return;const c=tint(f);skin=skin?[skin[0]+(c[0]-skin[0])*k,skin[1]+(c[1]-skin[1])*k]:c}
 // a few head-widths around, about the same size
 function nearby(g,f,t){const hits=[],r=f.s*3.4;for(const k of[.84,1,1.19])scan(crisp,W,H,f.x,f.y,r,r,Math.max(22,f.s*k),t,hits,2);return groups(hits)}
 // when the face blurs in a jump, see how far the chest moved since the last picture and carry the face with it
 let last=null;
 function carried(g,f){if(!last)return null;const r=f.s*.8,cx=f.x,cy=f.y+f.s*1.75,R=f.s*1.15,st=Math.max(3,f.s/9);if(cy+r>=H||cx-r<0||cx+r>=W)return null;
  let base=0,best=1e9,bx=0,by=0,n=0;const cost=(dx,dy)=>{let c=0,q=0,m=0;for(let y=-r;y<=r;y+=st)for(let x=-r;x<=r;x+=st){const X=cx+x+dx|0,Y=cy+y+dy|0;if(X<0||Y<0||X>=W||Y>=H)continue;const v=g[Y*W+X]-last[(cy+y|0)*W+(cx+x|0)];c+=Math.min(60,Math.abs(v));q++}return q>20?c/q:1e9};
  base=cost(0,0);for(let dy=-R;dy<=R;dy+=4)for(let dx=-R*.6;dx<=R*.6;dx+=4){const c=cost(dx,dy)+Math.hypot(dx,dy)/f.s*1.2;if(c<best){best=c;bx=dx;by=dy}}
  return best<base*.8&&best<22?[bx,by]:[0,0]}
 const keep=g=>{last??=new Uint8Array(W*H);last.set(g)};
 function motion(g,dt){clock+=dt;const fade=Math.exp(-dt*1.6),fresh=clock-refT>.09;let n=0;for(let y=0,k=0;y<ch;y++)for(let x=0;x<cw;x++,k++){moved[k]*=fade;if(fresh){const v=g[(y*CELL+3)*W+x*CELL+3];if(Math.abs(v-ref[k])>16)moved[k]=1;ref[k]=v}if(moved[k]>.3)n++}if(fresh)refT=clock;return n/(cw*ch)}
 function moving(f){let a=0,n=0;const r=f.s*.55;for(let y=Math.max(0,(f.y-r)/CELL|0);y<Math.min(ch,(f.y+r)/CELL);y++)for(let x=Math.max(0,(f.x-r)/CELL|0);x<Math.min(cw,(f.x+r)/CELL);x++){n++;if(moved[y*cw+x]>.3)a++}return n?a/n:0}
 const isDecoy=k=>{let v=0;for(const d of decoys)if(near(k,d,.45))v=Math.max(v,Math.min(1,d.c/3));return v};
 function remember(k){const d=decoys.find(q=>near(q,k,.4));if(d){d.c=Math.min(6,d.c+1);d.at=clock}else decoys.push({x:k.x,y:k.y,s:k.s,c:1,at:clock});if(decoys.length>40)decoys.shift()}
 return{
  get face(){return face},get skin(){return skin},reset(){face=null;quiet=still=0;first=[];decoys=[];size=0;skin=null;gone=0},
  // returns {x,y,s,t,seen}: centre, size, tilt, and whether the face was really seen in this picture
  step(g,dt,colour){tick++;rgba=colour||null;sharpen(g);const busy=motion(g,dt);decoys=decoys.filter(d=>clock-d.at<25);
   if(!face){gone+=dt;if(gone>2.5&&skin){skin=null;size=0} // setting up, or lost
    const G=size&&tick%2?sweep(g,[0,[17,-17][(tick>>1)%2]*rad],false):sweep(g,[0],true);for(const k of G)k.v=k.n-Math.abs(k.x-W/2)/W*4-Math.max(0,k.y/H-.5)*16-isDecoy(k)*6-wrong(k)+Math.min(1,moving(k)*2)*4;
    G.sort((a,b)=>b.v-a.v);const b=G[0];first=first.filter(q=>(q.age+=dt)<1.4);
    if(b&&b.v>=(size?5:4)){const same=first.find(q=>near(q,b,.6));if(!same)first.push({...b,c:1,age:0});else if(++same.c>=(size?2:3)){face={...b,vx:0,vy:0};quiet=still=0;first=[];gone=0;size=skin?b.s:size;if(!size){size=b.s;learn(b,1)}}}
    return face?{...face,seen:true,quiet:0}:null}
   const f=face,px=f.x+f.vx*dt*.7,py=f.y+f.vy*dt*.7,R=f.s*1.25,hits=[];
   for(const t of[f.t,f.t+(tick%2?14:-14)*rad])for(const k of[.86,1,1.16])scan(crisp,W,H,px,py,R,R,Math.max(22,f.s*k),t,hits);
   let best=null;const pick=(G,far,need)=>{let b=null;for(const k of G){const d=Math.hypot(k.x-px,k.y-py)/f.s;k.v=k.n-(far?d*.9:d*d*2.2)-Math.abs(Math.log(k.s/f.s))*5-isDecoy(k)*(far?7:3)-wrong(k)-Math.max(0,k.y/H-.6)*14;if(!b||k.v>b.v)b=k}return b&&b.v>=need?b:null};
   best=pick(groups(hits),false,2.2);
   if(!best&&quiet>.05){best=pick(nearby(g,f,[0,f.t,18*rad,-18*rad][tick%4]),true,3.5);if(best&&!moving(best)&&busy>.04)best=null}
   // every so often look at the rest of the picture: learn the wall, or notice we are stuck on it
   if(tick%4===0||quiet>.3){const G=sweep(g,[0]);still=busy>.05&&moving(f)<.06?still+dt*4:Math.max(0,still-dt*8);
    for(const k of G)if(!near(k,f,1.6)&&k.n>=2&&moving(k)<.06&&still<.3)remember(k);
    if(still>.8||quiet>.4){let b=null;for(const k of G){if(near(k,f,.7)||moving(k)<.15)continue;k.v=k.n-isDecoy(k)*7-wrong(k)-Math.max(0,k.y/H-.5)*16;if(!b||k.v>b.v)b=k}
     if(b&&b.v>=5){if(still>.8)remember(f);best=b;quiet=1;still=0}}}
   if(!best){quiet+=dt;f.vx*=.6;f.vy*=.6;const c=quiet<.6&&carried(g,f);keep(g);if(c){f.x=clamp(f.x+c[0],0,W);f.y=clamp(f.y+c[1],0,H)}if(quiet>.8)face=null;return{...f,seen:false,quiet}}
   keep(g);const k=quiet>.05?1:.8;f.vx=clamp((best.x-f.x)/dt,-W*3,W*3)*.6+f.vx*.4;f.vy=clamp((best.y-f.y)/dt,-H*3,H*3)*.6+f.vy*.4;if(quiet>=1)f.vx=f.vy=0;
   f.x+=(best.x-f.x)*k;f.y+=(best.y-f.y)*k;f.s+=(best.s-f.s)*(quiet>=1?1:.25);f.t=clamp(f.t+(best.t-f.t)*.4,-34*rad,34*rad);quiet=0;size+=(f.s-size)*.02;if(best.n>=7)learn(f,.03);return{...f,seen:true,quiet:0}}}}
// Turns where the face is into steering, crouching and jumping. Distances are counted in face widths,
// so it works the same near and far.
export function makeRider(){
 let home=null,sm={x:0,y:0,v:0},low=0,cool=0,full=1.25;
 return{get home(){return home},get lean(){return sm.x},set full(v){full=clamp(v,.8,1.7)},get full(){return full},
  center(f){home={x:f.x,y:f.y,s:f.s};sm={x:0,y:0,v:0};low=0;cool=.4},
  step(f,dt){if(!home)return null;const ok=!!f&&(f.seen||f.quiet<.35);let ux=0,uy=0;
   if(f){ux=(f.x-home.x)/home.s;uy=(f.y-home.y)/home.s;uy-=4.6-Math.sqrt(Math.max(4,21.2-ux*ux))} // leaning lowers the head too: that isn't a crouch
   if(!ok){ux=uy=0}
   const k=1-Math.exp(-dt*(ok?18:3)),y0=sm.y;sm.x+=(ux-sm.x)*k;sm.y+=(uy-sm.y)*k;sm.v+=((sm.y-y0)/dt-sm.v)*.6;
   low=Math.max(low-dt*1.6,sm.y);cool-=dt;let jump=false;
   if(ok&&cool<=0&&sm.v<-1.7&&(sm.y<-.3||(low>.75&&sm.y<low*.45))){jump=true;cool=.7;low=0}
   if(ok&&Math.abs(sm.x)<.3&&Math.abs(sm.y)<.25){home.x+=(f.x-home.x)*dt*.12;home.y+=(f.y-home.y)*dt*.12}
   const dead=.18,a=Math.abs(sm.x),steer=Math.sign(sm.x)*clamp((a-dead)/(full-dead),0,1);
   return{ok,y:sm.y,steer,crouch:clamp((sm.y-.42)/.9,0,1),jump}}}}
export function makeTracker(video,make=()=>new Worker(new URL('./spud-slopes-body.js',import.meta.url),{type:'module'})){
 const H=384,c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true}),rider=makeRider(),worker=make();
 let W=0,busy=false,lastFrame=-1,lastT=performance.now(),fresh=null,reset=false,sent=0,lost=0,failed=false,seenAny=false;
 worker.onerror=()=>{failed=true};
 worker.onmessage=({data:{f,h}})=>{busy=false;lost=f?.seen?0:lost+sent;seenAny||=!!f;const r=rider.step(f,sent);
  fresh={face:f,h,lean:rider.lean,dt:sent,W,H,fx:f?f.x/W:.5,fy:f?f.y/H:.4,fs:f?f.s/H:0,lost,ok:!!f?.seen,steer:0,crouch:0,jump:false,...r}};
 return{rider,get failed(){return failed},forget(){reset=true},stop(){worker.terminate()},
  update(){const vw=video.videoWidth,vh=video.videoHeight,r=fresh;fresh=null;
   if(vw&&!busy&&!failed&&video.currentTime!==lastFrame){lastFrame=video.currentTime;
    // a portrait slice, mirrored, so it matches the preview
    const sw=Math.min(vw,vh*.75),w=Math.round(H*sw/vh);if(W!==w){c.width=W=w;c.height=H}
    x.setTransform(-1,0,0,1,W,0);x.drawImage(video,(vw-sw)/2,0,sw,vh,0,0,W,H);const buf=x.getImageData(0,0,W,H).data.buffer,now=performance.now();sent=clamp((now-lastT)/1000,.008,.2);lastT=now;
    busy=true;worker.postMessage({buf,W,H,dt:sent,reset},[buf]);reset=false}
   return r}}}
