// Follows the player's two fists for Bolt Brawl. Runs on the player's device; no picture is kept or sent.
// A fist is a moving patch in the player's own skin colour, which is learned from the face.
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function makeHands(W,H){
 const C=6,cw=W/C|0,ch=H/C|0,N=cw*ch,lum=new Float32Array(N),cr=new Float32Array(N),cg=new Float32Array(N),old=new Float32Array(N),oldR=new Float32Array(N),move=new Float32Array(N),heat=new Float32Array(N),w=new Float32Array(N),sum=new Float32Array((cw+1)*(ch+1)),bgL=new Float32Array(N),bgR=new Float32Array(N),bgG=new Float32Array(N),rest=new Float32Array(N);
 let crossed=0,ready=false,hands=[null,null];
 const area=(x0,y0,x1,y1)=>{x0=clamp(x0|0,0,cw);x1=clamp(x1|0,0,cw);y0=clamp(y0|0,0,ch);y1=clamp(y1|0,0,ch);if(x1<=x0||y1<=y0)return 0;const P=cw+1;return sum[y1*P+x1]-sum[y0*P+x1]-sum[y1*P+x0]+sum[y0*P+x0]};
 const total=()=>{const P=cw+1;for(let y=0;y<ch;y++){let s=0;for(let x=0;x<cw;x++){s+=w[y*cw+x];sum[(y+1)*P+x+1]=sum[y*P+x+1]+s}}};
 return{reset(){ready=false;hands=[null,null]},
  // d: rgba picture, f: face {x,y,s}, skin: [r,g] share of the face colour
  step(d,f,skin,dt){
   for(let y=0,k=0;y<ch;y++)for(let x=0;x<cw;x++,k++){let R=0,G=0,B=0;for(const[a,b]of[[1,1],[4,1],[1,4],[4,4]]){const i=((y*C+b)*W+x*C+a)*4;R+=d[i];G+=d[i+1];B+=d[i+2]}const t=R+G+B+4;lum[k]=t/12;cr[k]=R/t;cg[k]=G/t}
   if(!ready){old.set(lum);oldR.set(cr);bgL.set(lum);bgR.set(cr);bgG.set(cg);heat.fill(0);ready=true}
   const fade=Math.exp(-dt*5);
   for(let k=0;k<N;k++){const m=Math.min(1,Math.max(0,Math.abs(lum[k]-old[k])-7)/22+Math.max(0,Math.abs(cr[k]-oldR[k])-.02)*14);move[k]=m;heat[k]=Math.max(heat[k]*fade,m);old[k]=lum[k];oldR[k]=cr[k];
    // the wall: whatever a spot looks like once it has been calm for a while
    rest[k]=m>.12?0:rest[k]+dt;if(rest[k]>4){const q=1-Math.exp(-dt*.7);bgL[k]+=(lum[k]-bgL[k])*q;bgR[k]+=(cr[k]-bgR[k])*q;bgG[k]+=(cg[k]-bgG[k])*q}}
   if(!f||!skin)return null;
   const s=f.s/C,fx=f.x/C,fy=f.y/C;
   for(let y=0,k=0;y<ch;y++)for(let x=0;x<cw;x++,k++){const q=Math.hypot(cr[k]-skin[0],cg[k]-skin[1]),sk=clamp(1.5-q/.03,0,1)*clamp((lum[k]-26)/20,0,1),X=(x+.5-fx)/s,Y=(y+.5-fy)/s,face=Math.abs(X)<.72&&Y>-.95&&Y<1.05;
    const off=Math.min(1,Math.abs(lum[k]-bgL[k])/26+Math.hypot(cr[k]-bgR[k],cg[k]-bgG[k])*16);let near=0;for(const q of hands)if(q&&q.lost<.6)near=Math.max(near,(1-Math.hypot(x-q.x,y-q.y)/(s*.85))*clamp(1.8-q.calm,0,1)); // a fist held still is still a fist, unless nothing there moves at all or it looks like the wall did
    w[k]=face?0:sk*(.12+.55*heat[k]+.5*off+.75*Math.max(0,near)*clamp(off*1.6-.15,0,1))}
   total();
   const r=Math.max(1.6,s*.42),found=[null,null],full=r*r*4;
   // each fist: the strongest skin patch near where it was, or on its own side of the body when it was lost
   const best=(i,avoid)=>{const h=hands[i],side=i?1:-1;let b=null;for(let y=Math.max(0,fy-s*2.4)|0;y<Math.min(ch,fy+s*6);y++)for(let x=Math.max(0,fx-s*4.2)|0;x<Math.min(cw,fx+s*4.2);x++){
     let v=area(x-r+.5,y-r+.5,x+r+.5,y+r+.5)/full;if(v<.14)continue;v-=.25*(area(x-r*1.9,y-r*1.9,x+r*1.9,y+r*1.9)/full-v)/2.6; // a fist has edges, a wall does not
     if(h&&h.lost<.5)v-=Math.min(.45,Math.hypot(x-h.x-h.vx*dt,y-h.y-h.vy*dt)/s*.13);else v-=Math.max(0,-side*(x-fx)/s+.2)*.25+Math.abs(Math.abs(x-fx)/s-1.2)*.04;
     v-=Math.max(0,-side*(x-fx)/s-.6)*.12;if(avoid&&Math.hypot(x-avoid.x,y-avoid.y)<r*2.1)v-=3;if(!b||v>b.v)b={x,y,v}}return b&&b.v>.1?b:null};
   let a=best(0),b=best(1);if(a&&b&&Math.hypot(a.x-b.x,a.y-b.y)<r*1.9){if(a.v>=b.v)b=best(1,a);else a=best(0,b)}found[0]=a;found[1]=b;
   const out=[0,1].map(i=>{const q=found[i];let h=hands[i];if(q){if(!h||h.lost>.5)h=hands[i]={x:q.x,y:q.y,vx:0,vy:0,lost:0,v:q.v,calm:0};const nx=q.x,ny=q.y;h.vx+=((nx-h.x)/dt-h.vx)*.6;h.vy+=((ny-h.y)/dt-h.vy)*.6;h.x=nx;h.y=ny;h.lost=0;h.v=q.v;let m=0;for(let y=Math.max(0,h.y-r|0);y<Math.min(ch,h.y+r);y++)for(let x=Math.max(0,h.x-r|0);x<Math.min(cw,h.x+r);x++)m+=heat[y*cw+x];h.calm=m/full<.08?(h.calm||0)+dt:0}else if(h){h.lost+=dt;h.vx*=.6;h.vy*=.6;if(h.lost>1.5)h=hands[i]=null}
    return h&&{x:(h.x+.5)*C,y:(h.y+.5)*C,seen:!h.lost,vx:h.vx/s,vy:h.vy/s,v:h.v}});
   // a left fist that stays on the right of the right fist means we mixed them up
   {const[a,b]=hands;crossed=a&&b&&a.x>b.x+s*.9&&!a.lost&&!b.lost?crossed+dt:0;if(crossed>.3){hands=[b,a];out.reverse();crossed=0}}
   // both arms thrown up is too quick to follow fist by fist, so look above the head for two separate patches that turned from wall to skin
   let high=0;{for(let y=0,k=0;y<ch;y++)for(let x=0;x<cw;x++,k++){const Y=(y+.5-fy)/s,a=skin[0]-bgR[k],b=skin[1]-bgG[k],q=a*a+b*b;w[k]=Y>-.95||lum[k]<30||q<6e-4?0:clamp((((cr[k]-bgR[k])*a+(cg[k]-bgG[k])*b)/q-.22)/.25,0,1)}total();
    const z=s*.3,peak=side=>{let b={v:0};for(let y=Math.max(z,fy-s*3)|0;y<fy-s*1.45;y++)for(let x=fx+(side<0?-1.6:.2)*s;x<fx+(side<0?-.2:1.6)*s;x++){const v=area(x-z+.5,y-z+.5,x+z+.5,y+z+.5)/(z*z*4);if(v>b.v)b={x,y,v}}return b},A=peak(-1),B=peak(1);
    if(A.v&&B.v&&B.x-A.x>s*.5&&Math.abs(A.y-B.y)<s*.9){const mx=(A.x+B.x)/2+.5,y0=Math.min(A.y,B.y)-z,y1=Math.max(A.y,B.y)+z,gap=area(mx-1,y0,mx+1,y1)/(2*(y1-y0)),low=Math.min(A.v,B.v);if(gap<low*.5)high=low}}
   // how much each side of the body is moving, in face-sized areas
   for(let k=0;k<N;k++)w[k]=move[k];total();const E=(x0,x1,y0,y1)=>area(fx+x0*s,fy+y0*s,fx+x1*s,fy+y1*s)/(s*s);
   return{hands:out,high,left:E(-3.6,0,-1,3.6),right:E(0,3.6,-1,3.6),upL:E(-3,-.1,-2.6,-.75),upR:E(.1,3,-2.6,-.75)}}}}
// Turns the followed fists, face and lean into boxing moves. Distances are in face widths, speeds per second.
export function makeBoxer(){
 const H=[0,1].map(()=>({rest:null,x:0,y:0,on:false,wait:0,slow:1,go:0,far:0,up:0})),hist=[];let blockT=0,cover=0,armed=true,duck=true,upT=[-9,-9],odC=0,armsT=0,T=0,sense=1,lastF=null,fv=0,sinceP=9;
 return{set sense(v){sense=clamp(v,.45,1.4)},get sense(){return sense},
  step(r,dt){T+=dt;sinceP+=dt;const f=r.face,h=r.h,out={punch:null,side:-1,block:false,over:false,dodge:null,lean:r.steer||0,fists:[false,false]};
   if(!f||!h){cover=f?cover:0;return out}
   if(lastF)fv+=(Math.hypot(f.x-lastF.x,f.y-lastF.y)/f.s/dt-fv)*.5;lastF={x:f.x,y:f.y};odC-=dt;
   const E=[h.left,h.right];let hot=-1;
   for(const i of[0,1]){const a=H[i],q=h.hands[i];a.wait-=dt;out.fists[i]=!!q?.seen;
    // position of the fist measured from the face, so stepping or leaning is not a punch
    let sp=0,away=0,lift=0;if(q&&q.seen){const x=(q.x-f.x)/f.s,y=(q.y-f.y)/f.s;if(a.on){const vx=(x-a.x)/dt,vy=(y-a.y)/dt;sp=Math.min(30,Math.hypot(vx,vy));lift=-vy}
      if(!a.rest)a.rest={x,y};away=Math.hypot(x-a.rest.x,y-a.rest.y);if(sp<2.2){a.slow+=dt;if(a.slow>.12){const k=1-Math.exp(-dt*5);a.rest.x+=(x-a.rest.x)*k;a.rest.y+=(y-a.rest.y)*k}}else a.slow=0;
      a.x=x;a.y=y;a.on=true;if(y<-.55&&Math.abs(x)<3)upT[i]=T}else{a.on=false}
    const burst=E[i]-.7*E[1-i],headMoves=fv>2.6;a.hot=Math.max((a.hot||0)*Math.exp(-dt*14),burst);a.mv=Math.max((a.mv||0)*Math.exp(-dt*9),E[i]); // a marker sliding across a still picture is not a punch
    // a punch goes away from where the fist rests; pulling it back is not another punch
    const out_=away>(a.was||0)+.02;a.was=away;
    if(a.home===false&&((a.on&&away<.45)||a.slow>.07||a.wait<-.35)&&a.hot<.75)a.home=true;
    const byHand=a.mv>.3&&a.on&&out_&&away>.34&&sp>4*sense&&fv<sp*.6,byBurst=burst>1.25*sense&&!headMoves;
    a.go=a.go*Math.exp(-dt*12)+(byHand?.2+dt*4:0)+(byBurst?.12+dt*3:0);
    if(a.wait<=0&&a.home!==false&&a.go>.3&&!a.fire){a.fire=.07;a.fireUp=false}
    if(a.fire){a.fire-=dt;if(T-upT[i]<.12||(i?h.upR:h.upL)>.55)a.fireUp=true;if(a.fire<=0){a.fire=0;hot=hot<0||a.go>H[hot].go?i:hot}}}
   // both hands coming up to the face is a guard, not a punch
   const at=a=>a.on&&Math.abs(a.x)<1.35&&a.y>-.6&&a.y<.8;if(hot>=0&&(r.lost>.02||(at(H[0])&&at(H[1])))&&Math.max(H[1-hot].go,H[1-hot].hot)>.3&&!H[hot].fireUp){H[hot].wait=.15;H[hot].go=0;hot=-1}
   if(hot>=0){const a=H[hot];if(sinceP>.16){out.punch=a.fireUp?'u':hot?'h':'j';out.side=hot;sinceP=0}a.wait=.2;a.go=0;a.home=false;H[1-hot].go*=.4;cover=0}
   // both fists above the head
   armsT=h.high>.3&&Math.abs(r.lean||0)<.8?Math.min(.1,armsT+dt):Math.max(0,armsT-dt);if(odC<=0&&(armsT>.06||(T-upT[0]<.22&&T-upT[1]<.22))){out.over=true;odC=1.2;out.punch=null}
   // hands up in front of the face: either we see both there, or the face has gone behind them
   const up=(at(H[0])&&at(H[1]))||(r.lost>.12&&r.lost<3.5&&sinceP>.35&&fv<3);cover=up?cover+dt:Math.max(0,cover-dt*2.5);if(cover>.4)cover=.4;blockT=cover>.09?blockT+dt:0;out.block=cover>.09&&sinceP>.12;
   // slips: a quick lean
   const l=r.lean||0;if(armed&&Math.abs(l)>.72){armed=false;out.dodge=[Math.sign(l),-.15]}else if(Math.abs(l)<.38)armed=true;
   if(duck&&r.crouch>.5){duck=false;out.dodge=[0,-1]}else if(r.crouch<.15)duck=true;
   return out}}}
