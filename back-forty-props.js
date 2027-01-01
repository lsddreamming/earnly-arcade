// Back Forty: buildings, mower, hands, hens, cars and birds.
import {THREE,V,mat,Batch,box,cyl,ball,tor,M4,sculpt,smin,cap,rbox,ell,mixc,rng,vn,clamp,lerp,ss,sin,cos,abs,min,max,floor,sqrt,PI,hypot,random,prep} from './back-forty-kit.js';
const D=THREE.DoubleSide;
export const MT={
 wood:mat({color:0xffffff,rough:.86,vary:.75,bump:1.3}),oldwood:mat({color:0xffffff,rough:.95,vary:.95,bump:2,wear:.30,wearColor:0x4a4338}),
 paint:mat({color:0xffffff,rough:.72,vary:.20,wear:.38,wearColor:0x857d70,bump:1.4}),fresh:mat({color:0xffffff,rough:.5,vary:.10,bump:.4}),
 metal:mat({color:0xffffff,rough:.38,metal:.9,vary:.25,wear:.30,wearColor:0x5b3a22,bump:.5}),chrome:mat({color:0xffffff,rough:.16,metal:1,vary:.08,bump:.1}),
 rubber:mat({color:0xffffff,rough:.88,vary:.35,bump:1}),plain:mat({color:0xffffff,rough:.75,vary:.25,bump:.6}),shingle:mat({color:0xffffff,rough:.93,vary:.8,wear:.24,wearColor:0x55602f,bump:2}),
 brick:mat({color:0xffffff,rough:.92,vary:.6,bump:2}),glass:new THREE.MeshStandardMaterial({color:0x10161a,roughness:.06,metalness:.3,envMapIntensity:1.5}),lit:new THREE.MeshStandardMaterial({color:0xffd9a0,emissive:0xffb45a,emissiveIntensity:.9}),
 honey:new THREE.MeshPhysicalMaterial({color:0xd98a12,roughness:.12,emissive:0x8a4300,emissiveIntensity:.35,clearcoat:1}),
 skin:mat({color:0xffffff,rough:.56,vary:.30,bump:.55}),feather:mat({color:0xffffff,rough:.82,vary:.7,bump:1.7}),car:mat({color:0xffffff,rough:.26,metal:.25,vary:.06,bump:.1})};
MT.shingle.side=D;
const COMB=(()=>{const c=document.createElement('canvas');c.width=512;c.height=288;const g=c.getContext('2d'),r=rng(14);g.fillStyle='#8a4d0c';g.fillRect(0,0,512,288);for(let j=0;j<26;j++)for(let i=0;i<40;i++){const x=(i+(j%2)*.5)*13.2,y=j*11.4,cap=hypot(x-256,(y-144)*1.5)>150+r()*50;g.fillStyle=cap?mixc('#e2b86a','#c9923f',r()):mixc('#d98a12','#8f4a06',r());g.beginPath();for(let k=0;k<6;k++)g.lineTo(x+cos(k*PI/3+PI/6)*5.9,y+sin(k*PI/3+PI/6)*5.9);g.fill();if(!cap){g.fillStyle='rgba(255,235,170,.75)';g.fillRect(x-2.5,y-3,2.4,1.8)}}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return new THREE.MeshStandardMaterial({map:t,roughness:.3,emissive:0x5a2c00,emissiveIntensity:.25})})();
export const glassQuad=(b,x,y,z,w,h,ry=0)=>{const m=b.build;b.glass=b.glass||[];const e=new THREE.Mesh(new THREE.PlaneGeometry(w,h),MT.glass);e.position.set(x,y,z);e.rotation.y=ry;b.glass.push(e)};
export const done=(b,...x)=>{const g=b.build();(b.glass||[]).forEach(e=>g.add(e));x.forEach(e=>g.add(e));return g};
export const textPlane=(w,h,draw,px=256)=>{const c=document.createElement('canvas');c.width=px*w/Math.max(w,h);c.height=px*h/Math.max(w,h);const g=c.getContext('2d');draw(g,c.width,c.height);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:t,roughness:.85}))};
export const F='"Barlow Condensed","Arial Narrow",sans-serif';

// ---------- the old farmhouse. fix = [roof, siding, porch, paint, garden] ----------
export function house(fix){
 const b=new Batch(),r=rng(4),W=7.2,H=4.9,Dp=6,A=2.75,[roof,siding,porch,paint,garden]=fix,wall=paint?MT.fresh:MT.paint;
 const bc=()=>paint?mixc('#f1ecdf','#e6e0d0',r()):mixc('#b9bcb6','#8f938e',r()*.9),trim=paint?'#fbf8f0':'#a9aba4',shut=paint?'#2f4f5f':'#4a5350',row=.165,n=Math.ceil((H+A)/row);
 b.add(MT.brick,box(W+.1,.5,Dp+.1),M4(0,.05,0),'#77706a',1.2);b.add(MT.plain,box(W-.1,H,Dp-.1),M4(0,H/2+.2,0),'#2b2a28');
 const G=new THREE.Shape([new THREE.Vector2(-W/2+.05,0),new THREE.Vector2(W/2-.05,0),new THREE.Vector2(0,A)]);for(const z of[Dp/2-.06,-Dp/2+.06])b.add(MT.plain,new THREE.ShapeGeometry(G),M4(0,H+.2,z,0,z<0?PI:0),'#2b2a28');
 const plank=(x,y,z,w,ry)=>{if(!siding&&r()<.025)return;const bad=!siding&&r()<.05;b.board(wall,x,y,z,w,row*1.18,.028,bc(),-.13,ry,bad?(r()-.5)*.16:0,1.3)};
 for(let i=0;i<n;i++){const y=.35+i*row,t=max(0,(y-H-.2)/A),w=W*(1-t);if(w>.25)for(const s of[1,-1]){const cut=(.25+r()*.5);const L=w*cut;plank(s*(-w/2+L/2),y,s*Dp/2,L-.006,s>0?0:PI);plank(s*(w/2-(w-L)/2),y,s*Dp/2,w-L-.006,s>0?0:PI)}
  if(y<H+.15)for(const s of[1,-1]){const L=Dp*(.25+r()*.5);plank(s*W/2,y,-Dp/2+L/2,L-.006,s*PI/2);plank(s*W/2,y,Dp/2-(Dp-L)/2,Dp-L-.006,s*PI/2)}}
 for(const x of[-1,1])for(const z of[-1,1])b.board(wall,x*(W/2+.02),H/2+.2,z*(Dp/2+.02),.17,H,.17,trim);
 // roof
 const sl=Math.atan2(A,W/2),L=hypot(A,W/2)+.45,sr=17,sc=26;
 for(const s of[1,-1]){b.board(MT.wood,s*(W/4+.12),H+A/2+.16,0,L,.05,Dp+.8,'#4b3f33',0,0,-s*sl);
  for(let i=0;i<sr;i++)for(let k=0;k<sc;k++){if(!roof&&vn(i*.45+s*9,k*.4)>.70)continue;const u=(i+.5)/sr*L-.1,x=s*u*cos(sl),y=H+A+.27-u*sin(sl)+.012*(i%2),z=(k+.5+(i%2)*.5)/sc*(Dp+.8)-(Dp+.8)/2,bad=!roof&&r()<.10;
   b.add(MT.shingle,box(L/sr*1.35,.022,(Dp+.8)/sc-.012),M4(x,y,min(z,Dp/2+.4),(bad?(r()-.5)*.35:0),0,-s*(sl-.06)),roof?mixc('#4c4a4a','#5f5b58',r()):mixc('#5c564c','#3d3a34',r()),1.5)}
  for(const z of[1,-1])b.board(wall,s*(W/4+.1),H+A/2+.20,z*(Dp/2+.42),L,.20,.045,trim,0,0,-s*sl)}
 b.board(MT.shingle,0,H+A+.31,0,.26,.05,Dp+.85,'#4a4742');
 // chimney
 for(let i=0;i<15;i++)for(let k=0;k<6;k++){const a=i%2;for(const[x,z,ry]of[[(k%3-1+a*.33)*.215,k<3?.3:-.3,0]])if(abs(x)<.31)b.add(MT.brick,box(.205,.09,.1),M4(1.5+x,H+A-.75+i*.103,-1+z,0,ry),mixc('#8a4a38','#6b3a2e',r()),2);if(k<4)b.add(MT.brick,box(.1,.09,.205),M4(1.5+(k<2?.27:-.27),H+A-.75+i*.103,-1+((k%2)-.5)*.24+a*.05),mixc('#8a4a38','#6b3a2e',r()),2)}
 b.add(MT.brick,box(.74,.09,.78),M4(1.5,H+A+.82,-1),'#8c8880');b.add(MT.plain,box(.5,1.5,.5),M4(1.5,H+A,-1),'#1c1a18');
 // windows
 const win=(x,y,z,w,h,ry,brk)=>{const X=(a,c)=>[x+a*cos(ry)+c*sin(ry),z-a*sin(ry)+c*cos(ry)],put=(m,a,yy,c,ww,hh,dd,col,rz=0)=>{const[p,q]=X(a,c);b.board(m,p,yy,q,ww,hh,dd,col,0,ry,rz)};const[gx,gz]=X(0,.045);glassQuad(b,gx,y,gz,w,h,ry);
  put(wall,0,y+h/2+.07,.06,w+.34,.14,.11,trim);put(wall,0,y-h/2-.05,.08,w+.30,.08,.17,trim);for(const s of[-1,1])put(wall,s*(w/2+.06),y,.06,.12,h+.02,.10,trim);
  put(wall,0,y,.065,w,.05,.045,trim);put(wall,0,y,.06,.03,h,.035,trim);for(const s of[-1,1])put(wall,0,y+s*h/4,.055,w,.022,.03,trim);
  if(!siding&&brk){for(let i=0;i<3;i++)put(MT.oldwood,(r()-.5)*.1,y+(i-1)*h*.32,.14,w+.5,.17,.03,mixc('#8a7a62','#6a5c49',r()),(r()-.5)*.34)}
  else for(const s of[-1,1]){const o=!siding&&s>0?.07:0;put(paint?MT.fresh:MT.paint,s*(w/2+.30),y,.05,.34,h+.12,.045,shut,o);for(let i=0;i<9;i++)put(paint?MT.fresh:MT.paint,s*(w/2+.30),y-h/2+.1+i*(h-.2)/8,.082,.26,.05,.02,shut,o)}
  if(garden){put(MT.wood,0,y-h/2-.22,.22,w+.1,.2,.24,'#7a5a3a')}};
 for(const[x,y,br]of[[-2.1,3.75,0],[2.1,3.75,1]])win(x,y,Dp/2,.95,1.35,0,br);win(0,6.0,Dp/2,.7,.9,0,1);win(2.15,1.75,Dp/2,1.05,1.4,0,0);win(-2.15,1.75,Dp/2,1.05,1.4,0,1);
 for(const s of[1,-1])for(const[z,y,br]of[[-1.4,1.8,s>0],[1.4,1.8,0],[-1.4,3.8,0],[1.4,3.8,s<0]])win(s*W/2,y,z,.9,1.35,s*PI/2,br);
 // door
 b.board(wall,0,1.45,Dp/2+.05,1.2,2.4,.08,trim);b.board(paint?MT.fresh:MT.paint,0,1.4,Dp/2+.1,.94,2.1,.05,paint?'#a5382b':'#6d4a3b');for(const y of[.95,1.85])for(const x of[-.22,.22])b.board(paint?MT.fresh:MT.paint,x,y,Dp/2+.13,.3,.62,.02,paint?'#8f2e23':'#5b3d31');b.add(MT.chrome,ball(.035),M4(.36,1.35,Dp/2+.16),'#c9a24a');
 // porch
 const pz=Dp/2+1.15,pw=W-.3;for(let i=0;i<38;i++){const x=-pw/2+(i+.5)*pw/38;if(!porch&&(i===9||i===10||i===27))continue;b.board(porch?MT.wood:MT.oldwood,x,.36,pz,pw/38-.012,.045,2.3,porch?mixc('#a07850','#8c6740',r()):mixc('#8b8374','#6d665a',r()),0,0,!porch&&r()<.12?.05:0)}
 b.board(MT.oldwood,0,.2,pz+1.1,pw,.28,.05,'#5f574b');for(let i=0;i<3;i++)b.board(porch?MT.wood:MT.oldwood,0,.09+i*.12,pz+1.75-i*.26,1.7,.05,.3,porch?'#9a7249':'#7f7768');
 for(const[x,t]of[[-3.3,.03],[-1.15,0],[1.15,-.05],[3.3,.09]]){const l=porch?0:t;b.board(wall,x-l*1.2,1.6,pz+.98,.14,2.45,.14,trim,0,0,l);b.board(wall,x,.5,pz+.98,.22,.26,.22,trim);b.board(wall,x,2.72,pz+.98,.24,.14,.24,trim)}
 const sg=porch?0:-.035;b.board(wall,0,2.86,pz+.98,pw+.2,.2,.16,trim,0,0,sg);for(let i=0;i<8;i++)for(let k=0;k<26;k++){if(!roof&&vn(i*.6+40,k*.5)>.72)continue;b.add(MT.shingle,box((pw+.6)/26-.012,.022,.44),M4((k+.5+(i%2)*.4)/26*(pw+.6)-(pw+.6)/2,3.52-i*.077+(k/26-.5)*-sg*4,Dp/2+.15+i*.305,.20,0,sg),roof?mixc('#4c4a4a','#5f5b58',r()):mixc('#5c564c','#3d3a34',r()),1.5)}
 b.board(MT.wood,0,3.2,Dp/2+1.2,pw+.4,.04,2.5,'#4b3f33',.245,0,sg);
 for(const s of[-1,1]){const x0=s*1.2,x1=s*3.28,m=(x0+x1)/2;if(porch||s<0){b.board(wall,m,1.22,pz+.98,2.1,.07,.09,trim);b.board(wall,m,.56,pz+.98,2.1,.06,.06,trim);for(let i=0;i<13;i++)if(porch||r()>.25)b.board(wall,lerp(x0,x1,(i+.5)/13),.89,pz+.98,.035,.62,.035,trim,0,0,porch?0:(r()-.5)*.12)}else b.board(wall,m+.2,.75,pz+1.1,2.1,.07,.09,trim,0,.12,.22)}
 // rocking chair
 for(const s of[-1,1]){b.add(MT.wood,tor(.55,.02,6,12,.9),M4(2.2+s*.26,.94,pz,0,PI/2,-PI/2-.45),'#6e4b2d',2);b.rod(MT.wood,[2.2+s*.26,.42,pz+.25],[2.2+s*.26,1.05,pz+.25],.02,'#6e4b2d');b.rod(MT.wood,[2.2+s*.26,.42,pz-.22],[2.2+s*.26,1.5,pz-.42],.02,'#6e4b2d');b.board(MT.wood,2.2+s*.27,1.05,pz-.02,.07,.03,.6,'#7a5533')}
 b.board(MT.wood,2.2,.80,pz,.56,.04,.52,'#7a5533');for(let i=0;i<5;i++)b.board(MT.wood,2.2-.2+i*.1,1.15,pz-.33,.05,.66,.02,'#7a5533',-.29);b.board(MT.wood,2.2,1.5,pz-.42,.58,.1,.03,'#6e4b2d',-.29);
 const g=done(b);
 if(!paint){ // vines climbing the walls
  const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,.5,.45,.12,0,1,0,0,0,0,0,1,0,-.5,.45,.12],3));lg.computeVertexNormals();const n=siding?700:1900,vm=new THREE.InstancedMesh(lg,new THREE.MeshStandardMaterial({color:0xffffff,roughness:.7,side:D}),n),mx=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),c=new THREE.Color();
  for(let i=0;i<n;i++){const w=floor(r()*5),y0=pow01(r())*[4.6,5.6,3.0,4.4,5][w]*(siding?.55:1),sp=(1-y0/6.5)*.55+.12,j=(r()+r()-1)*sp+.22*sin(y0*2.1+w);let x,z,ry;if(w===0){x=-3.55+j;z=Dp/2+.09;ry=0}else if(w===1){x=3.45+j*.8;z=Dp/2+.09;ry=0}else if(w===2){x=3.3+j*.4;z=pz+1.07;ry=0}else if(w===3){x=W/2+.09;z=-2.6+j;ry=PI/2}else{x=-W/2-.09;z=2.4+j;ry=-PI/2}
   e.set((r()-.5)*.9-.3,ry+(r()-.5)*1.3,PI+(r()-.5)*1.7);q.setFromEuler(e);mx.compose(V(x,y0+.2,z),q,V(1,1,1).multiplyScalar(.08+r()*.09));vm.setMatrixAt(i,mx);vm.setColorAt(i,c.setRGB(.035+r()*.06,.085+r()*.08,.015+r()*.02))}vm.castShadow=vm.receiveShadow=true;g.add(vm)}
 if(garden){const fl=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),new THREE.MeshStandardMaterial({roughness:.8}),900),mx=new THREE.Matrix4(),c=new THREE.Color(),spots=[];for(const[x,y]of[[-2.1,2.95],[2.1,2.95],[2.15,.95],[-2.15,.95]])spots.push([x,y,Dp/2+.24,.5,.10,.07,55]);spots.push([-2.3,.18,pz+1.45,1.2,.24,.18,260],[2.3,.18,pz+1.45,1.2,.24,.18,260]);let i=0;for(const[x,y,z,a,h,d,k]of spots)for(let j=0;j<k&&i<900;j++,i++){const f=r()<.42,s=f?.028+r()*.02:.045+r()*.04;mx.makeScale(s,s,s).setPosition(x+(r()*2-1)*a,y+r()*h*(f?1.6:1),z+(r()*2-1)*d);fl.setMatrixAt(i,mx);fl.setColorAt(i,f?c.set(['#e2506a','#f4f0e6','#f2b632','#b05ac0'][floor(r()*4)]):c.setRGB(.05+r()*.05,.14+r()*.1,.03))}fl.count=i;fl.castShadow=true;g.add(fl);
  const lb=new Batch();for(let k=0;k<17;k++){const t=k/16,x=lerp(-3.3,3.3,t),y=2.68-.12*sin(t*PI*3)**2;const e=new THREE.Mesh(ball(.032,8,6),MT.lit);e.position.set(x,y,pz+1.08);g.add(e)}}
 return g}
const pow01=x=>x*x*.35+x*.65;

export function coop(){const b=new Batch(),r=rng(8);
 for(const x of[-1.3,1.3])for(const z of[-.9,.9])b.board(MT.oldwood,x,.3,z,.12,.7,.12,'#6f6250');
 b.board(MT.oldwood,0,.62,0,2.8,.08,2,'#6f6250');for(let i=0;i<17;i++){const x=-1.36+i*.17,h=1.35+(.55*(1-abs(x)/1.4));for(const z of[-1,1])if(!(z>0&&abs(x)<.2))b.board(MT.oldwood,x,.65+h/2,z*.98,.158,h,.028,mixc('#a3553f','#7f4433',r()));else b.board(MT.oldwood,x,1.75,z*.98,.158,.55,.028,'#8f4a38')}
 for(const s of[-1,1])for(let i=0;i<12;i++)b.board(MT.oldwood,s*1.42,1.32,-.92+i*.167,.028,1.36,.155,mixc('#a3553f','#7f4433',r()));
 b.board(MT.plain,0,1.0,.93,.5,.75,.02,'#0e0b08');for(const s of[-1,1])b.board(MT.wood,s*.28,1.03,1.01,.07,.85,.04,'#cfc8b8');b.board(MT.wood,0,1.48,1.01,.63,.07,.04,'#cfc8b8');
 for(const s of[-1,1])for(let i=0;i<13;i++)b.board(MT.metal,s*.78,2.28,-1.2+i*.2,1.75,.02+.012*(i%2),.205,'#8d9294',0,0,-s*.38);
 // ramp, nest boxes on the side with a lift-up lid, trough, run
 b.board(MT.oldwood,0,.36,1.62,.42,.035,1.42,'#8b7a60',.47);for(let i=0;i<6;i++)b.board(MT.wood,0,.17+i*.105,2.08-i*.2,.42,.025,.03,'#6d5a42',.47);
 b.board(MT.oldwood,1.75,.95,0,.62,.05,1.7,'#8b7a60');b.board(MT.oldwood,2.05,1.1,0,.04,.32,1.7,'#9a5140');for(const z of[-.85,-.28,.28,.85])b.board(MT.oldwood,1.75,1.12,z,.6,.36,.03,'#9a5140');
 for(let k=0;k<3;k++)for(let i=0;i<46;i++){const a=r()*6.3,d=.08+r()*.17;b.rod(MT.plain,[1.74+cos(a)*d,.99+r()*.07,(k-1)*.56+sin(a)*d],[1.74+cos(a+.9)*d,1.0+r()*.08,(k-1)*.56+sin(a+.9)*d],.006,mixc('#d9bd72','#a98a48',r()))}
 b.board(MT.oldwood,-2.6,.16,3.4,1.6,.04,.3,'#8b7a60');for(const z of[-.16,.16])b.board(MT.oldwood,-2.6,.22,3.4+z,1.6,.16,.03,'#7d6d55');
 const wire=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.strokeStyle='#c9ccc9';g.lineWidth=2.6;g.beginPath();g.moveTo(16,0);g.lineTo(16,16);g.lineTo(0,32);g.moveTo(16,16);g.lineTo(48,16);g.moveTo(48,0);g.lineTo(48,16);g.lineTo(64,32);g.moveTo(0,32);g.lineTo(16,48);g.lineTo(48,48);g.lineTo(64,32);g.moveTo(16,48);g.lineTo(16,64);g.moveTo(48,48);g.lineTo(48,64);g.stroke();const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t})();
 const g0=[],run=(x0,z0,x1,z1)=>{const L=hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(L/1.9)),ry=-Math.atan2(z1-z0,x1-x0);for(let i=0;i<=n;i++)b.board(MT.oldwood,lerp(x0,x1,i/n),.6,lerp(z0,z1,i/n),.085,1.45,.085,'#83735b',0,ry,(r()-.5)*.04);for(const y of[.12,1.26])b.board(MT.oldwood,(x0+x1)/2,y,(z0+z1)/2,L,.06,.045,'#83735b',0,ry);const p=new THREE.PlaneGeometry(L,1.15),u=p.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*L*7,u.getY(i)*8);const m=new THREE.Mesh(p,new THREE.MeshStandardMaterial({map:wire,alphaTest:.35,transparent:true,side:D,roughness:.4,metalness:.7}));m.position.set((x0+x1)/2,.69,(z0+z1)/2);m.rotation.y=ry;g0.push(m)};
 run(-4.4,1.0,-1.45,1.0);run(1.45,1.0,4.4,1.0);run(-4.4,1,-4.4,8.6);run(4.4,1,4.4,8.6);run(-4.4,8.6,-1.6,8.6);run(-.4,8.6,4.4,8.6);
 return done(b,...g0)}

export function hive(col){const b=new Batch();for(const x of[-.2,.2])for(const z of[-.2,.2])b.board(MT.oldwood,x,.17,z,.07,.36,.07,'#77684f');b.board(MT.paint,0,.37,.04,.5,.05,.66,'#b8b5a8');
 [[.52,.25],[.79,.25],[1.02,.17]].forEach(([y,h],i)=>{b.board(MT.paint,0,y,0,.46,h,.54,i===1?mixc(col,'#ffffff',.25):col,0,0,0,1.4);b.board(MT.plain,0,y+.03,.275,.13,.03,.012,'#3b342a')});b.board(MT.plain,0,.405,.273,.36,.02,.01,'#0c0a07');
 const lid=new Batch();lid.board(MT.metal,0,0,0,.52,.07,.6,'#b9bec0');const L=lid.build();L.position.y=1.14;const g=b.build();g.add(L);g.lid=L;
 const fb=new Batch();fb.board(MT.wood,0,.115,0,.44,.02,.03,'#caa36a');for(const x of[-.19,.19])fb.board(MT.wood,x,0,0,.018,.22,.03,'#caa36a');fb.board(MT.wood,0,-.105,0,.38,.015,.03,'#caa36a');const f=fb.build(),comb=new THREE.Mesh(box(.36,.2,.022),COMB);f.add(comb);f.position.y=1.0;f.visible=false;g.add(f);g.frame=f;return g}

export function shed(){const b=new Batch(),r=rng(31),W=4.6,H=2.3,Dp=4.4;for(let i=0;i<24;i++){const x=-W/2+(i+.5)*W/24,h=H+(1.1*(1-abs(x)/(W/2)));b.board(MT.oldwood,x,h/2,-Dp/2,W/24-.008,h,.03,mixc('#9b8c74','#6c604f',r()));if(abs(x)>1.55)b.board(MT.oldwood,x,h/2,Dp/2,W/24-.008,h,.03,mixc('#9b8c74','#6c604f',r()));else b.board(MT.oldwood,x,2.3+(h-2.3)/2,Dp/2,W/24-.008,h-2.3,.03,mixc('#9b8c74','#6c604f',r()))}
 for(const s of[-1,1]){for(let i=0;i<22;i++)b.board(MT.oldwood,s*W/2,H/2,-Dp/2+(i+.5)*Dp/22,.03,H,Dp/22-.008,mixc('#9b8c74','#6c604f',r()));for(let i=0;i<24;i++)b.board(MT.metal,s*1.26,H+.60,-Dp/2-.2+i*.2,2.85,.02+.014*(i%2),.205,i%7===3?'#7a4a2c':'#8f9596',0,0,-s*.447)}
 // open doors
 for(const s of[-1,1]){for(let i=0;i<8;i++)b.board(MT.oldwood,s*(1.6+.02),1.12,Dp/2+.1+i*.19,.03,2.15,.182,mixc('#a3553f','#7f4433',r()));b.board(MT.oldwood,s*1.59,1.7,Dp/2+.78,.03,.12,1.5,'#cfc8b8');b.board(MT.oldwood,s*1.59,.5,Dp/2+.78,.03,.12,1.5,'#cfc8b8')}
 b.board(MT.oldwood,-1.9,.85,-.6,.6,.06,2.4,'#7f6f58');for(const z of[-1.7,.5])b.board(MT.oldwood,-1.7,.42,z,.08,.85,.08,'#7f6f58');for(let i=0;i<4;i++)b.add(MT.metal,cyl(.07,.07,.2),M4(-2+.1*(i%2),.98,-1.4+i*.35),['#a3392c','#41627a','#c0a04a','#5c6b4e'][i]);b.add(MT.metal,cyl(.16,.18,.36),M4(1.7,.2,-1.4),'#a3392c');b.rod(MT.wood,[1.95,0,-1.95],[1.9,1.6,-2.1],.017,'#a07a4a');b.rod(MT.wood,[1.6,0,-1.9],[1.7,1.7,-2.12],.017,'#a07a4a');b.board(MT.metal,1.6,.16,-1.9,.24,.32,.03,'#7c8082');return b.build()}

export function stand(){const b=new Batch(),r=rng(21);for(const x of[-1.7,1.7])for(const z of[-.75,.75])b.board(MT.wood,x,1.2+(z<0?.12:0),z,.1,2.4+(z<0?.24:0),.1,'#8b6a45');
 for(let i=0;i<6;i++)b.board(MT.wood,0,.95-i*.0+0,-.5+i*.2,3.6,.045,.19,mixc('#a5814f','#84633c',r()));for(let i=0;i<5;i++)b.board(MT.wood,0,.14+i*.175,.62,3.5,.165,.03,mixc('#9a7748','#7b5c38',r()));for(const s of[-1,1])for(let i=0;i<5;i++)b.board(MT.wood,s*1.74,.14+i*.175,0,.03,.165,1.2,mixc('#9a7748','#7b5c38',r()));
 b.board(MT.wood,0,1.5,-.68,3.4,.04,.28,'#94714a');for(const x of[-1.6,0,1.6])b.board(MT.wood,x,1.3,-.72,.05,.4,.05,'#7b5c38');
 const c=(()=>{const c=document.createElement('canvas');c.width=512;c.height=64;const g=c.getContext('2d');for(let i=0;i<16;i++){g.fillStyle=i%2?'#efe8d8':'#a83a30';g.fillRect(i*32,0,32,64)}for(let i=0;i<900;i++){g.fillStyle=`rgba(60,45,30,${random()*.07})`;g.fillRect(random()*512,random()*64,random()*30,random()*6)}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t})();
 const p=new THREE.PlaneGeometry(4.1,2.3,40,10),a=p.attributes.position;for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),t=(y+1.15)/2.3;a.setXYZ(i,x,2.28+t*.52-.05*abs(sin(x*2.3))*(1-abs(t-.5)*2),1.15-t*2.15)}p.computeVertexNormals();const cl=new THREE.Mesh(p,new THREE.MeshStandardMaterial({map:c,roughness:.9,side:D}));cl.castShadow=cl.receiveShadow=true;
 const v=new THREE.PlaneGeometry(4.1,.24,64,1),w=v.attributes.position;for(let i=0;i<w.count;i++)if(w.getY(i)<0)w.setY(i,-.12+.05*abs(cos(w.getX(i)*PI/.512*2)));const va=new THREE.Mesh(v,cl.material);va.position.set(0,2.17,1.155);va.castShadow=true;
 const sg=textPlane(2.6,.52,(g,w,h)=>{g.fillStyle='#e9e0c8';g.fillRect(0,0,w,h);for(let i=0;i<200;i++){g.fillStyle=`rgba(110,85,50,${random()*.12})`;g.fillRect(0,random()*h,w,1)}g.fillStyle='#7a2c22';g.font=`800 ${h*.74}px ${F}`;g.textAlign='center';g.textBaseline='middle';g.fillText('FARM STAND',w/2,h*.54)},1024);sg.position.set(0,2.62,1.2);sg.rotation.x=-.05;b.board(MT.wood,0,2.62,1.17,2.72,.62,.035,'#7b5c38',-.05);
 const g=done(b,cl,va,sg);
 // goods show what is really for sale
 const goods={};const slot=(k,n,mk)=>{goods[k]=[];for(let i=0;i<n;i++){const m=mk(i);m.visible=false;g.add(m);goods[k].push(m)}};
 const E=ball(.026,12,10);E.scale(1,1.28,1);const em=[0xe9d3b4,0xc98f62,0xf4ede0].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.55}));
 slot('egg',24,i=>{const m=new THREE.Mesh(E,em[i%3]);m.position.set(-1.35+(i%6)*.075,1.01,.32-floor(i/6)*.085);m.castShadow=true;return m});
 slot('honey',10,i=>{const q=new THREE.Group(),j=new THREE.Mesh(cyl(.048,.05,.12),MT.honey),l=new Batch().add(MT.metal,cyl(.045,.045,.025),M4(0,.07,0),'#d2b562').build();j.castShadow=true;q.add(j,l);q.position.set(-.55+(i%5)*.13,1.035,.35-floor(i/5)*.16);return q});
 slot('apple',18,i=>{const m=new THREE.Mesh(ball(.042,12,9),new THREE.MeshStandardMaterial({color:[0xb3241e,0xc4432a,0x9e1f22][i%3],roughness:.35}));m.position.set(.35+(i%6)*.088,1.01+floor(i/12)*.06,.32-floor(i%12/6)*.09);m.castShadow=true;return m});
 slot('pumpkin',5,i=>{const m=pumpkin(.13);m.position.set(1.05+(i%3)*.26,.975,.3-floor(i/3)*.3);return m});
 slot('hay',4,i=>{const m=bale();m.position.set([2.35,2.35,-2.45,2.4][i],[.21,.62,.21,.21][i],[.5,.45,.4,-.35][i]);m.rotation.y=[.1,-.12,.3,1.4][i];return m});
 b.goods=goods;g.goods=goods;return g}
export function bale(){const b=new Batch(),r=rng(3+floor(random()*9));b.add(MT.plain,box(.78,.38,.42),null,'#b9994f',7);for(let i=0;i<130;i++){const s=floor(r()*3),x=(r()-.5)*.78,y=(r()-.5)*.38,z=(r()-.5)*.42,q=r()<.5?-1:1,p=s===0?[x,q*.19,z]:s===1?[x,y,q*.21]:[q*.39,y,z];b.rod(MT.plain,p,[p[0]+(r()-.5)*.16,p[1]+(r()-.5)*.05,p[2]+(r()-.5)*.12],.0035,mixc('#e0c578','#a5853f',r()))}for(const x of[-.2,.2]){b.board(MT.plain,x,0,0,.012,.392,.432,'#c4402f')}return b.build()}
export function pumpkin(R=.2){const g=sculpt((x,y,z)=>{const a=Math.atan2(z,x),q=hypot(x,z);return hypot(q-R*.35,(y-R*.72)*1.12)-R*(.68+.055*abs(cos(a*5)))+R*.1*ss(R*.3,0,q)},[-R*1.2,-.02,-R*1.2],[R*1.2,R*1.6,R*1.2],R/9,(x,y,z)=>mixc('#d9701c','#a84a10',(1-abs(cos(Math.atan2(z,x)*5)))*.9));return new Batch().add(MT.plain,g,null,0,3).rod(MT.plain,[0,R*1.15,0],[R*.12,R*1.62,0],R*.11,'#5d6b34',R*.08).build()}

export function yard(ground){const b=new Batch(),r=rng(12),x=[];
 // mailbox
 const gy=(X,Z)=>ground(X,Z);b.board(MT.oldwood,5.6,gy(5.6,38)+.55,38,.1,1.2,.1,'#75664f');b.add(MT.metal,cyl(.13,.13,.5,18),M4(5.6,gy(5.6,38)+1.27,38,PI/2),'#a83a30',2);b.board(MT.metal,5.6,gy(5.6,38)+1.2,38,.26,.14,.5,'#a83a30');b.board(MT.metal,5.76,gy(5.6,38)+1.38,38.05,.015,.2,.05,'#d8b13c');
 // washing line
 for(const X of[-1,7]){b.board(MT.oldwood,X,gy(X,-21)+1.15,-21,.11,2.4,.11,'#7e705a');b.board(MT.oldwood,X,gy(X,-21)+2.2,-21,.08,.08,1.1,'#7e705a')}for(const z of[-.45,.45])b.rod(MT.plain,[-1,gy(-1,-21)+2.24,-21+z],[7,gy(7,-21)+2.24,-21+z],.007,'#d9d6ce');
 // split-rail fence pieces along the road
 const post=(X,Z)=>b.board(MT.oldwood,X,gy(X,Z)+.5,Z,.13,1.15,.12,mixc('#8c806a','#6d6250',r()),(r()-.5)*.05,r(),(r()-.5)*.06);
 const rails=(x0,z0,x1,z1)=>{const n=Math.round(hypot(x1-x0,z1-z0)/2.7);for(let i=0;i<=n;i++){const X=lerp(x0,x1,i/n),Z=lerp(z0,z1,i/n);post(X,Z);if(i<n){const X2=lerp(x0,x1,(i+1)/n),Z2=lerp(z0,z1,(i+1)/n);for(const y of[.42,.82])b.rod(MT.oldwood,[X,gy(X,Z)+y+(r()-.5)*.07,Z],[X2,gy(X2,Z2)+y+(r()-.5)*.07,Z2],.045,mixc('#8c806a','#6d6250',r()),.04)}}};
 rails(-31,37.6,-.6,37.6);rails(6.6,37.6,8.2,37.6);rails(14.2,37.6,31,37.6);
 const g=b.build();const sheets=[];for(let i=0;i<4;i++){const s=new THREE.PlaneGeometry(1.45,1.55,18,16);const m=new THREE.Mesh(s,new THREE.MeshStandardMaterial({color:[0xf5f1e6,0xe9eef2,0xf4e9d4,0xdfe8ea][i],roughness:.95,side:D,emissive:0xf5f1e6,emissiveIntensity:.05}));m.position.set(.25+i*1.72,gy(3,-21)+2.24,-21+(i%2?.45:-.45));m.castShadow=m.receiveShadow=true;m.base=s.attributes.position.array.slice();sheets.push(m);g.add(m)}
 g.wave=t=>{for(const[i,m]of sheets.entries()){const a=m.geometry.attributes.position,o=m.base;for(let k=0;k<a.count;k++){const X=o[k*3],d=(.775-o[k*3+1])/1.55,g=.5+.5*sin(t*.6+i);a.setXYZ(k,X,-d*1.55*(1-.06*g*d),d*d*(.30*g+.13*sin(t*2.3+X*2.4+i*2)+.05*sin(t*5+X*6-d*5))+.02*sin(X*12)*d)}a.needsUpdate=true;m.geometry.computeVertexNormals()}};return g}

export function poles(gy){const b=new Batch();
 // power poles running to the horizon
 for(let i=-9;i<=9;i++){const X=i*38+12,Z=50,y=abs(X)<120?gy(X,Z):0;b.rod(MT.oldwood,[X,y-.3,Z],[X,y+8.6,Z],.14,'#5c4a38',.10);b.board(MT.oldwood,X,y+8,Z,.1,.12,2.1,'#5c4a38');for(const z of[-.95,0,.95]){b.add(MT.plain,cyl(.04,.05,.12,8),M4(X,y+8.13,Z+z),'#8aa09a');if(i<9)for(let k=0;k<8;k++){const f=t=>[X+38*t,y+8.2-4*1.1*t*(1-t),Z+z];b.rod(MT.plain,f(k/8),f((k+1)/8),.012,'#1b1b1b')}}}
 return b.build()}
export function road(){const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d'),r=rng(2);g.fillStyle='#6b6a66';g.fillRect(0,0,512,512);for(let i=0;i<26000;i++){const v=60+r()*110;g.fillStyle=`rgba(${v},${v},${v*.96},.5)`;g.fillRect(r()*512,r()*512,1+r()*2,1+r()*2)}g.strokeStyle='rgba(30,30,30,.55)';for(let i=0;i<9;i++){g.lineWidth=1+r()*2;g.beginPath();let x=r()*512,y=r()*512;g.moveTo(x,y);for(let k=0;k<12;k++){x+=(r()-.5)*70;y+=(r()-.5)*50;g.lineTo(x,y)}g.stroke()}g.fillStyle='rgba(212,170,60,.72)';for(const y of[244,262])for(let x=0;x<512;x+=4)if(r()>.12)g.fillRect(x,y+r()*1.4,4,7);g.fillStyle='rgba(225,222,210,.6)';for(const y of[22,484])for(let x=0;x<512;x+=4)if(r()>.2)g.fillRect(x,y,4,6);
 const t=new THREE.CanvasTexture(c);t.wrapS=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.repeat.x=200;const p=new THREE.PlaneGeometry(1300,6.4);p.rotateX(-PI/2);const m=new THREE.Mesh(p,new THREE.MeshStandardMaterial({map:t,roughness:.92,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));m.receiveShadow=true;return m}
export function saleSign(price){const b=new Batch();for(const x of[-.5,.5])b.board(MT.oldwood,x,.7,0,.08,1.5,.08,'#85755c');b.board(MT.wood,0,1.12,0,1.3,.8,.04,'#d9d2c0');const g=done(b);for(const s of[1,-1]){const t=textPlane(1.26,.76,(c,w,h)=>{c.fillStyle='#f3ecdb';c.fillRect(0,0,w,h);c.fillStyle='#a33427';c.textAlign='center';c.font=`900 ${h*.36}px ${F}`;c.fillText('LAND',w/2,h*.36);c.fillText('FOR SALE',w/2,h*.67);c.fillStyle='#2f3b33';c.font=`700 ${h*.24}px ${F}`;c.fillText('$'+price,w/2,h*.92)},512);t.position.set(0,1.12,s*.024);if(s<0)t.rotation.y=PI;g.add(t)}return g}
export function lotFence(segs,ground){const b=new Batch(),r=rng(55);for(const[x0,z0,x1,z1]of segs){const n=Math.round(hypot(x1-x0,z1-z0)/3);for(let i=0;i<=n;i++){const X=lerp(x0,x1,i/n),Z=lerp(z0,z1,i/n),y=ground(X,Z);b.board(MT.oldwood,X,y+.55,Z,.09,1.25,.09,mixc('#8c806a','#665b49',r()),(r()-.5)*.08,r(),(r()-.5)*.08);if(i<n){const X2=lerp(x0,x1,(i+1)/n),Z2=lerp(z0,z1,(i+1)/n),y2=ground(X2,Z2);for(const h of[.35,.7,1.05])b.rod(MT.metal,[X,y+h,Z],[X2,y2+h,Z2],.0055,'#8b8b86')}}}return b.build()}

// ---------- hands ----------
export function hand(s){ // gripping a bar that runs along x. thumb toward -x*s
 const K=[[-.034,.030,.018],[-.0115,.034,.012],[.0115,.033,.013],[.033,.028,.020]],L=[.92,1,.96,.8];
 const f=(x,y,z)=>{x*=s;let d=1;K.forEach(([kx,ky,kz],i)=>{const l=L[i];d=smin(d,cap(x,y,z,[kx,ky,kz],[kx*.72,.021,.092],.0125,.0155),.022)});
  d=smin(d,cap(x,y,z,[-.004,.012,.085],[0,.012,.15],.0245,.0225),.03);d=smin(d,ell(x,y,z,-.026,.006,.062,.019,.017,.032),.02);
  let fg=1;K.forEach(([kx,ky,kz],i)=>{const l=L[i],a=[kx,ky,kz],b=[kx*1.02,.021*l+.004,-.026*l],c=[kx*1.0,-.012*l,-.031*l],e=[kx*.97,-.027*l,-.008];let q=smin(cap(x,y,z,a,b,.0112,.0098),cap(x,y,z,b,c,.0098,.0088),.006);q=smin(q,cap(x,y,z,c,e,.0088,.0078),.005);fg=min(fg,q)});
  let th=smin(cap(x,y,z,[-.034,.006,.062],[-.055,.012,.030],.0145,.0118),cap(x,y,z,[-.055,.012,.030],[-.050,.012,-.006],.0116,.0092),.01);
  d=smin(d,fg,.007);d=smin(d,th,.012);for(let i=0;i<3;i++){const X=K[i][0]*.8+.008;d+=.0016*Math.exp(-(((x-X)/.0028)**2))*ss(.10,.04,z)*(y>.02?-1:0)}return d};
 const g=sculpt(f,[-.082,-.045,-.05],[.082,.062,.165],.0031,(x,y,z)=>{const k=min(...K.map(q=>hypot(x*s-q[0],z-q[2])));return mixc(mixc('#b97a55','#a8684a',vn(x*160+9,z*160)),'#c0644c',.38*ss(.016,.004,k)+(z<-.02?.18:0))});
 return new Batch().add(MT.skin,g,null,0,16).build()}
export function forearm(){const g=sculpt((x,y,z)=>smin(cap(x,y,z,[0,0,0],[0,.004,.13],.0235,.037),cap(x,y,z,[0,.004,.13],[0,0,.30],.037,.040),.03),[-.06,-.06,-.03],[.06,.06,.33],.007,(x,y,z)=>mixc('#b97a55','#a56a4b',vn(x*60,z*40+8)));return new Batch().add(MT.skin,g,null,0,14).build()}
const plaid=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.fillStyle='#8e2220';g.fillRect(0,0,256,256);const st=(p,w,col)=>{g.fillStyle=col;g.fillRect(p,0,w,256);g.fillRect(0,p,256,w)};st(0,58,'rgba(28,20,24,.55)');st(128,58,'rgba(28,20,24,.55)');st(92,7,'rgba(235,222,200,.75)');st(220,7,'rgba(235,222,200,.75)');st(26,5,'rgba(190,120,60,.5)');for(let i=0;i<256;i+=2){g.fillStyle='rgba(0,0,0,.10)';g.fillRect(i,0,1,256);g.fillRect(0,i,256,1)}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.repeat.set(1.6,2);return t})();
export function sleeve(){const g=new THREE.CylinderGeometry(.054,.072,.42,28,30,true),a=g.attributes.position;for(let i=0;i<a.count;i++){const y=a.getY(i),x=a.getX(i),z=a.getZ(i),t=Math.atan2(z,x),k=1+.07*sin(y*46+sin(t*2)*2.2)+.045*sin(t*3+y*22)+(y>.17?.16:0);a.setXYZ(i,x*k,y,z*k)}g.computeVertexNormals();g.rotateX(-PI/2);g.translate(0,0,.21);const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:plaid,roughness:.93,side:D}));m.castShadow=m.receiveShadow=true;const q=new THREE.Group();q.add(m);return q}
export function watch(){const b=new Batch();b.add(MT.plain,tor(.0265,.004,8,24),M4(0,.008,0,0,0,0,V(1,.98,2.6)),'#4a2d1c',6);b.add(MT.chrome,cyl(.0175,.0175,.009,24),M4(0,.0375,0),'#d9c9a0');b.add(MT.fresh,cyl(.015,.015,.0095,24),M4(0,.038,0),'#f6f2e6');b.board(MT.plain,0,.0434,-.004,.0014,.0008,.010,'#111');b.board(MT.plain,.004,.0434,0,.008,.0008,.0014,'#111');return b.build()}
// two-part arm from wrist to shoulder
export function arm(s,withWatch){const g=new THREE.Group(),h=hand(s),f=forearm(),sl=sleeve();g.add(h,f,sl);g.hand=h;let w;if(withWatch){w=watch();g.add(w)}
 const W=V(),E=V(),q=new THREE.Quaternion(),Z=V(0,0,1),d=V();
 g.pose=(m,sh)=>{h.matrixAutoUpdate=false;h.matrix.copy(m);W.set(0,.012,.145).applyMatrix4(m);d.copy(sh).sub(W);const L=d.length(),l1=.27,out=V(s*.5,-.75,.1).normalize(),mid=min(L*.5,l1*.96),hgt=sqrt(max(.0004,l1*l1-mid*mid));E.copy(W).addScaledVector(d.normalize(),mid).addScaledVector(out,hgt);
  const put=(o,a,b)=>{o.position.copy(a);const e=b.clone().sub(a);const l=e.length();q.setFromUnitVectors(Z,e.normalize());o.quaternion.copy(q);return l};put(f,W,E);if(w){put(w,W.clone().lerp(E,.07),E)}
  const a=W.clone().lerp(E,.62);const l=put(sl,a,E);sl.scale.z=1;const t=E.clone();if(!g.upper){g.upper=sleeve();g.add(g.upper)}const l2=put(g.upper,E.clone().lerp(sh,-.04),sh);g.upper.scale.set(1.12,1.12,max(.4,l2/.40));sl.scale.set(.86,.86,max(.2,(l+.03)/.42))};return g}

// ---------- riding mowers ----------
export const MOWERS=[
 {name:'Rusty Red Rider',r:0.95,v:3.7,col:'#a3281f',col2:'#6f1a14',wear:.34},
 {name:'Restored Red Rider',r:1.2,v:4.4,col:'#c01f17',col2:'#8c1510',wear:.04},
 {name:'Field Boss 60',r:1.5,v:5.4,col:'#e07a12',col2:'#30353a',wear:0},
 {name:'Twin Blade 84',r:1.9,v:6.6,col:'#1f5d3a',col2:'#d9b23a',wear:0}];
// how far ahead of the seat the reel sits
export const DECK=()=>2.3;
export function mower(tier){const T=MOWERS[tier],b=new Batch(),body=mat({color:0xffffff,rough:.33,metal:.15,vary:.14,wear:T.wear,wearColor:0x6a3a20,bump:.5}),dw=.62,R=T.r,DZ=-DECK(tier);
 const hood=sculpt((x,y,z)=>{const t=ss(-1.12,-.50,z),w=lerp(.18,.25,t),h=lerp(.12,.19,t);let d=rbox(x,y,z,0,.50+t*.06,-.79,w,h,.31,.07);d=max(d,-(rbox(x,y,z,0,.46,-1.11,w-.05,.07,.04,.02)));for(const s of[-1,1])d+=.006*Math.exp(-(((x-s*.115)/.012)**2))*(y>.58?1:0);return d},[-.32,.30,-1.15],[.32,.9,-.48],.017,(x,y,z)=>y<.46?T.col2:T.col);
 b.add(body,hood,null,0,2.2);
 for(const s of[-1,1])for(let i=0;i<7;i++)b.board(MT.plain,s*.15,.672+i*.011,-.93+i*.045,.12,.006,.018,'#160f0d',.0,0,-s*.07);
 for(let i=0;i<5;i++)b.board(MT.plain,0,.40+i*.030,-1.085,.25,.012,.02,'#1b1b1b');for(const s of[-1,1]){b.add(MT.chrome,cyl(.05,.05,.03,20),M4(s*.11,.56,-1.085,PI/2),'#e8e8e8');b.add(MT.lit,ball(.036,14,8),M4(s*.11,.56,-1.092,0,0,0,V(1,1,.4)),'#fff4d6')}
 b.add(MT.chrome,cyl(.042,.046,.035,20),M4(0,.755,-.62),'#d5d8da');b.add(MT.chrome,cyl(.022,.026,.025,16),M4(0,.782,-.62),'#aab0b4');
 // dash
 b.board(body,0,.80,-.47,.56,.20,.07,T.col2,-.55);b.board(body,0,.52,-.44,.36,.46,.10,T.col,-.1);
 const dash=textPlane(.50,.17,(g,w,h)=>{g.fillStyle='#17181a';g.fillRect(0,0,w,h);const dial=(x,y,r,a)=>{g.fillStyle='#e9e4d2';g.beginPath();g.arc(x,y,r,0,7);g.fill();g.strokeStyle='#9a9a94';g.lineWidth=r*.13;g.stroke();g.strokeStyle='#222';g.lineWidth=2;for(let i=0;i<9;i++){const t=2.4+i*.55;g.beginPath();g.moveTo(x+cos(t)*r*.7,y+sin(t)*r*.7);g.lineTo(x+cos(t)*r*.88,y+sin(t)*r*.88);g.stroke()}g.strokeStyle='#b3261c';g.lineWidth=4;g.beginPath();g.moveTo(x,y);g.lineTo(x+cos(a)*r*.72,y+sin(a)*r*.72);g.stroke()};dial(w*.13,h*.5,h*.34,4.2);dial(w*.33,h*.52,h*.24,5.4);g.fillStyle='#050505';g.fillRect(w*.62,h*.24,w*.19,h*.27);g.fillStyle='#d8cfae';g.font=`700 ${h*.24}px monospace`;g.fillText('04873',w*.627,h*.46);g.fillStyle='#c9c4b4';g.font=`700 ${h*.13}px ${F}`;g.fillText('HOURS',w*.67,h*.68);for(let i=0;i<3;i++){g.fillStyle=['#c33','#dda53a','#4a9b52'][i];g.beginPath();g.arc(w*(.86+i*.045),h*.35,h*.055,0,7);g.fill()}g.fillStyle='#b8b3a2';g.fillText('SLOW   FAST',w*.8,h*.78)},1024);dash.position.set(0,.815,-.432);dash.rotation.x=-.55;
 b.rod(MT.chrome,[.21,.76,-.42],[.25,.93,-.36],.008,'#c8c8c8');b.add(MT.plain,ball(.026),M4(.252,.945,-.355),'#1b1b1b');b.rod(MT.chrome,[-.22,.76,-.42],[-.25,.9,-.37],.007,'#c8c8c8');b.add(MT.plain,ball(.02),M4(-.252,.912,-.366),'#d8a21c');
 // frame, footplates, deck
 b.board(body,0,.33,-.45,.34,.12,1.3,T.col2);for(const s of[-1,1])b.board(MT.rubber,s*.31,.30,-.30,.26,.03,.46,'#26262a');
 const deck=sculpt((x,y,z)=>{let d=rbox(x,y,z,0,.17,-.38,dw*.86,.065,.33,.05);d=smin(d,rbox(x,y,z,0,.235,-.38,dw*.5,.03,.22,.03),.05);return smin(d,rbox(x,y,z,dw*.92,.15,-.38,.16,.05,.15,.03),.05)},[-dw-.05,.06,-.76],[dw+.18,.3,0],.022,()=>T.col);b.add(body,deck,null,0,2);

 // the cutting reel rides out front on two arms
 for(const s of[-1,1]){b.rod(MT.metal,[s*.27,.34,-.5],[s*.42,.44,DZ+.55],.028,'#2a2d30');b.rod(MT.metal,[s*.42,.44,DZ+.55],[s*min(.62,R*.62),.40,DZ],.026,'#2a2d30');b.add(body,sculpt((x,y,z)=>max(hypot((y-.20)*.95,(z-DZ)*.9)-.20,abs(x-s*(R+.045))-.022)-.012,[s*(R+.045)-.06,-.02,DZ-.27],[s*(R+.045)+.06,.46,DZ+.27],.014,()=>T.col),null,0,2);b.add(MT.chrome,cyl(.05,.05,.03,18),M4(s*(R+.085),.20,DZ,0,0,PI/2),'#d5d8da')}
 b.rod(body,[-R-.04,.40,DZ+.02],[R+.04,.40,DZ+.02],.026,T.col);b.rod(MT.rubber,[-R,.055,DZ+.20],[R,.055,DZ+.20],.05,'#1b1a19');
 // fenders and seat
 const fend=sculpt((x,y,z)=>{const a=abs(x);let d=rbox(x,y,z,0,.56,.36,.47,.04,.33,.04);d=smin(d,rbox(a,y,z,.40,.54,.40,.115,.09,.30,.08),.08);return max(d,-(hypot(y-.27,z-.42)-.285)*(a>.27?1:-9))},[-.55,.38,0],[.55,.68,.76],.02,()=>T.col);b.add(body,fend,null,0,2);
 const seat=sculpt((x,y,z)=>{let d=rbox(x,y,z,0,.68,.33,.225,.05,.22,.05);d=smin(d,rbox(x,y-.12*(x*x*9),z-.16*(y-.75),0,.92,.53,.215,.19,.035,.05),.07);return d+.004*sin(z*90)*(y<.75?1:0)},[-.28,.6,.05],[.28,1.18,.66],.02,()=>'#1d1c1e');b.add(MT.rubber,seat,null,0,3);
 const g=done(b,dash);g.wheels=[];{const p=new Batch(),n=7,sg=Math.round(R*9);for(let i=0;i<n;i++)for(let k=0;k<sg;k++){const A=i/n*PI*2+k/sg*1.5*R,B=i/n*PI*2+(k+1)/sg*1.5*R,x=-R+k/sg*2*R,X=-R+(k+1)/sg*2*R;p.rod(MT.chrome,[x,cos(A)*.155,sin(A)*.155],[X,cos(B)*.155,sin(B)*.155],.013,i?'#c9ccce':'#f2c230',undefined,5)}p.rod(MT.metal,[-R,0,0],[R,0,0],.022,'#33373a');for(let k=0;k<5;k++)p.add(MT.metal,cyl(.13,.13,.012,20),M4(-R*.92+k*R*.46,0,0,0,0,PI/2),T.col);const m=p.build();m.position.set(0,.205,DZ);g.add(m);g.reel=m}
 const wheel=(x,z,R,W,st)=>{const w=new Batch(),n=22;w.add(MT.rubber,tor(R-W*.42,W*.45,12,28),M4(0,0,0,0,PI/2,0,V(1,1,1.05)),'#1b1a19',4);for(let i=0;i<n;i++)for(const s of[-1,1]){const a=(i+(s>0?.5:0))/n*PI*2;w.board(MT.rubber,s*W*.2,cos(a)*(R-.006),sin(a)*(R-.006),W*.44,.022,.03,'#201f1e',a,s*.45,0,2)}w.add(MT.fresh,cyl(R*.52,R*.52,W*.62,20),M4(0,0,0,0,0,PI/2),tier===2?'#d9d9d4':tier===3?'#d9b23a':'#ddd3b8',3);w.add(MT.chrome,cyl(R*.14,R*.14,W*.72,14),M4(0,0,0,0,0,PI/2),'#8f8f8f');const p=new THREE.Group(),m=w.build();p.add(m);p.position.set(x,R,z);p.spin=m;p.R=R;p.steer=st;g.add(p);g.wheels.push(p)};
 for(const s of[-1,1]){wheel(s*.42,.42,.27,.21,false);wheel(s*.40,-.80,.19,.15,true)}
 // steering wheel
 const st=new Batch();st.add(MT.rubber,tor(.185,.0155,12,44),null,'#161517',3);for(const a of[PI/2,PI/2+2.1,PI/2-2.1])st.rod(MT.chrome,[0,0,-.02],[cos(a)*.178,sin(a)*.178,0],.0075,'#c4c6c8');st.add(MT.plain,cyl(.036,.042,.03,20),M4(0,0,-.012,PI/2),'#1c1b1d');st.add(MT.fresh,cyl(.024,.024,.012,20),M4(0,0,.006,PI/2),T.col);const sw=new THREE.Group(),sp=st.build();sw.add(sp);sw.position.set(0,.955,-.235);sw.rotation.x=-.78;g.add(sw);g.sw=sp;const col=new Batch();col.rod(MT.plain,[0,.945,-.245],[0,.72,-.46],.018,'#1c1b1d');g.add(col.build());
 // driver's legs in jeans
 const jean=mat({color:0xffffff,rough:.95,vary:.5,bump:1.6}),lb=new Batch(),lg=sculpt((x,y,z)=>{const a=abs(x);let d=smin(cap(a,y,z,[.10,.80,.36],[.20,.83,-.04],.092,.074),cap(a,y,z,[.20,.83,-.04],[.27,.42,-.24],.072,.058),.05);return d+.0035*sin(z*60+a*30)*sin(y*50)},[-.4,.3,-.36],[.4,.95,.5],.0165,(x,y,z)=>mixc('#33496e','#54709a',.7*ss(.10,.0,abs(z+.04))*ss(.8,.9,y)+vn(x*40,z*40)*.3));lb.add(jean,lg,null,0,9);const bt=sculpt((x,y,z)=>{const a=abs(x);return smin(rbox(a,y,z,.28,.365,-.36,.05,.04,.13,.035),cap(a,y,z,[.275,.38,-.25],[.27,.46,-.25],.052),.04)},[-.4,.3,-.54],[.4,.54,-.15],.016,()=>'#5b3a22');lb.add(MT.plain,bt,null,0,6);g.legs=lb.build();g.legs.visible=false;g.add(g.legs);
 // only for the shadow: the driver's body and straw hat
 const sm=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}),sh=new THREE.Group();const add=(q,x,y,z,sx=1,sy=1,sz=1)=>{const m=new THREE.Mesh(q,sm);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;sh.add(m)};add(new THREE.CapsuleGeometry(.19,.36,6,14),0,1.06,.40,1,1,.7);add(ball(.115),0,1.56,.36);add(cyl(.27,.27,.015,24),0,1.62,.36);add(cyl(.10,.125,.13,16),0,1.68,.36);sh.visible=false;g.add(sh);g.body=sh;
 g.eye=V(0,1.80,.34);return g}

// ---------- hens ----------
export function hen(i){const c=[['#a4552c','#7a3a1d','#2c1a12'],['#efe6d6','#d8c9b0','#e6dccb'],['#3a322c','#1f1a18','#0f1a16'],['#c2843f','#8f5a2a','#3a241a'],['#8d8a84','#4c4a48','#222']][i%5];
 const body=sculpt((x,y,z)=>{let d=ell(x,y,z,0,.21,.01,.088,.092,.135);d=smin(d,ell(x,y,z,0,.215,.085,.072,.082,.07),.05);d=smin(d,cap(x,y,z,[0,.25,.11],[0,.335,.145],.052,.034),.045);d=smin(d,cap(x,y,z,[0,.25,-.09],[0,.36,-.19],.045,.018),.05);const w=ell(abs(x),y,z,.082,.215,-.01,.022,.06,.10);d=smin(d,w,.012);d=smin(d,cap(abs(x),y,z,[.04,.16,.02],[.045,.10,.015],.036,.016),.03);return d+.0022*sin(z*150+y*70)*(y<.3?1:.4)},[-.14,.06,-.24],[.14,.4,.22],.0095,(x,y,z)=>z<-.13?c[2]:abs(x)>.08&&y<.27?c[1]:mixc(c[0],c[1],.6*vn(x*70+9,z*60+y*50)));
 const g=new THREE.Group(),bb=new Batch().add(MT.feather,body,null,0,9);for(let k=0;k<9;k++){const a=(k-4)*.13;bb.add(MT.feather,ell2(.011,.085,.03),M4(sin(a)*.05,.385,-.205,-.55,0,-a*1.1),c[2],12)}g.add(bb.build());
 const h=new Batch(),hd=sculpt((x,y,z)=>smin(ell(x,y,z,0,.0,.0,.03,.034,.036),cap(x,y,z,[0,-.02,-.01],[0,-.09,-.035],.028,.042),.03),[-.06,-.14,-.09],[.06,.05,.05],.0075,()=>c[0]);h.add(MT.feather,hd,null,0,10);h.add(MT.plain,new THREE.ConeGeometry(.011,.034,8),M4(0,-.003,.047,PI/2),'#d9a13b');for(let k=0;k<4;k++)h.add(MT.plain,ell2(.0045,.017-abs(k-1.4)*.003,.012),M4(0,.042-abs(k-1)*.004,.022-k*.016),'#c01d1a',9);for(const s of[-1,1]){h.add(MT.plain,ell2(.005,.016,.008),M4(s*.009,-.034,.030),'#c01d1a');h.add(MT.chrome,ball(.0052,8,6),M4(s*.0275,.008,.014),'#1a0d05')}
 g.head=h.build();g.head.position.set(0,.375,.155);g.add(g.head);g.legs=[-1,1].map(s=>{const l=new Batch();l.rod(MT.plain,[0,0,0],[0,-.10,0],.006,'#d6a23a');for(const a of[-.5,0,.5,PI])l.rod(MT.plain,[0,-.10,0],[sin(a)*.042,-.107,cos(a)*.042],.0042,'#d6a23a',.003);const e=l.build();e.position.set(s*.042,.11,.012);g.add(e);return e});return g}
export const ell2=(a,b,c)=>{const g=ball(1,12,9);g.scale(a,b,c);return g};

// ---------- passing cars ----------
export function vehicle(k){const pick=k%3===1,cols=['#3f6f8f','#a63a2c','#6c8a63','#d8d3c4','#c49a3a','#4a4f58'],c=cols[k%6],b=new Batch(),E=(pts,w,bv)=>{const g=new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p=>new THREE.Vector2(...p))),{depth:w-bv*2,bevelSize:bv,bevelThickness:bv,bevelSegments:3,curveSegments:4});g.translate(0,0,-w/2+bv);return g};
 b.add(MT.car,E(pick?[[-2.4,.45],[-2.45,.95],[-.35,1.0],[.95,1.0],[2.25,.92],[2.4,.75],[2.4,.42]]:[[-2.2,.42],[-2.25,.85],[-1.5,.98],[.95,.96],[2.1,.82],[2.25,.6],[2.2,.38]],1.75,.07),null,c,.5);
 b.add(MT.car,E(pick?[[-.45,1.0],[-.35,1.62],[.55,1.62],[1.05,1.0]]:[[-1.75,.95],[-1.1,1.42],[.2,1.42],[1.0,.95]],1.5,.08),null,c,.5);const gl=E(pick?[[-.32,1.08],[-.27,1.54],[.5,1.54],[.88,1.08]]:[[-1.45,1.0],[-1.0,1.36],[.15,1.36],[.75,1.0]],1.53,.02);b.add(MT.chrome,gl,null,'#0c1114',.5);
 const ws=E(pick?[[.62,1.55],[.98,1.08],[1.0,1.09],[.64,1.56]]:[[.27,1.38],[.9,1.0],[.92,1.01],[.29,1.39]],1.34,.01);b.add(MT.chrome,ws,null,'#0c1114',.5);if(pick){b.board(MT.car,-1.42,.92,0,1.85,.14,1.5,'#22201d')}
 for(const s of[-1,1]){b.board(MT.chrome,2.3,.72,s*.6,.08,.13,.28,'#fff7e0');b.board(MT.car,-2.3,.78,s*.68,.06,.14,.2,'#a3150f')}b.board(MT.chrome,2.38,.45,0,.09,.13,1.7,'#b8bcc0');b.board(MT.chrome,-2.36,.47,0,.09,.13,1.7,'#b8bcc0');const g=b.build();g.wheels=[];for(const x of[-1.45,1.42])for(const s of[-1,1]){const w=new Batch();w.add(MT.rubber,cyl(.35,.35,.22,24),M4(0,0,0,PI/2),'#1a1a1a',2);w.add(MT.chrome,cyl(.19,.19,.232,16),M4(0,0,0,PI/2),'#aab0b4');for(let i=0;i<5;i++)w.board(MT.plain,cos(i*1.257)*.11,sin(i*1.257)*.11,0,.05,.05,.24,'#2a2a2a');const m=w.build();m.position.set(x,.35,s*.78);g.add(m);g.wheels.push(m)}
 const h=new THREE.Group();h.add(g);g.rotation.y=0;h.wheels=g.wheels;return h}

// ---------- your work truck and trailer. They point along +x ----------
export function rig(load){const g=new THREE.Group(),t=vehicle(1);g.add(t);for(const s of[1,-1]){const d=textPlane(1.5,.42,(c,w,h)=>{c.fillStyle='#a63a2c';c.fillRect(0,0,w,h);c.fillStyle='#f6ecd6';c.textAlign='center';c.font=`900 ${h*.5}px ${F}`;c.fillText('BACK FORTY',w/2,h*.47);c.font=`700 ${h*.34}px ${F}`;c.fillText('LAWN CARE',w/2,h*.85)},512);d.position.set(.35,.76,s*.886);if(s<0)d.rotation.y=PI;g.add(d)}
 const b=new Batch(),r=rng(4);b.rod(MT.metal,[-2.4,.45,0],[-3.3,.45,0],.04,'#3a3d40');for(let i=0;i<9;i++)b.board(MT.oldwood,-4.9,.52,-.8+i*.2,3.3,.05,.19,mixc('#94836a','#6f614d',r()));
 for(const z of[-.95,.95]){b.board(MT.metal,-4.9,.5,z,3.4,.12,.07,'#2c2f31');b.board(MT.metal,-4.9,.86,z,3.4,.05,.05,'#2c2f31');for(const x of[-6.55,-5.45,-4.35,-3.25])b.board(MT.metal,x,.68,z,.05,.4,.05,'#2c2f31');b.add(MT.rubber,cyl(.30,.30,.2,22),M4(-5.1,.30,z*1.12,PI/2),'#1a1a1a',2);b.add(MT.chrome,cyl(.15,.15,.21,14),M4(-5.1,.30,z*1.12,PI/2),'#b8bcc0')}
 b.board(MT.metal,-7.25,.30,0,1.45,.04,1.8,'#3a3d40',0,0,.36);b.add(MT.metal,cyl(.13,.15,.32),M4(-3.6,.72,.6),'#a3392c');b.rod(MT.wood,[-3.45,.6,-.7],[-5.1,.72,-.72],.018,'#a07a4a');g.add(b.build());g.wheels=t.wheels;return g}

// ---------- hand tools ----------
export const tools={
 scoop(){const b=new Batch();b.rod(MT.wood,[0,0,0],[0,0,-.16],.013,'#a57b48');b.add(MT.metal,sculpt((x,y,z)=>max(abs(rbox(x,y,z,0,0,-.25,.058,.045,.085,.035))-.0035,y-.018),[-.08,-.07,-.36],[.08,.05,-.14],.007,()=>'#b7bcbe'));b.add(MT.plain,ell2(.048,.022,.07),M4(0,.0,-.25),'#caa04e',26);const g=b.build();return g},
 basket(){const b=new Batch(),R=.13;for(let j=0;j<7;j++)for(let i=0;i<26;i++){const a=i/26*PI*2,q=R*(.74+j*.045);b.add(MT.wood,cyl(.0075,.0075,PI*2*q/26*1.12,6),M4(cos(a)*(q+(i+j)%2*.006),-.27+j*.021,sin(a)*(q+(i+j)%2*.006),0,-a,PI/2+.0,1).multiply(M4(0,0,0,PI/2)),mixc('#b58a50','#8a6233',random()),3)}b.add(MT.wood,cyl(.095,.095,.012,20),M4(0,-.278,0),'#8a6233');b.add(MT.wood,tor(R,.0085,8,28,PI),M4(0,-.135,0,0,PI/2,0),'#a07642',4);const g=b.build();g.eggs=[];for(let i=0;i<12;i++){const m=new THREE.Mesh(ball(.026,12,9),new THREE.MeshStandardMaterial({color:[0xe9d3b4,0xc98f62,0xf4ede0][i%3],roughness:.55}));m.scale.y=1.25;m.rotation.set(1.2,i,0);const a=i*2.4,q=.022*sqrt(i);m.position.set(cos(a)*q,-.225+(i>6?.03:0),sin(a)*q);m.visible=false;g.add(m);g.eggs.push(m)}g.children.forEach(c=>c.position.z-=.0);return g},
 smoker(){const b=new Batch();b.add(MT.metal,cyl(.05,.055,.15,20),M4(0,-.02,-.14),'#a9b0b2');b.add(MT.metal,new THREE.ConeGeometry(.052,.09,20),M4(0,.095,-.155,-.35),'#a9b0b2');b.board(MT.plain,0,-.01,-.055,.10,.13,.045,'#6d3b24');b.rod(MT.metal,[0,-.02,-.05],[0,0,0],.008,'#777');return b.build()},
 trimmer(){const b=new Batch();b.rod(MT.metal,[0,.03,.32],[0,-.46,-.98],.0125,'#c9ccce');b.add(MT.fresh,sculpt((x,y,z)=>smin(rbox(x,y,z,0,.10,.42,.055,.06,.085,.03),cap(x,y,z,[0,.03,.30],[0,.05,.40],.03),.04),[-.1,-.03,.22],[.1,.2,.55],.011,(x,y)=>y>.11?'#26282a':'#d9691e'),null,0,6);b.add(MT.rubber,cyl(.02,.02,.14,12),M4(0,0,0,0,0,PI/2),'#1b1b1b');b.add(MT.fresh,cyl(.15,.19,.035,26,1),M4(0,-.475,-1.02),'#d9691e');b.add(MT.plain,cyl(.045,.045,.06,16),M4(0,-.51,-1.02),'#1c1c1c');const g=b.build(),sp=new THREE.Mesh(new THREE.CircleGeometry(.21,26),new THREE.MeshBasicMaterial({color:0xcfd8c0,transparent:true,opacity:.22,side:D,depthWrite:false}));sp.rotation.x=-PI/2;sp.position.set(0,-.535,-1.02);g.add(sp);g.spin=sp;return g},
 jar(){const b=new Batch();b.add(MT.metal,cyl(.043,.043,.024,20),M4(0,.035,-.06),'#d2b562');const g=b.build(),j=new THREE.Mesh(cyl(.046,.048,.12,20),MT.honey);j.position.set(0,-.035,-.06);g.add(j);return g}};

// ---------- birds ----------
export function birds(){const n=34,g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,.0,.5, .10,0,.05, -.10,0,.05, 0,0,-.45, .10,0,.18, .5,0,.10, .10,0,-.12, .5,0,.10, 1,0,-.18, .45,0,-.10, .10,0,-.12, -.10,0,.18, -.5,0,.10, -.10,0,-.12, -1,0,-.18, -.45,0,-.10],3));g.setIndex([0,2,1,1,2,3,4,6,5,5,6,9,5,9,8,11,12,13,12,15,13,12,14,15]);
 const a=new Float32Array(n*4),r=rng(6);for(let i=0;i<n;i++){a[i*4]=r();a[i*4+1]=r();a[i*4+2]=r();a[i*4+3]=i<22?0:i<31?1:2}g.setAttribute('b',new THREE.InstancedBufferAttribute(a,4));
 const m=new THREE.ShaderMaterial({side:D,uniforms:{t:{value:0},c:{value:V()},l:{value:V(1,1,1)}},vertexShader:`attribute vec4 b;uniform float t;uniform vec3 c;varying float h;
 vec3 path(float q){if(b.w<.5){float s=q*.055;vec3 o=vec3(cos(s)*85.,34.+8.*sin(s*2.3),sin(s*.83)*75.-20.);vec3 f=normalize(vec3(-sin(s)*85.,0.,cos(s*.83)*62.));vec3 r=vec3(f.z,0.,-f.x);float k=floor(b.x*21.99),sd=mod(k,2.)*2.-1.;return o+r*sd*(1.+k*.85)+vec3(0.,sin(q*.9+b.y*6.)*.7,0.)-f*(1.+k*1.0)+b.xyz*2.;}
  if(b.w<1.5){float s=q*(.13+b.x*.07)+b.y*40.;return vec3(sin(s)*(22.+30.*b.z)+sin(s*2.7)*7.,7.+b.x*8.+3.*sin(s*3.1),cos(s*.77+b.x*5.)*(20.+26.*b.y));}
  float s=q*.11+b.y*30.;return vec3(cos(s)*(16.+b.x*14.)+b.z*60.-30.,42.+b.x*18.,sin(s)*(16.+b.x*14.)-40.);}
 void main(){vec3 p=path(t),n=path(t+.12);vec3 f=normalize(n-p+vec3(1e-5)),r=normalize(cross(f,vec3(0.,1.,0.))),u=cross(r,f);float w=b.w<.5?6.5:b.w<1.5?17.:1.1,s=b.w<.5?.62:b.w<1.5?.17:1.05;float fl=b.w<1.5?sin(t*w+b.x*20.)*step(-.35,sin(t*(.7+b.y)+b.z*9.)):.05;float a=abs(position.x);vec3 q=position;q.y+=a*(b.w>1.5?.28:fl*.85+.15)-a*a*fl*.2;h=.5+.5*q.y;vec3 wp=p+(r*q.x+u*q.y+f*q.z)*s;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,fragmentShader:'uniform vec3 l;varying float h;void main(){gl_FragColor=vec4(vec3(.05,.045,.045)*(.5+h)*l,1.);}'});const e=new THREE.Mesh(g,m);e.frustumCulled=false;return e}
