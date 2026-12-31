// Camera Mode: follows the player's head and shoulders. Everything stays on the device; no picture is saved or sent.
export function makeTracker(video){
 const H=160,c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true});
 let W=120,g=null,T=[],tw=0,pos=null,home=null,sm={x:0,y:0,v:0},lastT=0,lost=0,jumpCool=0,low=0,lastFrame=-1,tick=0,weak=0;
 function grab(){const vw=video.videoWidth,vh=video.videoHeight;if(!vw)return false;
  // use a portrait slice so the framing matches the little preview
  const sw=Math.min(vw,vh*.75),w=Math.round(H*sw/vh);if(c.width!==w||c.height!==H){c.width=W=w;c.height=H}
  x.setTransform(-1,0,0,1,W,0);x.drawImage(video,(vw-sw)/2,0,sw,vh,0,0,W,H);
  const d=x.getImageData(0,0,W,H).data,a=new Float32Array(W*H);for(let i=0;i<a.length;i++)a[i]=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11;
  const b=new Float32Array(W*H);for(let j=1;j<H-1;j++)for(let i=1;i<W-1;i++){const k=j*W+i;b[k]=(a[k]*4+(a[k-1]+a[k+1]+a[k-W]+a[k+W])*2+a[k-W-1]+a[k-W+1]+a[k+W-1]+a[k+W+1])/16}g=b;return true}
 function cut(cx,cy){const h=tw/2|0,o=[];let s=0,sw=0;for(let j=-h;j<=h;j+=2)for(let i=-h;i<=h;i+=2){const X=Math.round(cx)+i,Y=Math.round(cy)+j;if(X<0||Y<0||X>=W||Y>=H)return null;
   const w=Math.exp(-(i*i*1.5+j*j)/(h*h)*1.3);o.push([i,j,g[Y*W+X],w]);s+=g[Y*W+X]*w;sw+=w}
  const m=s/sw;let n=0;for(const p of o){p[2]-=m;n+=p[2]*p[2]*p[3]}return{o,n:Math.sqrt(n)+1e-3}}
 function score(t,cx,cy){let s=0,sw=0,q=0,cr=0;for(const[i,j,v,w]of t.o){const X=cx+i,Y=cy+j;if(X<0||Y<0||X>=W||Y>=H){sw+=w;continue}const u=g[Y*W+X];s+=u*w;q+=u*u*w;cr+=u*v*w;sw+=w}
  return cr/(t.n*Math.sqrt(Math.max(1,q-s*s/sw)))}
 return{
  get size(){return[W,H]},get tw(){return tw},get pos(){return pos},
  // the head circle drawn on screen: centre and size as fractions of the preview
  lock(fx,fy,fs){if(!grab())return false;tw=fs*H;pos={x:fx*W,y:fy*H};home={...pos};const t=cut(pos.x,pos.y);if(!t||t.n<60)return false;T=[t,t];sm={x:0,y:0,v:0};lost=low=0;lastT=performance.now();return true},
  update(){if(!T.length)return null;if(video.currentTime===lastFrame)return null;lastFrame=video.currentTime;if(!grab())return null;const now=performance.now(),dt=Math.min(.2,Math.max(.008,(now-lastT)/1000));lastT=now;
   let best=-2,bx=0,by=0;const R=lost>.4?Math.round(W*.45):Math.round(tw*.75),px=Math.round(pos.x),py=Math.round(pos.y);
   for(const t of T)for(let j=-R;j<=R;j+=3)for(let i=-R;i<=R;i+=3){const s=score(t,px+i,py+j)-(i*i+j*j)/(tw*tw)*.06;if(s>best){best=s;bx=px+i;by=py+j}}
   let cx=bx,cy=by,b2=-2;for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const s=Math.max(score(T[0],bx+i,by+j),score(T[1],bx+i,by+j));if(s>b2){b2=s;cx=bx+i;cy=by+j}}
   // the first picture of the head is the anchor: follow small changes, but never drift onto a shirt or the wall
   let s0=score(T[0],cx,cy);tick++;
   if(s0<.62&&tick%4===0){let q=-2,qx=0,qy=0;for(let j=tw/3|0;j<H-tw/3;j+=3)for(let i=tw/3|0;i<W-tw/3;i+=3){const s=score(T[0],i,j);if(s>q){q=s;qx=i;qy=j}}
    for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const s=score(T[0],qx+i,qy+j);if(s>q){q=s;cx=qx+i;cy=qy+j}else if(q>s0+.15&&!i&&!j){cx=qx;cy=qy}}
    if(q>.6&&q>s0+.15){b2=s0=q;T[1]=T[0]}else{cx=bx;cy=by}}
   weak=s0<.36?weak+dt:0;if(weak>.5)T[1]=T[0];
   const ok=b2>.5&&weak<.5;lost=ok?0:lost+dt;
   if(ok){pos={x:cx,y:cy};if(b2<.93&&b2>.62&&s0>.5){const t=cut(cx,cy);if(t)T[1]=t}}
   const ux=(pos.x-home.x)/tw,uy=(pos.y-home.y)/tw,k=1-Math.exp(-dt*16),py0=sm.y;sm.x+=(ux-sm.x)*k;sm.y+=(uy-sm.y)*k;const v=(sm.y-py0)/dt;sm.v+=(v-sm.v)*.6;
   low=Math.max(low-dt*.9,sm.y);jumpCool-=dt;let jump=false;
   if(ok&&jumpCool<=0&&sm.v<-1.1&&(sm.y<-.13||(low>.3&&sm.y<low*.45))){jump=true;jumpCool=.7;low=0}
   if(Math.abs(sm.x)<.2&&Math.abs(sm.y)<.12){home.x+=(pos.x-home.x)*dt*.12;home.y+=(pos.y-home.y)*dt*.12}
   const dead=.05,a=Math.abs(sm.x),steer=Math.sign(sm.x)*Math.min(1,Math.max(0,a-dead)/.6);
   return{ok,lost,q:b2,steer,crouch:Math.min(1,Math.max(0,sm.y-.12)/.4),jump,fx:pos.x/W,fy:pos.y/H}}}}
