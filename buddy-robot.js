// Earnly Buddy, the robot himself: an original character drawn in code. No picture files, no outside services.
import * as T from './arcade-three.module.min.js?v=buddy-1';
export const COLORS=[['Apricot','#ff7a2e','#fff0d8'],['Sky','#1f86dc','#eef8ff'],['Berry','#dc2f6d','#ffe9ef'],['Mint','#159a70','#eafff5'],['Lilac','#7a4fd0','#f5eeff']];
const PHOTO_GAP=110;
export function createRobot(host,{onTap=()=>{},topGap=150}={}){
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches||document.documentElement.classList.contains('reduce-motion');
let clock=0,last=performance.now(),pending=0,act='',rest='happy',held=false,talk=0,photoOn=false,scale=.8,pin=null;
// Older graphics chips sometimes refuse the smooth-edged mode, so fall back to the plain one before giving up.
let r;try{r=new T.WebGLRenderer({antialias:true,alpha:true})}catch{r=new T.WebGLRenderer({alpha:true,powerPreference:'low-power'})}
r.setPixelRatio(Math.min(devicePixelRatio,2));r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.12;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;host.append(r.domElement);
r.domElement.setAttribute('aria-hidden','true');
const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,1,.1,50);
{ // soft studio light for shiny plastic
 const s=new T.Scene();s.background=new T.Color('#c99c74');const box=(x,y,z,w,h,c,i)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m)};
 box(-4,5,3,4,3,'#fff4e0',5);box(5,2,2,2,5,'#dfeeff',2.2);box(0,3,-6,8,3,'#ffe0c0',2.5);box(0,-5,0,10,10,'#a8653c',.8);
 scene.environment=new T.PMREMGenerator(r).fromScene(s,.04).texture}
scene.add(new T.HemisphereLight('#fff3dd','#b06a48',.7));
const sun=new T.DirectionalLight('#fff0d6',2.6);sun.position.set(-3,6,4);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-3,right:3,top:4,bottom:-2});sun.shadow.radius=6;sun.shadow.bias=-.0006;sun.shadow.normalBias=.02;scene.add(sun);
const floor=new T.Mesh(new T.PlaneGeometry(30,30),new T.ShadowMaterial({opacity:.3,color:'#4a1c14'}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);

// ---- the robot ----
const paint=new T.MeshPhysicalMaterial({roughness:.42,clearcoat:.6,clearcoatRoughness:.3,envMapIntensity:.72}),cream=new T.MeshPhysicalMaterial({roughness:.5,clearcoat:.4}),dark=new T.MeshStandardMaterial({color:'#4a2a45',roughness:.55}),metal=new T.MeshStandardMaterial({color:'#cdb9a6',roughness:.3,metalness:.85}),glow=new T.MeshStandardMaterial({color:'#ffcf4a',emissive:'#ffb020',emissiveIntensity:1.4});
const mesh=(g,m,p,x=0,y=0,z=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o},grp=(p,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);p.add(g);return g};
const ball=(a=1)=>new T.SphereGeometry(a,48,36);
function puff(w,h,d,n=2.7){const g=ball(1),p=g.attributes.position;for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=(Math.abs(x)**n+Math.abs(y)**n+Math.abs(z)**n)**(-1/n);p.setXYZ(i,x*k*w,y*k*h,z*k*d)}g.computeVertexNormals();return g}
const bot=grp(scene),hips=grp(bot,0,.42),body=grp(hips);
mesh(puff(.46,.44,.4,2.3),paint,body,0,.36);
mesh(puff(.33,.31,.12,2.4),cream,body,0,.35,.32);
const heart=mesh(new T.CylinderGeometry(.085,.085,.05,32),glow,body,0,.42,.44);heart.rotation.x=Math.PI/2;
for(let i=-1;i<2;i++)mesh(new T.CapsuleGeometry(.017,.07,4,8),dark,body,i*.075,.2,.435).rotation.z=Math.PI/2*0;
const pack=mesh(puff(.27,.27,.13,3),cream,body,0,.4,-.42);
mesh(new T.TorusGeometry(.2,.06,16,40),dark,body,0,.8).rotation.x=Math.PI/2;
const head=grp(body,0,.86),face=grp(head,0,.42);
mesh(puff(.66,.5,.5,2.9),paint,face);
mesh(puff(.55,.385,.12,3.2),dark,face,0,0,.42);
const cv=document.createElement('canvas');cv.width=768;cv.height=512;const c=cv.getContext('2d'),tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
{const g=new T.PlaneGeometry(1.06,.73,40,28),p=g.attributes.position;for(let i=0;i<p.count;i++){const u=Math.abs(p.getX(i)/.55),v=Math.abs(p.getY(i)/.385),k=1-u**3.2-v**3.2;p.setZ(i,k>0?.12*k**(1/3.2):-.1)}g.computeVertexNormals();
 const m=new T.Mesh(g,new T.MeshBasicMaterial({map:tex,transparent:true,toneMapped:false,depthWrite:false}));m.position.z=.425;face.add(m)}
for(const s of[-1,1]){const e=grp(face,s*.66,.0);mesh(new T.CylinderGeometry(.2,.2,.13,40),cream,e).rotation.z=Math.PI/2;mesh(new T.CylinderGeometry(.12,.12,.17,40),dark,e).rotation.z=Math.PI/2}
const ant=grp(face,.16,.46);const spring=mesh(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:60},(_,i)=>new T.Vector3(Math.cos(i*.7)*.035,i*.0052,Math.sin(i*.7)*.035))),160,.012,8),metal,ant);const bulb=mesh(ball(.095),glow,ant,0,.38);
const arms=[-1,1].map(s=>{const a=grp(body,s*.44,.56,.02);a.s=s;const u=mesh(new T.CapsuleGeometry(.075,.2,8,20),dark,a,0,-.17);const f=grp(a,0,-.33);mesh(puff(.125,.15,.125,2.2),paint,f,0,-.08);mesh(puff(.05,.075,.05,2),paint,f,-s*.1,-.05,.05);a.f=f;return a});
const legs=[-1,1].map(s=>{const l=grp(bot,s*.2,.44);mesh(new T.CapsuleGeometry(.085,.14,8,20),dark,l,0,-.13);mesh(puff(.17,.12,.23,2.4),paint,l,0,-.33,.05);mesh(puff(.172,.045,.235,2.6),cream,l,0,-.4,.05);return l});
const tint=i=>{const c=COLORS[i]||COLORS[0];paint.color.set(c[1]);cream.color.set(c[2])};tint(0);

// ---- face screen ----
let look={x:0,y:0},want={x:0,y:0},mood='happy',at=0,blink=0,next=2,mouth=0;
function draw(t){c.clearRect(0,0,768,512);c.fillStyle='#fff3cf';c.strokeStyle='#fff3cf';c.lineCap='round';c.lineJoin='round';c.shadowColor='#ffc45c';c.shadowBlur=26;
 const ex=look.x*46,ey=-look.y*32,shut=blink>0?Math.abs(blink*2-1):1;
 for(const s of[-1,1]){const x=384+s*158+ex,y=212+ey;c.lineWidth=30;c.beginPath();
  if(mood==='laugh'){c.moveTo(x-46,y+22);c.lineTo(x,y-28);c.lineTo(x+46,y+22);c.stroke()}
  else if(mood==='sleepy'){c.arc(x,y-14,48,.2*Math.PI,.8*Math.PI);c.stroke()}
  else if(mood==='dance'){c.arc(x,y+26,48,1.18*Math.PI,1.82*Math.PI);c.stroke()}
  else{const h=(mood==='curious'?(s>0?92:66):mood==='surprise'?92:mood==='caring'?70:80)*shut+7,w=mood==='surprise'?62:54;c.ellipse(x,y,w,h,0,0,7);c.fill();if(shut>.6){c.save();c.shadowBlur=0;c.fillStyle='#4a2a45';c.beginPath();c.arc(x+17+ex*.25,y-h*.36,15,0,7);c.fill();c.restore()}}
  c.save();c.shadowBlur=0;c.fillStyle='#ff8f7a99';c.beginPath();c.ellipse(384+s*262+ex*.6,322+ey*.5,38,20,0,0,7);c.fill();c.restore()}
 const mx=384+ex*.8,my=338+ey*.7;c.lineWidth=20;c.beginPath();
 if(mood==='caring'&&mouth<=.05){c.arc(mx,my-24,40,.3*Math.PI,.7*Math.PI);c.stroke()}
 else if(mouth>.05||mood==='laugh'||mood==='surprise'){const m=mood==='laugh'?1:mood==='surprise'?.6:mouth;c.ellipse(mx,my,mood==='surprise'?24:40,10+34*m,0,0,mood==='laugh'?Math.PI:7);c.fill()}
 else if(mood==='curious'){c.moveTo(mx-20,my);c.lineTo(mx+24,my-6);c.stroke()}else{c.arc(mx,my-34,48,.22*Math.PI,.78*Math.PI);c.stroke()}
 if(mood==='sleepy'){c.font='900 64px sans-serif';for(let i=0;i<3;i++){c.globalAlpha=Math.max(0,1-((t*.4+i/3)%1));c.fillText('z',590+i*26,150-((t*.4+i/3)%1)*90)}c.globalAlpha=1}
 tex.needsUpdate=true}

// ---- touch ----
let spot={x:0,y:0},turn=0,turnTo=0,down=null;const ray=new T.Raycaster(),el=r.domElement,at2=e=>{const b=el.getBoundingClientRect();return new T.Vector2((e.clientX-b.left)/b.width*2-1,-((e.clientY-b.top)/b.height*2-1))};
el.onpointerdown=e=>{down={x:e.clientX,y:e.clientY,t:turnTo,s:{...spot},moved:0};el.setPointerCapture(e.pointerId)};
el.onpointermove=e=>{const p=at2(e);want.x=p.x;want.y=p.y+.2;if(!down)return;const dx=e.clientX-down.x,dy=e.clientY-down.y;down.moved=Math.max(down.moved,Math.hypot(dx,dy));if(photoOn){const unit=cam.span/host.clientHeight;spot.x=down.s.x+dx*unit;spot.y=down.s.y-dy*unit;keep()}else turnTo=down.t+dx*.012};
el.onpointerup=e=>{if(down&&down.moved<9){ray.setFromCamera(at2(e),cam);if(ray.intersectObject(bot,true).length)onTap()}else if(!photoOn)turnTo=Math.round(turnTo/(Math.PI*2))*Math.PI*2;down=null};
// iPhones cancel a touch for a system swipe or an alert. Forget the drag, or the next move would pull him along.
el.onpointercancel=()=>{down=null};
function size(){const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;r.setSize(w,h,false);cam.aspect=w/h;
 // Room above the head for the speech bubble, and none wasted when the keyboard is open.
 // In a room picture he keeps one size and spot on screen, whatever the bubble and chat box do.
 // Only a much shorter stage (keyboard up) refits him for a while; a new width (phone turned) places him afresh.
 const above=Math.min(photoOn?PHOTO_GAP:topGap,h*.56),below=photoOn?70:12;
 let need=Math.max(2.72/(1-(above+below)/h),2.05/cam.aspect),mid=(above+h-below)/2;
 if(photoOn){if(!pin||pin.w!==w)pin={w,h,unit:need/h,mid};if(h>=pin.h*.7){need=h*pin.unit;mid=pin.mid}}
 cam.position.set(0,cam.position.y,need/2/Math.tan(Math.PI/12));cam.setViewOffset(w,h,0,h/2-mid,w,h);cam.updateProjectionMatrix();cam.span=need;cam.mid=mid;aim()}
// Never let a drag, or a turned phone, leave him somewhere he cannot be grabbed again.
function keep(){const h=host.clientHeight,unit=cam.span/h,side=cam.aspect*cam.span*.42,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 spot.x=clamp(spot.x,-side,side);spot.y=clamp(spot.y,(cam.mid-h*.85)*unit,(cam.mid-h*.25)*unit)}
function aim(){bot.position.x=spot.x;cam.position.y=1.5-spot.y;cam.lookAt(0,1.2-spot.y,0)}
new ResizeObserver(size).observe(host);


// ---- life ----
const ease=(a,b,k)=>a+(b-a)*k,S=Math.sin;
// Only ever one frame waiting. Browsers hold it while the page is hidden, so asking again on return would stack loops.
const go=()=>{if(!pending)pending=requestAnimationFrame(frame)};
function frame(now){pending=0;const dt=Math.max(0,Math.min(.05,(now-last)/1000));last=now;clock+=dt;const t=clock,a=t-at,k=1-Math.exp(-dt*7),
 // per(x) closes x of the gap each sixtieth of a second, so slower screens (iPhone Low Power Mode) move him just as fast.
 per=x=>1-(1-x)**(dt*60);
 if(act&&!held&&a>(act==='sleepy'?7:act==='dance'?5:3.4)){act='';mood=rest}
 look.x=ease(look.x,act==='sleepy'?0:want.x,k);look.y=ease(look.y,act==='sleepy'?-.3:want.y,k);
 next-=dt;if(next<0&&blink<=0){blink=1;next=1.6+Math.random()*3.5}if(blink>0)blink-=dt*6;
 mouth=t<talk?Math.abs(S(t*13)*.6+S(t*21)*.4):0;
 let y=0,sq=1+S(t*2.1)*.012,tilt=0,sway=S(t*.9)*.02,spin=0,arm=[-.22,.22],lift=[0,0],step=0,nod=0;
 if(act==='wave'){arm[1]=2.02+S(a*13)*.3;tilt=-.12}
 if(act==='happy'){y=Math.abs(S(a*7))*.13*Math.max(0,1-a/2);arm=[-.7,.7]}
 if(act==='laugh'){sq+=S(a*24)*.03;nod=-.16+S(a*24)*.03;arm=[-.5,.5]}
 if(act==='curious'){tilt=.24;nod=.08;arm[0]=-.35}
 if(act==='dance'){y=Math.abs(S(a*6.4))*.1;sway=S(a*6.4)*.2;tilt=S(a*6.4+.6)*-.18;arm=[-1.3-S(a*6.4)*.9,1.3-S(a*6.4)*.9];step=S(a*6.4)*.35}
 if(act==='spin'){const p=Math.min(1,a/1.5);spin=(p<.5?2*p*p:1-(2-2*p)**2/2)*Math.PI*4;arm=[-1.35*S(p*Math.PI)-.22,1.35*S(p*Math.PI)+.22]}
 if(act==='sleepy'){nod=.26;tilt=.12;sq=1+S(t*1.3)*.025}
 if(mood==='caring'){nod=.1;tilt=.06;arm=[-.16,.16];sq=1+S(t*1.5)*.012}
 if(act==='think'){tilt=-.16;nod=-.06;arm[1]=2.35;look.y=ease(look.y,.5,per(.2));look.x=ease(look.x,.4,per(.2))}
 if(act==='surprise'){y=Math.max(0,S(Math.min(1,a/.45)*Math.PI))*.28;arm=[-2.3,2.3]}
 if(calm){y=0;sway=0;spin=0;step=0}
 turn=ease(turn,turnTo,k);bot.rotation.y=turn+spin+look.x*.12;
 hips.position.y=.42+y;legs.forEach((l,i)=>{l.position.y=.44+y;l.rotation.x=(i?1:-1)*step*.5});hips.scale.set(1/Math.sqrt(sq),sq,1/Math.sqrt(sq));body.rotation.z=ease(body.rotation.z,sway,per(.3));
 head.rotation.set(ease(head.rotation.x,nod-look.y*.22,k),ease(head.rotation.y,look.x*.42,k),ease(head.rotation.z,tilt,k));
 arms.forEach((m,i)=>{m.rotation.x=ease(m.rotation.x,act==='wave'&&i?-.5:0,k);m.rotation.z=ease(m.rotation.z,arm[i],act==='wave'||act==='dance'?per(.4):k);m.f.rotation.z=m.rotation.z*.12});
 ant.rotation.z=ease(ant.rotation.z,-head.rotation.z*1.4+S(t*3)*.05+(y?S(t*18)*.2:0),per(.2));
 glow.emissiveIntensity=act==='sleepy'?.35+S(t*1.3)*.25:1.3+mouth*1.2;
 const z=photoOn?scale:1;bot.scale.setScalar(z);
 aim();sun.position.set(bot.position.x-3,6,4);sun.target.position.set(bot.position.x,.6,0);sun.target.updateMatrixWorld();
 draw(t);r.render(scene,cam);go()}

document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(pending);pending=0}else{last=performance.now();go()}});
size();go();
return {
 /** Plays a move. hold keeps it going until the next one. */
 play(move,hold=false){held=hold;at=clock;if(move==='caring'){act='';mood=rest='caring';return}rest='happy';act=move;mood=['wave','spin','think'].includes(move)?(move==='think'?'curious':'happy'):move},
 calm(){held=false;act='';mood=rest},
 talk(words){talk=clock+Math.min(6,.4+words.length*.045)},
 color:tint,
 /** Everything the AR packer needs. The face is drawn smiling, on black, so only the light parts glow. */
 parts:{root:bot,moving:{hips,body,head,armL:arms[0],armR:arms[1],ant},materials:{Paint:paint,Cream:cream,Dark:dark,Metal:metal,Glow:glow},
  face(){const was=[look,mood,mouth,blink];look={x:0,y:0};mood='happy';mouth=0;blink=0;draw(0);[look,mood,mouth,blink]=was;const o=document.createElement('canvas');o.width=768;o.height=512;const x=o.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,768,512);x.drawImage(cv,0,0);return o}},
 photo(on){photoOn=on;pin=null;spot={x:0,y:0};size();if(on){spot.y=.04*cam.span;aim()}},
 size(v){scale=v},
 gap(v){topGap=v;size()},
 /** Where his feet and antenna are on the screen, in page pixels. */
 where(){cam.updateMatrixWorld();bot.updateMatrixWorld();const b=el.getBoundingClientRect(),to=y=>{const p=bot.localToWorld(new T.Vector3(0,y,0)).project(cam);return{x:b.left+(p.x+1)/2*b.width,y:b.top+(1-p.y)/2*b.height}};return{feet:to(0),head:to(2)}}
};}
