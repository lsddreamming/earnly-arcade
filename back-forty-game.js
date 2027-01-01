// Back Forty: the farm and the lawn business. Driving, jobs, chores, selling, repairs, land and saving.
import {THREE,V,clamp,lerp,ss,sin,cos,abs,min,max,floor,round,hypot,PI,random,M4} from './back-forty-kit.js';
import {light,setTime,makeSky} from './back-forty-sky.js';
import {makeLand,makeTrees,LOTS,ROAD} from './back-forty-land.js';
import * as P from './back-forty-props.js';
import {SITES,buildSite,litter} from './back-forty-jobs.js';
import {makeFarm,tractor,TRACTOR,COWS,CROPS} from './back-forty-farm.js';
import {makeSound} from './back-forty-sound.js';
const $=i=>document.getElementById(i),Q=new URLSearchParams(location.search),fast=Q.has('fast');
export const ui={tool(){},money(){},toast(){},act(){},chores(){},clock(){},fade:async f=>f(),shop(){},refresh(){},job(){}};
export const sound=makeSound();

// ---------- what the farm remembers ----------
const KEY='backFortySave',ITEMS={egg:2,hay:6,honey:12,apple:2,pumpkin:8,milk:9,wood:7,corn:8,cabbage:5,sunflower:14};let fm=null;
export const LABEL={egg:['egg','eggs'],hay:['hay bale','hay bales'],honey:['jar of honey','jars of honey'],apple:['apple','apples'],pumpkin:['pumpkin','pumpkins'],milk:['jug of milk','jugs of milk'],wood:['bundle of firewood','bundles of firewood'],corn:['crate of corn','crates of corn'],cabbage:['crate of cabbages','crates of cabbages'],sunflower:['bunch of sunflowers','bunches of sunflowers']};
export const FIXES=[['Patch the roof','New shingles. No more buckets in the bedroom.',60],['New siding and windows','Fill the gaps and take down the boards.',110],['Rebuild the porch','Straight posts, solid floor, a full railing.',160],['Paint the house','Fresh cream paint, blue shutters, a red door.',220],['Flowers and lights','Window boxes, garden beds and porch lights.',300]];
export const LAND={west:['Orchard field','8 apple trees that fruit every morning.',250],north:['Wildflower meadow','2 more hives, and all your bees make honey twice as fast.',400],east:['Pumpkin field','A tilled patch. 18 pumpkins ripen every 3 days.',600]};
export const RIDE=[0,180,850,2600];
export const GEAR={blower:['Leaf blower','Blow leaves off paths and the roadside. Every 4 leaves pay $1, and clean paths earn a 20% bonus on jobs.',40],boots:['Work boots','Walk 40% faster.',30],trim:['Pro weed eater','Cuts a path twice as wide along fences and walls.',90],catch:['Grass catcher','50% more cash for all the grass you cut.',120],kit:['Turbo kit','Your mower drives 20% faster.',160],pack:['Backpack blower','A huge blast of air. Clears a driveway in seconds.',260,'blower'],hedge:['Hedge trimmer','Shape the 6 overgrown hedges along your drive. $6 each, and they grow back.',70],saw:['Chainsaw','Cut down dead trees and sell the firewood.',110],washer:['Pressure washer','Blast years of grime off your concrete, front walk and farm sign.',130]};
export const MORE={tractor:['Old Blue tractor','Comes with a crop field and a tiller, seeder and harvester. Grow corn, cabbages and sunflowers.',400],cow:['Milk cow','Gives milk every morning, and twice as much when fed hay. The first one comes with a pasture.',140]};
export const MAXCOWS=COWS.length;const nextMore=()=>[S.tractor?null:'tractor',S.cows<MAXCOWS?'cow':null].filter(Boolean);
export const BUILD={mill:['Windmill','Pumps water, so your grass grows back almost twice as fast.',350],barn:['Big red barn','Dry storage. Hay bales sell for double.',900]};
export const has=k=>S.gear.includes(k),built=k=>S.build.includes(k);
const blank=()=>({v:1,money:12,day:1,t:8.1,inv:{egg:0,hay:0,honey:0,apple:0,pumpkin:0,milk:0,wood:0,corn:0,cabbage:0,sunflower:0},stand:{egg:0,hay:0,honey:0,apple:0,pumpkin:0,milk:0,wood:0,corn:0,cabbage:0,sunflower:0},tractor:0,tpos:[12.5,7.1,PI],cows:0,milk:[],cowFed:0,mower:0,fix:0,lots:['home'],hens:5,fed:false,eggs:4,hives:[1,.5],moreHives:0,apples:[],pump:0,bales:0,today:{feed:0,eggs:0,hive:0,mow:0,stock:0,paid:0,trash:[],leaf:0},earned:0,stars:0,clients:{},job:null,gear:[],build:[],tool:'trimmer',pos:[-3.5,23,.20],mow:''});
export let S=blank();
const load=()=>{try{const s=window.backFortyKept||JSON.parse(localStorage.getItem(KEY));if(s?.v===1){const b=blank();S={...b,...s,inv:{...b.inv,...s.inv},stand:{...b.stand,...s.stand},today:{...b.today,...s.today}};return true}}catch{}return false};
export const hadSave=load();
export function save(){if(site){S.job.cut=land.saveSite();S.job.pos=[M.x,M.z,M.yaw];S.job.got=lit.map(l=>l.ok?0:l.hit?2:1);S.job.leaf=leafN;S.job.hurt=siteG.plants.list.flatMap((p,i)=>p.ok?[]:[i])}else{S.mow=land.save();const a=[M.x,M.z,M.yaw],b=[other.x,other.z,other.yaw];S.pos=ride==='mower'?a:b;if(S.tractor)S.tpos=ride==='mower'?b:a}S.at=Date.now();ui.saved?.(S);try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}}
export async function wipe(){quiet=true;try{localStorage.removeItem(KEY)}catch{}try{await ui.wiped?.()}catch{}location.reload()}
let quiet=false;

// ---------- picture ----------
const canvas=$('c'),phone=matchMedia('(pointer:coarse)').matches;
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
renderer.toneMapping=THREE.NoToneMapping;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.info.autoReset=true;
const q=fast?{fast,sky:1024,blades:250,reach:45,flowers:4}:{phone,sky:phone?3072:4096,blades:phone?620:860,reach:phone?72:88,flowers:7};
if(Q.has('sky'))q.sky=+Q.get('sky');
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(70,1,.05,3200);cam.rotation.order='YXZ';scene.add(cam);
scene.fog=new THREE.FogExp2(0,.0012);scene.fog.color=light.fog;
setTime(S.t);
const sky=makeSky(renderer,q);scene.add(sky.dome);sky.all();sky.env(scene);
const land=makeLand(scene,q),trees=makeTrees(scene,renderer,land,q),gy=land.ground;
const sun=new THREE.DirectionalLight(0xffffff,1);sun.castShadow=true;sun.shadow.mapSize.set(fast?1024:2048,fast?1024:2048);const SR=30;Object.assign(sun.shadow.camera,{left:-SR,right:SR,top:SR,bottom:-SR,near:1,far:220});sun.shadow.normalBias=.03;sun.shadow.bias=-.0004;scene.add(sun,sun.target);

if(S.mow&&land.load(S.mow));else{for(let x=-17;x<4;x+=.8)for(let z=-7;z<5;z+=.25)land.cut(null,{get:()=>({})},x,z,.55,0,round((x+17)/.8)%2?1:-1);land.mT.needsUpdate=true}

// ---------- build the farm ----------
const farm=new THREE.Group();scene.add(farm);let site=null,siteG=null,lit=[],homeMow=null,prog={done:0,line:0,m2:0},progT=0,said=0;
const place=(o,x,z,ry=0,y)=>{o.position.set(x,y??gy(x,z),z);o.rotation.y=ry;farm.add(o);return o};
let houseM;const HOUSE=[-9,-15];function buildHouse(){if(houseM){farm.remove(houseM);houseM.traverse(o=>o.geometry?.dispose())}houseM=place(P.house([0,1,2,3,4].map(i=>S.fix>i)),...HOUSE)}buildHouse();
place(P.coop(),17,-14);place(P.shed(),22,3,-PI/2);const stand=place(P.stand(),11,31);const yard=P.yard(gy);farm.add(yard);scene.add(P.poles(gy));const road=P.road();road.position.set(0,-.03,ROAD);scene.add(road);
const truck=P.rig();scene.add(truck);const park=(x,z)=>truck.position.set(x,gy(x,z),z);park(-3.4,33);
const HV=[[-22.9,5.4],[-21.3,6.7],[-24.0,7.4],[-22.3,8.4]],hives=HV.map(([x,z],i)=>place(P.hive(['#e8e4d8','#a9c3c9','#e3c987','#c8b1b8'][i]),x,z,.5+i*.2));
const hens=[];const addHen=()=>{const h=P.hen(hens.length);h.p={x:14+random()*6,z:-11+random()*5,a:random()*6,st:0,t:random()*3,tx:16,tz:-8};hens.push(h);farm.add(h)};for(let i=0;i<S.hens;i++)addHen();
const apples=trees.list.filter(t=>t.apple!==undefined).map(t=>{const g=new THREE.Group(),m=new THREE.MeshStandardMaterial({color:0xb8241c,roughness:.35});for(let i=0;i<18;i++){const a=i*2.4,h=(i*7%18)/18,r=1.25+.75*sin(.35+h*1.5),e=new THREE.Mesh(new THREE.SphereGeometry(.055,10,8),m);e.position.set(cos(a)*r,1.35+h*1.35,sin(a)*r);g.add(e)}return place(g,t.x,t.z)});
const pumps=[];for(let i=0;i<18;i++){const g=P.pumpkin(.24);place(g,44+(i%6)*4.2+(i*7%3)*.4,-8+floor(i/6)*6.6);g.rotation.y=i;pumps.push(g)}
const signs={west:[-30.2,14,PI/2],north:[6,-30.2,0],east:[30.2,14,-PI/2]};for(const k in signs){const[x,z,r]=signs[k];signs[k]=place(P.saleSign(LAND[k][2]),x,z,r)}
let fence;const HSEG={west:[-31,-31,-31,38],north:[-31,-31,31,-31],east:[31,-31,31,38]},RAILS=[[-31,37.6,-.6,37.6],[6.6,37.6,8.2,37.6],[14.2,37.6,31,37.6]],gate=([a,b,c,d])=>{const mx=(a+c)/2,mz=(b+d)/2,u=a===c?0:3.2*Math.sign(c-a),v=b===d?0:3.2*Math.sign(d-b);return[[a,b,mx-u,mz-v],[mx+u,mz+v,c,d]]};let fences=[],barn,mill;
function layout(){if(fence){farm.remove(fence);fence.traverse(o=>o.geometry?.dispose())}const own=k=>S.lots.includes(k),seg=[];
 for(const k of['west','north','east']){if(!own(k))seg.push(HSEG[k]);else{const l=LOTS[k];if(k!=='north')seg.push([l.x0,l.z0,l.x1,l.z0],[l.x0,l.z1,l.x1,l.z1],k==='west'?[l.x0,l.z0,l.x0,l.z1]:[l.x1,l.z0,l.x1,l.z1]);else seg.push([l.x0,l.z0,l.x1,l.z0],[l.x0,l.z0,l.x0,l.z1],[l.x1,l.z0,l.x1,l.z1])}signs[k].visible=!own(k)}
 const open=seg.flatMap(gate);fences=[...RAILS,...open,...(fm?fm.segs():[])];fm?.layout();fence=P.lotFence(open,gy);farm.add(fence);if(built('barn')){barn??=place(P.barn(),-23.5,17.5,PI/2);land.pave(-26.4,-20.6,13.6,21.4)}if(built('mill'))mill??=place(P.windmill(),27.3,-6,.4);trees.refresh(S.lots);if(own('east'))land.till(42,68,-11,8);
 hives[2].visible=S.moreHives>0||own('north');hives[3].visible=own('north')}
layout();
const nHives=()=>hives.filter(h=>h.visible).length;while(S.hives.length<4)S.hives.push(.5);

// mower and hands
const M={x:S.pos[0],z:S.pos[1],yaw:S.pos[2],v:0,st:0,on:true,roll:0,bob:0};let mw,mm,tm=null,ride='mower',workK=0,shakeK=0;const other={x:S.tpos[0],z:S.tpos[1],yaw:S.tpos[2]};const armL=P.arm(-1,true),armR=P.arm(1,false),armW=P.arm(1,false);
function buildMower(){if(mm)scene.remove(mm);mm=P.mower(S.mower);scene.add(mm);if(ride==='mower'){mw=mm;mw.add(armL,armR)}else parkOther()}
// one machine is under you, the other waits where you left it
function parkOther(){const o=ride==='mower'?tm:mm;if(!o)return;o.position.set(other.x,gy(other.x,other.z),other.z);o.rotation.set(0,other.yaw,0,'YXZ');o.legs.visible=o.body.visible=false}
function buildTractor(){if(tm||!S.tractor)return;tm=tractor(mm.legs);farm.add(tm);parkOther()}
function swapRide(){const a={x:M.x,z:M.z,yaw:M.yaw};Object.assign(M,other,{v:0,st:0,sw:0});Object.assign(other,a);ride=ride==='mower'?'tractor':'mower';mw=ride==='mower'?mm:tm;mw.add(armL,armR);parkOther();ui.tool()}
buildMower();buildTractor();
const hold=new THREE.Group();cam.add(hold);hold.add(armW);const tool={};for(const k in P.tools){tool[k]=P.tools[k]();tool[k].visible=false;hold.add(tool[k])}
hold.traverse(o=>{o.castShadow=false});
const LOOK=-.32;const me={x:M.x,z:M.z,yaw:0,pitch:LOOK,look:0,riding:true,step:0,bob:0};
const birds=P.birds();scene.add(birds);

// drifting bits: clippings, smoke, grain, pollen
const PN=520,pp=new Float32Array(PN*3),pc=new Float32Array(PN*4),ps=new Float32Array(PN),bits=Array.from({length:PN},()=>({l:0}));let pi=0;
const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pp,3));pg.setAttribute('c',new THREE.BufferAttribute(pc,4));pg.setAttribute('s',new THREE.BufferAttribute(ps,1));
const pm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{h:{value:800}},vertexShader:'attribute vec4 c;attribute float s;uniform float h;varying vec4 k;void main(){k=c;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(s*h/max(-p.z,.15),h*.4);gl_Position=projectionMatrix*p;}',fragmentShader:'varying vec4 k;void main(){vec2 q=gl_PointCoord-.5;float r=length(q)*2.;if(r>1.)discard;gl_FragColor=vec4(k.rgb,k.a*(k.a>.9?1.:(1.-r*r)));}'});
const pts=new THREE.Points(pg,pm);pts.frustumCulled=false;pts.renderOrder=8;scene.add(pts);
const bit=(x,y,z,vx,vy,vz,life,size,col,a=1,g=6,grow=0)=>Object.assign(bits[pi=(pi+1)%PN],{x,y,z,vx,vy,vz,l:life,L:life,s:size,col,a,g,grow});
const bee=(()=>{const n=90,g=new THREE.BufferGeometry(),a=new Float32Array(n*3),b=new Float32Array(n*4);for(let i=0;i<n;i++){b[i*4]=random();b[i*4+1]=random();b[i*4+2]=random();b[i*4+3]=i%4}g.setAttribute('position',new THREE.BufferAttribute(a,3));g.setAttribute('b',new THREE.BufferAttribute(b,4));
 const m=new THREE.ShaderMaterial({uniforms:{t:{value:0},h:{value:800},o:{value:HV.map(([x,z])=>V(x,gy(x,z)+.55,z))},n:{value:2},l:{value:V()}},vertexShader:'attribute vec4 b;uniform float t,h,n;uniform vec3 o[4];void main(){vec3 c=o[int(b.w)];float q=t*(1.2+b.x*1.6)+b.y*50.,r=.25+b.z*b.z*2.6;vec3 p=c+vec3(sin(q*1.3)*r+sin(q*7.)*.05,.15+b.x*1.1+sin(q*2.1)*.25,cos(q*.9+b.x*4.)*r+cos(q*6.)*.05);vec4 v=viewMatrix*vec4(p,1.);gl_PointSize=max(.020*h/max(-v.z,.2),1.2);gl_Position=b.w<n?projectionMatrix*v:vec4(0.,0.,2.,1.);}',fragmentShader:'uniform vec3 l;void main(){vec2 q=gl_PointCoord-.5;if(length(q*vec2(1.,1.6))>.5)discard;gl_FragColor=vec4((abs(q.x)<.12||abs(q.x)>.36?vec3(.03,.02,.01):vec3(.62,.36,.04))*l,1.);}'});const e=new THREE.Points(g,m);e.frustumCulled=false;scene.add(e);return e})();

// ---------- solid things ----------
const boxes=[[-10.7,-1.1,32.1,33.9],[-12.8,-5.2,-18.2,-9.7],[15.4,19.2,-15.1,-12.9],[12.5,12.7,-13,-5.4],[21.3,21.5,-13,-5.4],[12.6,15.5,-13.1,-12.9],[18.5,21.4,-13.1,-12.9],[12.6,15.4,-5.5,-5.3],[16.6,21.4,-5.5,-5.3],[24.1,24.3,.7,5.3],[19.8,24.2,.6,.8],[19.8,24.2,5.2,5.4],[9.1,12.9,30.1,31.8],[5.4,5.8,37.8,38.2],[-1.1,-.9,-21.1,-20.9],[6.9,7.1,-21.1,-20.9]];
const segHit=(L,x,z,r)=>{for(const[a,b,c,d]of L){const vx=c-a,vz=d-b,t=clamp(((x-a)*vx+(z-b)*vz)/(vx*vx+vz*vz)),p=x-a-vx*t,q=z-b-vz*t;if(p*p+q*q<r*r)return true}return false},crosses=(L,x,z,X,Z)=>{for(const[a,b,c,d]of L){const o=(p,q,u,v,m,n)=>(u-p)*(n-q)-(v-q)*(m-p);if(o(a,b,c,d,x,z)*o(a,b,c,d,X,Z)<0&&o(x,z,X,Z,a,b)*o(x,z,X,Z,c,d)<0)return true}return false};
const inBox=(L,x,z,r)=>{for(const[a,b,c,d]of L){const dx=max(a-x,x-b,0),dz=max(c-z,z-d,0);if(dx*dx+dz*dz<r*r)return true}return false};
function blockedSite(x,z,r){if(inBox(site.solid,x,z,r)||segHit(site.fences||[],x,z,min(r,.44)+.06))return true;for(const[a,b,q]of site.round||[])if(hypot(x-a,z-b)<r+q)return true;for(const[a,b,k,q]of site.trees)if(hypot(x-a,z-b)<r+.34*q)return true;
 const A=site.area;return x<A[0]-5||x>A[1]+5||z<A[2]-1.5||z>46}
function blocked(x,z,r){if(site)return blockedSite(x,z,r);if(fm?.solid(x,z,r))return true;if(inBox(boxes,x,z,r)||segHit(fences,x,z,min(r,.44)+.06))return true;if(built('barn')&&x>-26.6-r&&x<-20.4+r&&z>13.4-r&&z<21.6+r||built('mill')&&hypot(x-27.3,z+6)<r+1.1)return true;
 for(const t of trees.shown){const dx=x-t.x;if(dx>2||dx<-2)continue;if(hypot(dx,z-t.z)<r+.36*t.s)return true}for(const h of hives)if(h.visible&&hypot(x-h.position.x,z-h.position.z)<r+.32)return true;return abs(x)>112||abs(z)>112}
const slide=(o,dx,dz,r)=>{let hit=false;if(!blocked(o.x+dx,o.z+dz,r)){o.x+=dx;o.z+=dz}else{hit=true;if(!blocked(o.x+dx,o.z,r))o.x+=dx;else if(!blocked(o.x,o.z+dz,r))o.z+=dz;else if(blocked(o.x,o.z,r)){o.x-=dx*2;o.z-=dz*2}}return hit};

// ---------- money and chores ----------
const count=(o)=>Object.values(o).reduce((a,b)=>a+b,0),plural=(k,n)=>`${n} ${LABEL[k][n===1?0:1]}`;
const price=k=>ITEMS[k]*(k==='hay'&&built('barn')?2:1);
function earn(n,why){S.money+=n;S.earned+=n;sound.cash();ui.money(S.money,n);if(why)ui.toast(why)}
let coinF=0,coinT=0;
export function drip(n){coinF+=n;if(coinF<1)return;const d=floor(coinF);coinF-=d;S.money+=d;S.earned+=d;ui.money(S.money,d);if(T-coinT>.35){coinT=T;sound.coin()}}
const mine=(x,z)=>S.lots.some(k=>{const l=LOTS[k];return x>l.x0&&x<l.x1&&z>l.z0&&z<l.z1+2});
// the cheapest thing you could work toward next
export function goal(){const o=[];for(const k in GEAR)if(!has(k)&&(!GEAR[k][3]||has(GEAR[k][3])))o.push([GEAR[k][0],GEAR[k][2]]);if(S.mower<3)o.push([P.MOWERS[S.mower+1].name,RIDE[S.mower+1]]);if(S.fix<5)o.push([FIXES[S.fix][0],FIXES[S.fix][2]]);for(const k in BUILD)if(!built(k))o.push([BUILD[k][0],BUILD[k][2]]);for(const k of nextMore())o.push([MORE[k][0],MORE[k][2]]);for(const k in LAND)if(!S.lots.includes(k))o.push([LAND[k][0],LAND[k][2]]);o.sort((a,b)=>a[1]-b[1]);return o.find(q=>q[1]>S.money)||o.at(-1)||null}
export const canBuy=()=>{for(const k in GEAR)if(!has(k)&&(!GEAR[k][3]||has(GEAR[k][3]))&&S.money>=GEAR[k][2])return true;if(nextMore().some(k=>S.money>=MORE[k][2]))return true;return S.mower<3&&S.money>=RIDE[S.mower+1]||S.fix<5&&S.money>=FIXES[S.fix][2]};
export const CHORES=[['feed','Feed the hens'],['eggs','Collect the eggs'],['hive','Check the hives'],['mow','Mow 150 m² of grass'],['stock','Stock the farm stand'],['road','Clean up the roadside']];
function chore(k){if(k!=='mow'&&!S.today[k]){S.today[k]=1}const all=S.today.feed&&S.today.eggs&&S.today.hive&&S.today.stock&&S.today.road&&S.today.mow>=150;if(all&&!S.today.paid){S.today.paid=1;setTimeout(()=>{sound.done();earn(15,'All chores done. $15 bonus.')},700)}ui.chores()}
function goods(){for(const k in stand.goods)stand.goods[k].forEach((m,i)=>m.visible=i<S.stand[k])}goods();
export function buy(kind,arg){const price=kind==='mower'?RIDE[arg]:kind==='fix'?FIXES[arg][2]:kind==='land'?LAND[arg][2]:kind==='hens'?60:kind==='gear'?GEAR[arg][2]:kind==='build'?BUILD[arg][2]:MORE[kind]?MORE[kind][2]:120;if(S.money<price){sound.no();return false}
 S.money-=price;ui.money(S.money,-price);
 if(kind==='mower'){S.mower=arg;buildMower();sound.done();ui.toast(P.MOWERS[arg].name+' is yours. It cuts wider and drives faster.')}
 if(kind==='fix'){S.fix=arg+1;buildHouse();sound.hammer();ui.toast(S.fix===5?'The old house looks like home again.':FIXES[arg][0]+': done.')}
 if(kind==='gear'){S.gear.push(arg);if(arg==='blower')S.tool='blower';sound.done();ui.toast(arg==='blower'?'Leaf blower ready. Get off the mower to use it.':GEAR[arg][0]+' is yours.')}
 if(kind==='build'){S.build.push(arg);layout();sound.hammer();ui.toast(BUILD[arg][0]+' is up!')}
 if(kind==='tractor'){S.tractor=1;buildTractor();fm.refresh();sound.done();ui.toast('Your tractor is parked by the shed. Hop on and plow the field beside it.')}
 if(kind==='cow'){S.cows++;(S.milk??=[])[S.cows-1]=1;fm.refresh();layout();sound.moo(.8);ui.toast(`${COWS[S.cows-1]} moved into the pasture behind the coop.`)}
 if(kind==='hens'){S.hens+=3;for(let i=0;i<3;i++)addHen();sound.done();ui.toast('3 new hens moved in.')}
 if(kind==='hive'){S.moreHives=1;layout();sound.done();ui.toast('New hive set up beside the others.')}
 if(kind==='land'){S.lots.push(arg);if(arg==='west')S.apples=Array(8).fill(3);layout();props();sound.done();ui.toast(LAND[arg][0]+' is yours. The fence is down.')}
 save();ui.refresh();return true}
async function sleep(){busy=true;await ui.fade(()=>{S.day++;S.t=7;S.eggs+=S.fed?S.hens:floor(S.hens/3);S.fed=false;const f=S.lots.includes('north')?1:.5;S.hives=S.hives.map(h=>min(1,h+f));if(S.lots.includes('west'))S.apples=Array(8).fill(3);if(S.lots.includes('east'))S.pump=min(3,S.pump+1);S.today={feed:0,eggs:0,hive:0,mow:0,stock:0,paid:0};land.grow(built('mill')?.36:.2);setTime(S.t);sky.all();sky.env(scene);fm.night();props();roadside();save();ui.chores()},`Day ${S.day+1}`);busy=false}
function props(){apples.forEach((g,i)=>{const n=S.lots.includes('west')?S.apples[i]||0:0;g.visible=n>0;g.children.forEach((c,k)=>c.visible=k<n*6)});pumps.forEach((g,i)=>{g.visible=S.lots.includes('east')&&!(S.picked||[]).includes(i);const k=.25+.25*S.pump;g.scale.setScalar(k)})}props();
let open=-1,openT=0,busy=false,fedT=0;

// ---------- lawns you cut for other people ----------
const REST=2,client=id=>S.clients[id]||(S.clients[id]={times:0,best:0,day:-9});
export const payFor=s=>round(s.pay*(1+.1*min(5,client(s.id).times))/5)*5;
export function jobs(){return SITES.map(s=>{const c=client(s.id),wait=c.day+REST-S.day;return{s,times:c.times,best:c.best,pay:payFor(s),need:max(0,s.stars-S.stars),wait:max(0,wait),acres:0}})}
export const here=()=>site;
function enter(s,old){homeMow=land.mow.slice();site=s;farm.visible=false;bee.visible=false;land.setSite(s);siteG=buildSite(s,gy);scene.add(siteG);trees.refresh(null,s);
 lit=litter(s,S.job.seed,gy);for(const l of lit)siteG.add(l.g);scatter(S.job.seed,old?.leaf||0,160);if(old){land.loadSite(old.cut||'');(old.got||[]).forEach((v,i)=>{if(v&&lit[i]){lit[i].ok=false;lit[i].hit=v===2;lit[i].g.visible=false}});(old.hurt||[]).forEach(i=>siteG.plants.list[i]&&siteG.plants.hurt(siteG.plants.list[i]))}
 [M.x,M.z,M.yaw]=old?.pos||s.start;park(s.rig,39);settle();prog=land.progress();quart=floor(prog.done*4);swp=null;drone=0;said=prog.done>=.999?2:prog.done>.8?1:0}
function settle(){M.v=M.st=0;me.riding=true;me.look=0;me.pitch=LOOK;me.x=M.x;me.z=M.z;open=-1;held=0;pressing=false;for(const b of bits)b.l=0;for(const c of cars)scene.remove(c.m);cars.length=0;nextCar=5}
export function canGo(){return S.t<18.5}
export async function go(id){const s=SITES.find(q=>q.id===id),j=jobs().find(q=>q.s===s);if(busy||site||j.need||j.wait||!canGo())return;if(ride==='tractor')swapRide();save();busy=true;await ui.fade(()=>{S.t=min(19,S.t+.4);S.job={id,seed:floor(random()*1e6)};enter(s);save();ui.chores();ui.job()},s.name);busy=false;ui.toast(s.ask)}
export function grade(){const left=lit.filter(l=>l.ok).length,hit=lit.filter(l=>l.hit).length,hurt=siteG.plants.list.filter(p=>!p.ok).length,p=prog=land.progress(),pay=payFor(site),ready=p.done>=.95;
 const marks=[['Lawn cut',`${floor(p.done*100)}%`,p.done>=.985],['Sticks and cans',left?`${lit.length-left} of ${lit.length} cleared`:'All cleared',!left],['Flowers',siteG.plants.list.length?hurt?`${hurt} flattened`:'None hurt':'No beds here',hurt<3],['Straight lines',p.line>.72?'Beautiful stripes':p.line>.5?'Neat':'A bit wobbly',p.line>.5]];
 const stars=1+marks.filter(m=>m[2]).length,fine=round(min(hurt*2,pay*.3)),tip=stars===5?round(pay*.2):0,clean=leafAll&&leafN>=leafAll*.85?round(pay*.2):0;return{ready,marks,stars,pay,fine,tip,clean,leaf:[leafN,leafAll],total:pay-fine+tip+clean,hit}}
async function home(title,after){busy=true;await ui.fade(()=>{scene.remove(siteG);siteG.traverse(o=>{o.geometry?.dispose();if(o.isInstancedMesh)o.dispose();if(o.material?.map)o.material.map.dispose()});siteG=null;lit=[];site=null;S.job=null;farm.visible=true;bee.visible=true;land.setSite(null);land.mow.set(homeMow);land.mT.needsUpdate=true;homeMow=null;layout();roadside();M.x=-3.5;M.z=27;M.yaw=.2;park(-3.4,33);settle();S.t=min(20.2,S.t+.4);after?.();save();ui.chores();ui.job()},title);busy=false}
export async function finish(){if(!site||busy)return;const g=grade();if(!g.ready)return;const s=site,c=client(s.id),n=S.stars;await home('Home',()=>{c.times++;c.best=max(c.best,g.stars);c.day=S.day;S.stars+=g.stars});
 const open=SITES.filter(q=>q.stars>n&&q.stars<=S.stars);earn(g.total,`${s.name} paid $${g.total}.`);sound.done();
 setTimeout(()=>{if(open.length)ui.toast(`New lawn: ${open.map(q=>q.name).join(', ')}.`)},3400);
 // the farm stand keeps selling while you are out
 setTimeout(()=>{const all=Object.entries(S.stand).flatMap(([k,n])=>Array(n).fill(k)).sort(()=>random()-.5).slice(0,8);if(!all.length||site)return;let sum=0;for(const k of all){S.stand[k]--;sum+=price(k)}goods();earn(sum,`The farm stand sold ${all.length} ${all.length===1?'item':'items'} while you were out. $${sum}`);save()},7000)}
export async function leave(){if(site&&!busy)await home('Home')}
const trimmer={say:()=>'Trim the grass',hold:1e9,free:true,tool:'trimmer',go(){},tick(p,dt){const f=fwd(),x=me.x+f.x*1.3,z=me.z+f.z*1.3,c=land.cut(gl,renderer.properties,x,z,has('trim')?1.15:.72,f.x,f.z);c.put?.(renderer.state);trimK=1;if(c.got>0){mowed(c.got,x,z);praise(c.got,.7,dt);for(let i=0;i<4;i++)chaff(x+(random()-.5)*.8,gy(x,z)+.1,z+(random()-.5)*.8,(random()-.5)*3.4,1+random()*2,(random()-.5)*3.4)}bruise(x,z,.5)}};
const blower={say:()=>'Blow the leaves',hold:1e9,free:true,tool:'blower',go(){},tick(p,dt){const big=has('pack'),L=big?6.5:4,f=fwd();airK=1;for(const l of leaves){if(l.st===2)continue;const dx=l.x-me.x,dz=l.z-me.z,d=hypot(dx,dz);if(d>L||d<.1)continue;const k=(dx*f.x+dz*f.z)/d;if(k<(big?.72:.84))continue;const w=(1-d/L*.7)*(big?30:21)*dt;if(l.st===0){l.st=1;l.ox=l.x;l.oz=l.z}l.vx+=(f.x*.8+dx/d*.5)*w+(random()-.5)*dt*9;l.vz+=(f.z*.8+dz/d*.5)*w+(random()-.5)*dt*9;l.vy=min(2.2,l.vy+w*.42*random())}
 for(let i=0;i<3;i++)if(random()<.6){const v=7+random()*4,a=(random()-.5)*.35;bit(me.x+f.x*1.1,gy(me.x,me.z)+.55,me.z+f.z*1.1,(f.x+a*f.z)*v,-1.3,(f.z-a*f.x)*v,.34,.05,[.8,.8,.76],.16,0,.25)}}};
const LN=240,lg=new THREE.PlaneGeometry(.21,.17,2,2);{const p=lg.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,abs(p.getY(i))*.35-abs(p.getX(i))*.15)}
const lm=new THREE.InstancedMesh(lg,new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.9}),LN);lm.frustumCulled=false;lm.castShadow=false;lm.receiveShadow=true;{const c=new THREE.Color();for(let i=0;i<LN;i++)lm.setColorAt(i,c)}scene.add(lm);let leaves=[],leafN=0,leafAll=0,trash=[],airK=0,lpay=0;
const lO=new THREE.Matrix4(),lE=new THREE.Euler(),lQ=new THREE.Quaternion(),lP=V(),lS=V(),lC=new THREE.Color();
const leafPut=(l,i)=>{const s=l.st===2?max(0,l.k)*l.s:l.s;lO.compose(lP.set(l.x,l.y,l.z),lQ.setFromEuler(lE.set(l.a,l.b,l.c,'YXZ')),lS.set(s,s,s));lm.setMatrixAt(i,lO)};
function scatter(seed,cleared,n){let q=seed%2147483646+1;const R=()=>(q=q*16807%2147483647)/2147483647;for(let i=0;i<9;i++)R();leaves=[];leafN=cleared;const A=site?[site.area[0]-4,site.area[1]+4,site.area[2],40]:[-44,44,-13,40];let g=0,rd=0;while(leaves.length<n&&g++<14000){const road=rd<n*.35&&R()<.3,x=road||site?lerp(A[0],A[1],R()):lerp(-10,20,R()),z=road?38.5+R()*1.25:lerp(A[2],A[3],R());if(z<38.4&&(site?site.path(x,z)<.6:land.bare(x,z)<.6||x>12&&x<22&&z<-5))continue;if(blocked(x,z,.12))continue;
  if(road)rd++;leaves.push({x,z,y:gy(x,z)+.035+R()*.02,a:-PI/2+(R()-.5)*.5,b:R()*6.3,c:0,s:.75+R()*.7,st:0,vx:0,vy:0,vz:0,k:1})}leafAll=leaves.length;
 leaves.forEach((l,i)=>{if(i<cleared){l.st=2;l.k=0}const c=[[.80,.24,.02],[.90,.48,.03],[.55,.20,.04],[.72,.10,.02],[.80,.62,.08]][floor(R()*5)],v=.7+R()*.5;lC.setRGB(c[0]*v,c[1]*v,c[2]*v);lm.setColorAt(i,lC);leafPut(l,i)});lm.count=leaves.length;lm.instanceMatrix.needsUpdate=lm.instanceColor.needsUpdate=true}
function leafStep(dt){airK=max(0,airK-dt*6);let ch=false;leaves.forEach((l,i)=>{if(l.st===0||l.st===2&&l.k<=0)return;ch=true;if(l.st===2)l.k-=dt*1.6;else{l.vy-=4.5*dt;const k=1-min(1,dt*1.7);l.vx*=k;l.vz*=k;l.x+=l.vx*dt;l.y+=l.vy*dt;l.z+=l.vz*dt;l.a+=l.vx*dt*3;l.c+=dt*6;l.b+=dt*4;const g=gy(l.x,l.z)+.04;if(l.y<g){l.y=g;l.vy=0;l.vx*=1-min(1,dt*6);l.vz*=1-min(1,dt*6);const hard=site?site.path(l.x,l.z)>.5||l.z>38.3:land.bare(l.x,l.z)>.5;if(!hard&&abs(l.z-ROAD)>3.2||hypot(l.x-l.ox,l.z-l.oz)>5){l.st=2;l.k=1;leafN++;if(site)S.job.leaf=leafN;else S.today.leaf=leafN;if(++lpay%4===0)drip(1);if(lpay%10===0)ui.chores();if(leafN===leafAll){sound.flourish();ui.toast(site?'Every leaf is gone. Clean-up bonus earned!':'Spotless! Every leaf is gone. $20 bonus.');if(!site)drip(20);ui.chores()}}else if(hypot(l.vx,l.vz)<.15){l.st=0;l.vx=l.vz=0;l.a=-PI/2}}}leafPut(l,i)});if(ch)lm.instanceMatrix.needsUpdate=true}
// litter and leaves along your own road, new every day
function roadside(){for(const l of trash)farm.remove(l.g);trash=litter({sticks:9,area:[-44,44,36.95,40.9],path:(x,z)=>blocked(x,z,.3)?1:0,bare:[],start:[2.5,39]},S.day*77+5,gy);trash.forEach((l,i)=>{if((S.today.trash||[]).includes(i)){l.ok=false;l.g.visible=false}farm.add(l.g)});scatter(S.day*131+7,S.today.leaf||0,210)}
function cleared(l,hand){l.ok=false;l.g.visible=false;if(site){if(hand)drip(1);ui.chores();return}S.today.trash.push(trash.indexOf(l));drip(hand?2:1);if(trash.every(t=>!t.ok)){chore('road');sound.done();ui.toast('The roadside is clean. $15 from the town.');drip(15)}ui.chores()}
export const clean=()=>({trash:trash.filter(l=>!l.ok).length,all:trash.length,leaf:leafN,leaves:leafAll});
export function swap(){S.tool=S.tool==='blower'?'trimmer':'blower';sound.pop(1.2);ui.tool()}
let trimK=0,chT=0,snT=0,noteA=0,noteI=0,noteT=0,swp=null,drone=0,drA=0;
// cut blades of grass: they fly out of the deck, tumble, land and lie there a while
const CN=phone?700:1100,cg=new THREE.PlaneGeometry(.016,.15,1,3);{const p=cg.attributes.position;for(let i=0;i<p.count;i++){const t=p.getY(i)/.15;p.setZ(i,t*t*.06);p.setX(i,p.getX(i)*(1.15-abs(t)*1.5))}}
const cm=new THREE.InstancedMesh(cg,new THREE.MeshBasicMaterial({side:THREE.DoubleSide,toneMapped:false}),CN),cb=Array.from({length:CN},()=>({l:0}));cm.frustumCulled=false;{const O=new THREE.Matrix4().makeScale(0,0,0),c=new THREE.Color();for(let i=0;i<CN;i++){cm.setMatrixAt(i,O);cm.setColorAt(i,c)}}scene.add(cm);let ci=0;const cM=new THREE.Matrix4(),cE=new THREE.Euler(),cQ=new THREE.Quaternion(),cP=V(),cS=V(),cC=new THREE.Color();
const chaff=(x,y,z,vx,vy,vz)=>{const i=ci=(ci+1)%CN;Object.assign(cb[i],{x,y,z,vx,vy,vz,l:3.2+random()*2.5,a:random()*6,b:random()*6,c:random()*6,wa:(random()-.5)*26,wb:(random()-.5)*20,s:.7+random()*.8,rest:false});const d=.35+.65*light.day,k=(.75+random()*.7)*d;cC.setRGB(.26*k,.52*k,.06*k);cm.setColorAt(i,cC);cm.instanceColor.needsUpdate=true};
function chaffStep(dt){let ch=false;for(let i=0;i<CN;i++){const b=cb[i];if(b.l<=0)continue;b.l-=dt;if(b.rest&&b.l>.5)continue;ch=true;if(!b.rest){b.vy-=7.5*dt;const k=1-min(1,dt*1.5);b.vx*=k;b.vz*=k;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.a+=b.wa*dt;b.b+=b.wb*dt;const g=gy(b.x,b.z)+.055;if(b.y<g&&b.vy<0){b.y=g;b.rest=true;b.a=1.45+random()*.25}}
 const s=b.l<=0?0:b.s*min(1,b.l*2);cM.compose(cP.set(b.x,b.y,b.z),cQ.setFromEuler(cE.set(b.a,b.b,b.rest?0:b.c,'YXZ')),cS.set(s,s,s));cm.setMatrixAt(i,cM)}if(ch)cm.instanceMatrix.needsUpdate=true}
// every few metres of fresh cut rings a rising note
function praise(got,k,dt){if((snT-=dt)<0){snT=.045;sound.snip(k)}noteA+=got;const need=site?clamp(prog.m2*.012,4,26):9;if(noteA>need&&T>noteT){noteA=0;if(T-noteT>3)noteI=0;noteT=T+.28;sound.note(min(14,noteI),.8);noteI=noteI>=14?10:noteI+1}}
export function overhead(on){drone=on&&site?1:0;if(on)drA=0}
function sweepStep(dt){if(!swp)return;swp.t-=dt;if(swp.t>0)return;swp.t=.11;const a=swp.r;swp.r+=swp.v;land.sweep(swp.x,swp.z,a,swp.r,1.9,(x,z)=>{if(random()<.5)for(let i=0;i<2;i++)chaff(x,gy(x,z)+.1,z,(random()-.5)*1.5,2+random()*2.2,(random()-.5)*1.5);bit(x,gy(x,z)+.25,z,0,.9,0,1,.05,[1.5,1.35,.6],.8,-.2)});if(swp.r>swp.end){swp=null;prog=land.progress();ui.chores();ui.job();ui.toast('Perfect! Tap Finish to see it from above.')}}
function mowed(n,x=me.x,z=me.z){if(!site||z>site.area[3])drip(n/(site?7:mine(x,z)?9:14)*(has('catch')?1.5:1));const b4=S.today.mow;S.today.mow+=n;if(floor(b4/10)!==floor(S.today.mow/10))chore('mow')}
function bruise(x,z,r,f){if(!site)return 0;let n=0;for(const p of siteG.plants.list)if(p.ok&&(f?abs((p.x-x)*f.z-(p.z-z)*f.x)<r&&abs((p.x-x)*f.x+(p.z-z)*f.z)<.2:hypot(p.x-x,p.z-z)<r)){siteG.plants.hurt(p);n++;for(let i=0;i<5;i++)bit(p.x,gy(p.x,p.z)+.3,p.z,(random()-.5)*2,1.5,(random()-.5)*2,.8,.02,[[.5,.06,.1],[.6,.4,.03],[.6,.58,.5],[.25,.08,.45]][p.c])}if(n){sound.pop(.5);ui.toast('Careful! Those are flowers.');ui.chores()}return n}

// ---------- things you can do, by where you stand ----------
const SPOTS=[
 {at:()=>[M.x,M.z],r:1.7,say:()=>ride==='mower'?'Ride the mower':'Drive the tractor',hold:0,go(){me.riding=true;me.look=0;me.pitch=LOOK;sound.pop()}},
 {at:()=>[14.4,-10.6],r:2.6,say:()=>S.fed?null:'Feed the hens',hold:1.5,tool:'scoop',tick(p,dt){if(p>.25&&random()<dt*70){const f=fwd();bit(cam.position.x+f.x*.6,cam.position.y-.25,cam.position.z+f.z*.6,f.x*2.2+(random()-.5),.8+random(),f.z*2.2+(random()-.5),.9,.018,[.62,.42,.12])}},go(){S.fed=true;fedT=9;sound.grain();chore('feed');ui.toast(`Hens fed. Expect ${S.hens} eggs tomorrow.`)}},
 {at:()=>[18.9,-14],r:2.3,say:()=>S.eggs?`Collect ${plural('egg',S.eggs)}`:null,hold:1.1,tool:'basket',go(){S.inv.egg+=S.eggs;ui.toast(`+${plural('egg',S.eggs)}`);S.eggs=0;sound.pop();chore('eggs')}},
 ...HV.map((p,i)=>({at:()=>p,r:1.75,ok:()=>hives[i].visible,say:()=>open!==i?'Smoke and check the hive':S.hives[i]>=1?'Harvest the honey':null,hold:1.6,get tool(){return open===i?'jar':'smoker'},tick(pr,dt){if(open!==i&&random()<dt*26){const f=fwd();bit(cam.position.x+f.x*.7+f.z*-.15,cam.position.y-.22,cam.position.z+f.z*.7+f.x*.15,f.x*.7+(random()-.5)*.2,.25,f.z*.7+(random()-.5)*.2,1.7,.10,[.75,.75,.74],.30,-.25,.35);if(random()<.1)sound.smoke()}},
  go(){if(open!==i){open=i;openT=14;chore('hive');sound.smoke();ui.toast(S.hives[i]>=1?'The frames are full. Ready to harvest.':'The bees are calm and busy. Honey needs another day.')}else{S.inv.honey+=2;S.hives[i]=0;openT=2.2;sound.pop(1.3);ui.toast('+2 jars of honey')}}})),
 {at:()=>[.6,33],r:2.6,say:()=>'Find a lawn to cut',hold:0,go(){ui.jobs?.()}},
 {at:()=>[11,32.6],r:2.9,say(){const n=count(S.inv);return n?`Put ${n} ${n===1?'item':'items'} on the stand`:null},hold:.8,tool:'basket',go(){for(const k in S.inv){S.stand[k]+=S.inv[k];S.inv[k]=0}goods();sound.pop(.8);chore('stock');ui.toast('Stand stocked. Cars will stop to buy.');nextCar=min(nextCar,4)}},
 {at:()=>[-9,-8.6],r:2.7,say:()=>S.t>17||S.today.paid?'Sleep until morning':'Go to bed early',hold:1.2,go:sleep},
 ...Object.keys(LAND).map(k=>({at:()=>[signs[k].position.x,signs[k].position.z],r:3,ok:()=>signs[k].visible,say:()=>S.money>=LAND[k][2]?`Buy the ${LAND[k][0].toLowerCase()}, $${LAND[k][2]}`:`${LAND[k][0]}: $${LAND[k][2]}`,hold:1.5,go(){buy('land',k)||ui.toast(`You need $${LAND[k][2]-S.money} more for this land.`)}})),
 ...apples.map((g,i)=>({at:()=>[g.position.x,g.position.z],r:2.4,ok:()=>g.visible,say:()=>'Pick the apples',hold:1,tool:'basket',go(){S.inv.apple+=S.apples[i]||0;S.apples[i]=0;props();sound.pop();ui.toast('+3 apples')}})),
 ...pumps.map((g,i)=>({at:()=>[g.position.x,g.position.z],r:1.5,ok:()=>g.visible&&S.pump>=3,say:()=>'Pick the pumpkin',hold:.7,go(){(S.picked??=[]).push(i);S.inv.pumpkin++;if(S.picked.length===18){S.picked=[];S.pump=0}props();sound.pop(.7);ui.toast('+1 pumpkin')}}))];
const fwd=()=>{const y=me.riding?M.yaw+me.look:me.yaw;return V(-sin(y),0,-cos(y))};
let spot=null,held=0,pressing=false,tapped=false;
export const input={x:0,y:0,look(dx,dy){if(me.riding)me.look=clamp(me.look-dx,-2.6,2.6);else me.yaw-=dx;me.pitch=clamp(me.pitch-dy,-1.25,1.1);me.lookT=1.6},press(d){pressing=d;if(d)tapped=true;else held=0}};
function findSpot(){if(me.riding){const f={x:M.x,z:M.z};if(abs(M.v)>.6)return null;return{say:()=>ride==='mower'?'Get off the mower':'Get off the tractor',hold:0,go(){let done=false;me.pitch=site?-.5:-.34;for(const[a,d]of[[-PI/2,1.15],[PI/2,1.15],[PI,1.5],[0,1.9]]){const y=M.yaw+a,x=f.x-sin(y)*-d,z=f.z-cos(y)*-d;if(!blocked(x,z,.3)){me.x=x;me.z=z;done=true;break}}if(!done)return;me.riding=false;me.yaw=M.yaw+me.look;M.v=0;sound.pop(.8)}}}
 const bins=(site?lit:trash).filter(l=>l.ok&&hypot(l.x-me.x,l.z-me.z)<2).map(l=>l.spot??={at:()=>[l.x,l.z],r:1.9,say:()=>l.kind==='can'?'Pick up the can':'Pick up the stick',hold:.2,go(){cleared(l,true);sound.pop(1.1)}});
 if(pressing&&held>0&&lastSpot?.free&&lastSpot.at&&lastSpot.say()){const[x,z]=lastSpot.at();if(hypot(x-me.x,z-me.z)<lastSpot.r+.4)return lastSpot}
 let best=S.tool==='blower'&&has('blower')?blower:trimmer,bs=9;const P0=site?[SPOTS[0],...bins]:[...SPOTS,...bins];for(const s of P0){if(s.ok&&!s.ok())continue;const[x,z]=s.at(),d=hypot(x-me.x,z-me.z);if(d>s.r)continue;const f=fwd(),k=d-((x-me.x)*f.x+(z-me.z)*f.z)/(d+.1)*1.3+(s===SPOTS[0]?.7:0)+(s.bias||0);if(k<bs&&s.say()){bs=k;best=s}}return best}

fm=makeFarm({S:()=>S,farm,place,land,gy,bit,chaff,sound,ui,me,M,cam,has,fwd,drip,earn,goods,plural,praise,save,stand,props:renderer.properties,gl:renderer.getContext(),soilPut:f=>f?.(renderer.state),shake:k=>shakeK=max(shakeK,k),air:k=>airK=max(airK,k)});
SPOTS.push({at:()=>[other.x,other.z],r:2.1,ok:()=>!!tm&&!site,say:()=>ride==='mower'?'Drive the tractor':'Ride the mower',hold:0,go(){swapRide();me.riding=true;me.look=0;me.pitch=LOOK;sound.pop()}},...fm.spots);layout();goods();
if(!S.job&&blocked(M.x,M.z,.6)){M.x=-3.5;M.z=27;M.yaw=.2}
export const onTractor=()=>me.riding&&ride==='tractor',work=()=>fm;

// ---------- cars ----------
const cars=[];let nextCar=6,ck=0;
function traffic(dt){if((nextCar-=dt)<0){nextCar=11+random()*15;const near=random()<.62||count(S.stand)>0&&random()<.7,m=P.vehicle(ck++);scene.add(m);cars.push({m,dir:near?-1:1,x:near?230:-230,v:15,z:ROAD+(near?-1.6:1.6),st:!site&&near&&count(S.stand)>0&&!cars.some(c=>c.st)?1:0,w:0})}
 for(const c of[...cars]){let want=15;if(site&&c.st)c.st=0;if(c.st===1){if(!count(S.stand))c.st=0;const d=c.x-11;want=clamp(d*.55,0,15);c.z=lerp(ROAD-1.6,ROAD-3.0,ss(30,5,d));if(d<.6){c.st=2;c.w=4.2;sound.horn()}}else if(c.st===2){want=0;if((c.w-=dt)<0){c.st=3;const all=Object.entries(S.stand).flatMap(([k,n])=>Array(n).fill(k)).sort(()=>random()-.5).slice(0,3+floor(random()*6)),got={};let sum=0;for(const k of all){S.stand[k]--;got[k]=(got[k]||0)+1;sum+=price(k)}goods();if(sum){earn(sum,'Sold '+Object.entries(got).map(([k,n])=>plural(k,n)).join(', '))}}}else if(c.st===3)c.z=lerp(ROAD-3.0,ROAD-1.6,ss(11,-12,c.x));
  {const a=(me.x-c.x)*c.dir;if(a>-1&&a<5+c.v*1.3&&abs(me.z-c.z)<2.5){want=0;if(!c.hk){c.hk=1;sound.horn()}}}c.v+=clamp(want-c.v,-11*dt,3.4*dt);c.x+=c.dir*c.v*dt;c.m.position.set(c.x,.0,c.z);c.m.rotation.y=c.dir<0?PI:0;for(const w of c.m.wheels)w.rotation.z-=c.v*dt/.35;if(abs(c.x)>240){scene.remove(c.m);c.m.traverse(o=>o.geometry?.dispose());cars.splice(cars.indexOf(c),1)}}}

function henAI(dt,T){for(const h of hens){const p=h.p;p.t-=dt;if(p.t<0){if(fedT>0){p.tx=14.4+(random()-.5)*2.1;p.tz=-10.6+(random()<.5?-.45:.45)+(random()-.5)*.2;p.st=1;p.t=2+random()*2}else{p.st=random()<.45?1:random()<.7?2:0;p.t=1+random()*3;p.tx=13.1+random()*7.7;p.tz=-12.4+random()*6.6}}
  let sp=0;if(p.st===1){const dx=p.tx-p.x,dz=p.tz-p.z,d=hypot(dx,dz);if(d<.12){p.st=2}else{let da=Math.atan2(dx,dz)-p.a;da=Math.atan2(sin(da),cos(da));p.a+=clamp(da,-4*dt,4*dt);sp=(fedT>0?1.5:.42)*max(0,cos(da));p.x=clamp(p.x+sin(p.a)*sp*dt,12.9,21.1);p.z=clamp(p.z+cos(p.a)*sp*dt,-12.7,-5.7)}}
  for(const o of hens)if(o!==h){const dx=p.x-o.p.x,dz=p.z-o.p.z,d=hypot(dx,dz);if(d<.3&&d>0){p.x+=dx/d*(.3-d)*.3;p.z+=dz/d*(.3-d)*.3}}
  p.ph=(p.ph||0)+sp*dt*26;const pk=p.st===2?max(0,sin(T*(fedT>0?9:5)+p.a*7)):0;p.pk=lerp(p.pk||0,p.st===2?.35+.65*pk:0,1-Math.exp(-dt*14));h.position.set(p.x,gy(p.x,p.z)+abs(sin(p.ph*.5))*.008*(sp>0),p.z);h.rotation.y=p.a;h.rotation.x=p.pk*.42;h.head.position.set(0,.375-p.pk*.15,.155+p.pk*.10+(sp>0?sin(p.ph)*.018:0));h.head.rotation.x=p.pk*1.1;h.head.rotation.y=p.st===0?sin(T*1.7+p.a*9)*.6:0;h.legs[0].rotation.x=sin(p.ph*.5)*.7*(sp>0)-p.pk*.42;h.legs[1].rotation.x=-sin(p.ph*.5)*.7*(sp>0)-p.pk*.42}}

// ---------- one step of time ----------
const gl=renderer.getContext(),wm=new THREE.Matrix4(),hm=new THREE.Matrix4(),X=V(),Y=V(),Z=V();let quart=0,T=0,lastSpot=null,cutK=0,saveT=0,lastMin=-1;
function gripAt(phi,s){const r=.185,c=cos(phi),n=sin(phi);X.set(n*s,-c*s,0);Z.set(c*.42,n*.42-.55,.82);Z.addScaledVector(X,-Z.dot(X)).normalize();Y.crossVectors(Z,X);hm.makeBasis(X,Y,Z).setPosition(c*r,n*r,0);return hm}
function step(dt,play){T+=dt;
 if(play&&!busy){if(S.t<20.3){S.t+=dt*(site?.0117:.0233);if(S.t>=20.3)ui.toast(site?'It is getting dark. Finish up and head home.':'It is getting dark. Head to the house and sleep.')}if(floor(S.t*6)!==lastMin){lastMin=floor(S.t*6);ui.clock()}}
 setTime(S.t);fedT=max(0,fedT-dt);trimK=max(0,trimK-dt*5);
 if(site&&play&&(progT-=dt)<0){progT=.3;const d=floor(prog.done*100);prog=land.progress();if(d!==floor(prog.done*100)){ui.chores();ui.job()}const h=floor(prog.done*4);if(h>(quart||0)){if(h<4){const t=max(2,round(site.pay*.05));drip(t);ui.toast(`${h*25}% done! $${t} tip.`)}sound.note(5+h*2);sound.note(7+h*2)}quart=h;if(said<1&&prog.done>.8){said=1;ui.toast('Almost there. The grass you missed is glowing.')}if(said<2&&prog.done>=.95){said=2;sound.flourish();const A=site.area,w=hypot(A[1]-A[0],A[3]-A[2]);swp={x:me.x,z:me.z,r:0,v:w/13,end:w*1.05,t:0}}}
 const toolK=site?0:fm.step(dt);shakeK=max(0,shakeK-dt*.12);chaffStep(dt);sweepStep(dt);leafStep(dt);sound.air(airK);{const D=P.DECK(S.mower);land.U.uDeck.value.set(M.x-sin(M.yaw)*D,M.z-cos(M.yaw)*D,P.MOWERS[S.mower].r,me.riding&&play&&ride==='mower'?1:0)}
 land.U.uHint.value=site&&!drone&&prog.done>.8?.16+.12*sin(T*3):0;
 const tr=ride==='mower'?P.MOWERS[S.mower]:TRACTOR,tv=tr.v*(has('kit')&&ride==='mower'?1.2:1);workK=max(0,workK-dt*3);let cutting=0;
 if(me.riding){const side=play&&abs(input.x)>.45&&abs(input.y)<.4&&!busy,thr=play&&!busy?side?.45:input.y:0,want=thr>0?thr*tv:thr*tv*.5;M.v+=clamp(want-M.v,-5*dt,2.6*dt);M.st=lerp(M.st,play?input.x*(.35+.65*abs(input.x)):0,1-Math.exp(-dt*6));
  const yaw=M.yaw;M.yaw-=M.v*Math.tan(M.st*.66)/1.15*dt;if(abs(input.x)<.16&&M.v>1){const g=round(M.yaw/(PI/2))*PI/2-M.yaw;if(abs(g)<.24)M.yaw+=clamp(g,-.45*dt,.45*dt)}const f=V(-sin(M.yaw),0,-cos(M.yaw));M.ntT=(M.ntT||0)-dt;if(abs(M.v)>.01||thr>.3){const x0=M.x,z0=M.z,hit=slide(M,f.x*M.v*dt,f.z*M.v*dt,.6);const fd=M.v>0?P.DECK(S.mower)+.08:1.0,nose=a=>{const y=M.yaw+a,k=sign(M.v);return blocked(M.x-sin(y)*fd*k,M.z-cos(y)*fd*k,.3)};if(nose(0)){let t=0;for(const a of[.3,.6,1,1.5,2]){const l=!nose(a),r=!nose(-a);if(l||r){t=l&&r?(M.st<0?1:M.st>0?-1:(M.nt||1)):l?1:-1;break}}if(M.ntT>0&&M.nt)t=M.nt;M.nt=t;M.ntT=.7;if(M.v>0&&t){M.yaw+=t*2.1*dt;M.x-=f.x*M.v*dt*.75;M.z-=f.z*M.v*dt*.75;M.v=min(M.v,tv*.6)}else{M.x-=f.x*M.v*dt;M.z-=f.z*M.v*dt;M.v*=.6}}else{if(hit)M.v*=1-min(1,dt*3)}
   // pressed against something: keep turning the same way until there is room
   if(thr>.3&&hypot(M.x-x0,M.z-z0)<.3*dt){M.jam=(M.jam||0)+dt;if(M.jam>.12){M.nt=M.nt||(random()<.5?-1:1);M.ntT=.7;M.yaw+=M.nt*1.9*dt;M.v=max(M.v,.9)}}else M.jam=max(0,(M.jam||0)-dt*2);
   if(play&&M.v>.15&&ride==='tractor'){const D=P.DECK(),k=fm.work(M.x+f.x*D,M.z+f.z*D,f);if(k){workK=1;praise(k*1.5,.8,dt)}cutting=workK*.55}else if(play&&M.v>.15){const D=P.DECK(S.mower)-.5,gf=V(-sin(M.yaw+M.sw),0,-cos(M.yaw+M.sw)),cx=M.x+f.x*.5+gf.x*D,cz=M.z+f.z*.5+gf.z*D,c=land.cut(gl,renderer.properties,cx,cz,tr.r,f.x,f.z,.2);c.put?.(renderer.state);
    // thin slivers beside an earlier strip get pulled in too
    for(const s of[-1,1]){const px=-f.z*s,pz=f.x*s;let far=0;for(let u=tr.r+.15;u<tr.r+.62;u+=.15){const X=cx+px*u,Z=cz+pz*u;if(land.tall(X,Z)<.25||land.bare(X,Z)>.45){far=u;break}}if(far>tr.r+.2){const w=(far-tr.r)/2+.1,q=land.cut(gl,renderer.properties,cx+px*(tr.r+w-.08),cz+pz*(tr.r+w-.08),w,f.x,f.z);q.put?.(renderer.state);c.got+=q.got}}if(site)bruise(cx,cz,tr.r*.9,f);{for(const l of site?lit:trash)if(l.ok&&abs((l.x-cx)*f.z-(l.z-cz)*f.x)<tr.r+.2&&abs((l.x-cx)*f.x+(l.z-cz)*f.z)<.4){l.hit=true;cleared(l,false);l.kind==='can'?sound.clank():sound.crunch();for(let i=0;i<16;i++)bit(l.x,gy(l.x,l.z)+.15,l.z,(random()-.5)*5,1+random()*2.5,(random()-.5)*5,.7,.025,[.22,.14,.08]);ui.chores()}}if(c.got>0){cutting=min(1,c.got/(dt*tr.r*1.6*max(1,M.v)+.001));praise(c.got,cutting,dt);mowed(c.got,cx,cz);if(!site)S.bales+=c.got;if(S.bales>=90){S.bales-=90;S.inv.hay++;sound.pop(.6);ui.toast('+1 hay bale')}
     const rx=cos(M.yaw),rz=-sin(M.yaw),y0=gy(cx,cz);chT+=dt*(50+tr.r*110)*cutting;while(chT>1){chT--;const u=(random()*2-1)*tr.r,v=random();chaff(cx+rx*u+f.x*.1,y0+.25+random()*.12,cz+rz*u+f.z*.1,rx*(u*.9+(random()-.5)*1.6)+f.x*(M.v+.3+v*1.5),1.7+random()*2.1,rz*(u*.9+(random()-.5)*1.6)+f.z*(M.v+.3+v*1.5))}
     if(random()<cutting*.5){const u=(random()*2-1)*tr.r;bit(cx+rx*u,y0+.35,cz+rz*u,f.x*M.v,.7,f.z*M.v,.8,.10,[.30,.36,.14],.13,.3,.4)}}}}
  me.x=M.x;me.z=M.z;if((me.lookT=(me.lookT||0)-dt)<0&&abs(M.v)>.5)me.look=lerp(me.look,-M.st*.18,1-Math.exp(-dt*1.6))}
 else{M.v=0;M.st=lerp(M.st,0,dt*3);if(play&&!busy){const l=hypot(input.x,input.y);if(l>.08&&(!(held>0)||spot?.free)){const sp=(held>0&&!spot?.free?1.5:held>0?2.2:3.0)*(has('boots')?1.4:1)*min(1,l),a=me.yaw-Math.atan2(input.x,input.y);slide(me,-sin(a)*sp*dt,-cos(a)*sp*dt,.28);me.step+=sp*dt;if(me.step>1.45){me.step=0;sound.step()}me.bob+=sp*dt*2.17}}}
 cutK=lerp(cutK,cutting,1-Math.exp(-dt*8));
 // the reel swings aside so its end slides along a fence instead of through it
 {let want=0;const L=site?site.fences||[]:fences;if(me.riding&&L.length){const e=(w,s)=>{const a=M.yaw+w,X=M.x-sin(M.yaw)*.5-sin(a)*1.8,Z=M.z-cos(M.yaw)*.5-cos(a)*1.8;return crosses(L,M.x,M.z,X+cos(a)*s*(tr.r+.1),Z-sin(a)*s*(tr.r+.1))};const l=e(0,-1),r=e(0,1);if(l!==r)for(let k=1;k<9;k++){want=(l?-1:1)*k*.055;if(!e(want,l?-1:1))break}}M.sw=lerp(M.sw||0,want,1-Math.exp(-dt*9));if(abs(M.sw)<.002)M.sw=0;mw.front.rotation.y=M.sw}
 // bales drop off at the stand as you drive past
 if(!site&&play&&me.riding&&count(S.inv)&&hypot(M.x-11,M.z-31)<6.5){const n=count(S.inv);for(const k in S.inv){S.stand[k]+=S.inv[k];S.inv[k]=0}goods();sound.pop(.8);chore('stock');ui.toast(`${n} ${n===1?'item':'items'} dropped at the farm stand.`);nextCar=min(nextCar,4)}
 if(mill&&built('mill'))mill.fan.rotation.z+=dt*(1.1+.5*sin(T*.3));
 if(tm&&!site){const w=fm.phase==='grow'?'plow':fm.phase,on=ride==='tractor'&&me.riding,inF=on&&fm.phase!=='grow'&&M.x>7&&M.x<25&&M.z>5&&M.z<31;for(const k in tm.tools){tm.tools[k].visible=k===w}tm.front.position.y=lerp(tm.front.position.y,inF?0:.24,1-Math.exp(-dt*4));if(inF&&play)tm.tools[w].spin.rotation.x-=dt*(w==='plow'?16:w==='plant'?M.v*5:5+M.v)}
 // place mower
 const f=V(-sin(M.yaw),0,-cos(M.yaw)),h0=gy(M.x,M.z),pf=gy(M.x+f.x,M.z+f.z),pb=gy(M.x-f.x,M.z-f.z),pl=gy(M.x-f.z*.45*-1,M.z+f.x*.45*-1),pr=gy(M.x+f.z*.45*-1,M.z-f.x*.45*-1),shk=me.riding?(.0016+.0015*abs(M.v)/tv):0;
 mw.position.set(M.x,h0+sin(T*61)*shk,M.z);mw.rotation.set(Math.atan2(pf-pb,2),M.yaw,Math.atan2(pl-pr,.9)*-1+sin(T*47)*shk*.8,'YXZ');for(const w of mw.wheels){w.spin.rotation.x-=M.v*dt/w.R;if(w.steer)w.rotation.y=-M.st*.55}
 mw.sw.rotation.z=-M.st*.95;if(me.riding&&play)mw.reel.rotation.x-=dt*(9+M.v*3);mw.legs.visible=mw.body.visible=armL.visible=armR.visible=me.riding&&!drone;
 land.U.uMow.value.set(M.x,M.z,cos(M.yaw),sin(M.yaw));
 if(me.riding){mw.sw.updateMatrix();mw.sw.parent.updateMatrix();wm.multiplyMatrices(mw.sw.parent.matrix,mw.sw.matrix);armR.pose(wm.clone().multiply(gripAt(.66,-1)),V(.23,1.24+(mw.lift||0),.44));armL.pose(wm.clone().multiply(gripAt(PI-.66,1)),V(-.23,1.24+(mw.lift||0),.44))}
 // camera
 if(me.riding){mw.updateMatrixWorld(true);const e=mw.eye.clone();e.x+=me.look*-.05;cam.position.copy(e.applyMatrix4(mw.matrixWorld));cam.rotation.set(me.pitch+mw.rotation.x*.6,M.yaw+me.look,mw.rotation.z*.6-M.st*.018*abs(M.v)/tv)}else{cam.position.set(me.x,gy(me.x,me.z)+1.62+sin(me.bob*2)*.022,me.z);cam.rotation.set(me.pitch,me.yaw,sin(me.bob)*.004)}
 if(shakeK>0){cam.position.y+=(random()-.5)*shakeK;cam.rotation.z+=(random()-.5)*shakeK*.5}
 if(drone&&site){drA+=dt;const A=site.area,w=A[1]-A[0],d=A[3]-A[2],x=(A[0]+A[1])/2,z=(A[2]+A[3])/2,hw=Math.tan(cam.fov*PI/360)*cam.aspect,L=max(w*.56/hw,d*.9)*(1.12-.12*ss(0,3,drA)),a=sin(drA*.22)*.5,p=.80;cam.position.set(x+sin(a)*cos(p)*L,sin(p)*L,z+cos(a)*cos(p)*L);cam.rotation.set(-p-(cam.aspect<1?.30:.1),a,0)}
 // actions
 spot=play&&!busy?findSpot():null;if(spot!==lastSpot&&!(spot&&pressing&&held===0)){held=0}lastSpot=spot;if(spot&&(pressing||tapped&&!spot.hold)){held+=dt;spot.tick?.(held/(spot.hold||1),dt);if(held>=(spot.hold||0)){pressing=false;held=0;const s=spot;s.go();spot=null}}else held=0;if(play)tapped=false;ui.act(spot?spot.say():null,spot?.free?min(held*9,1):spot?.hold?held/spot.hold:0,spot?.hold>0);
 const tk=!me.riding&&!drone&&spot?.tool;hold.visible=!!tk;armW.visible=!!tk;for(const k in tool)tool[k].visible=k===tk;if(tk){const p=held/(spot.hold||1),sw=tk==='scoop'?sin(p*PI*4)*.09*(p>0):sin(p*PI)*.06,py=cam.aspect<1?-.23:-.26,px=cam.aspect<1?.10:.22;hold.position.set(px,py+sin(me.bob*2)*.008+(tk==='basket'?.02:0),-.46-sw);hold.rotation.set(sw*2.4,.12,0);if(tk==='basket')tool.basket.eggs.forEach((e,i)=>e.visible=i<S.inv.egg+(p>.4?S.eggs:0));hm.makeRotationX(.55);if(tk==='trimmer'){const c=cos(me.pitch),n=sin(me.pitch),y=-.40+sin(me.bob*2)*.01,z=-.18;hold.position.set(.17,y*c-z*n*-1,-y*n+z*c);hold.rotation.set(-me.pitch-.26,.10+sin(T*2.3)*.05*trimK,0);hold.scale.setScalar(1.42);tool.trimmer.spin.rotation.z=T*40;tool.trimmer.spin.visible=trimK>0;hm.makeRotationX(-.2).setPosition(.05,0,0);armW.pose(hm,V(.20,-.16,.40))}else if(tk==='blower'){const c=cos(me.pitch),n=sin(me.pitch),y=-.31+sin(me.bob*2)*.01,z=-.56;hold.position.set((cam.aspect<1?.15:.27)+sin(T*60)*.0015*airK,y*c+z*n,-y*n+z*c);hold.rotation.set(-me.pitch-.24,.06,0);hold.scale.setScalar(1.05);hm.makeRotationX(.1);armW.pose(hm,V(.16,-.14,.50))}else if(tk==='hedge'||tk==='saw'||tk==='washer'){const c=cos(me.pitch),n=sin(me.pitch),on=held>0?1:0,q=tk==='washer'?[.15,-.20,-.42,.10]:tk==='saw'?[.17,-.25,-.50,-.05]:[.14,-.23,-.44,.02],y=q[1]+sin(me.bob*2)*.01,z=q[2]-(tk==='saw'?on*.05:0),j=on*(tk==='washer'?.002:.004);hold.position.set((cam.aspect<1?q[0]:q[0]+.12)+(random()-.5)*j,y+(random()-.5)*j,z);hold.rotation.set(q[3],tk==='hedge'?.10+sin(T*2.2)*.35*on:tk==='washer'?.16:tk==='saw'?.85:.14,tk==='saw'&&spot.hold<2?0:tk==='saw'?1.2:0);hold.scale.setScalar(1);hm.makeRotationX(.1);armW.pose(hm,V(.16,-.16,.50))}else{hold.scale.setScalar(1);armW.pose(hm,V(.16,-.18,.52))}}
 // hives
 if(!site){openT-=dt;if(openT<0)open=-1;hives.forEach((h,i)=>{const k=open===i?1:0;h.k=lerp(h.k||0,k,1-Math.exp(-dt*5));h.lid.position.set(-.42*h.k,1.14+.05*sin(h.k*PI)-.1*h.k*0,0);h.lid.rotation.z=h.k*1.15;h.frame.visible=h.k>.05;h.frame.position.y=1.0+.32*h.k;h.frame.children.at(-1).scale.y=max(.12,S.hives[i])});
 henAI(dt,T)}traffic(dt);yard.wave(T);birds.material.uniforms.t.value=T;birds.material.uniforms.l.value.copy(light.sunC).multiplyScalar(.12).add(light.amb);bee.material.uniforms.t.value=T;bee.material.uniforms.n.value=nHives()-.5;bee.material.uniforms.l.value.copy(light.sunC).multiplyScalar(.2).add(light.amb);
 if(random()<dt*7&&light.day>.3){const a=random()*6.3,r=2+random()*9;bit(cam.position.x+cos(a)*r,cam.position.y-1+random()*1.8,cam.position.z+sin(a)*r,.35,.05,.12,5,.012,[1.5,1.35,.9],.7,-.01)}
 bits.forEach((b,i)=>{if(b.l>0){b.l-=dt;b.vy-=b.g*dt;const dr=1-min(1,dt*(b.g>1?1.4:.6));b.vx*=dr;b.vz*=dr;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;const u=b.l/b.L,k=i*4;pp[i*3]=b.x;pp[i*3+1]=b.y;pp[i*3+2]=b.z;ps[i]=b.s+b.grow*(1-u);const s=b.a===1?3.4*light.day+.2:.5*light.day+.12;pc[k]=b.col[0]*s;pc[k+1]=b.col[1]*s;pc[k+2]=b.col[2]*s;pc[k+3]=b.a===1?1:b.a*min(1,u*3)*min(1,(1-u)*8)}else ps[i]=0});for(const k in pg.attributes)pg.attributes[k].needsUpdate=true;
 const cd=cars.reduce((a,c)=>{const d=hypot(c.x-me.x,c.z-me.z);return d<a[0]?[d,min(1,.25+c.v/13)]:a},[99,0]);toolK>0?sound.engine(true,2.5,.30):trimK>0?sound.engine(true,2.3,.35):airK>.1?sound.engine(true,1.7,0):sound.engine(me.riding&&play,min(1,abs(M.v)/tr.v)*(ride==='tractor'?.55:1),cutK);sound.world(dt,{riding:me.riding,hive:site?99:min(...HV.map(([x,z])=>hypot(x-me.x,z-me.z))),hen:site?99:hypot(17-me.x,-9-me.z),car:cd[0],carV:cd[1],day:light.day});
 if(play&&(saveT+=dt)>12){saveT=0;save()}}
const sign=Math.sign;

// ---------- drawing ----------
const RT=o=>new THREE.WebGLRenderTarget(2,2,{type:THREE.HalfFloatType,...o}),main=RT({samples:fast?0:4}),bA=RT({depthBuffer:false}),bB=RT({depthBuffer:false}),qs=new THREE.Scene(),qc=new THREE.OrthographicCamera(-1,1,1,-1,0,1),quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));quad.frustumCulled=false;qs.add(quad);
const pass=(u,f)=>new THREE.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 u;uniform sampler2D s;'+f});
const bright=pass({s:{value:null},p:{value:new THREE.Vector2()}},'uniform vec2 p;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++)c+=min(texture2D(s,u+p*(vec2(i%2,i/2)*2.-1.)).rgb,vec3(24.));c*=.25;float l=dot(c,vec3(.3,.6,.1));gl_FragColor=vec4(c*smoothstep(1.1,3.2,l),1.);}'),
 blur=pass({s:{value:null},p:{value:new THREE.Vector2()}},'uniform vec2 p;void main(){vec3 c=texture2D(s,u).rgb*.2;float w=.2;for(int i=1;i<9;i++){float k=.2*exp(-float(i*i)*.045);c+=(texture2D(s,u+p*float(i)).rgb+texture2D(s,u-p*float(i)).rgb)*k;w+=k*2.;}gl_FragColor=vec4(c/w,1.);}'),
 last=pass({s:{value:null},b:{value:null},e:{value:1},t:{value:0}},`uniform sampler2D b;uniform float e,t;vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
 void main(){vec3 c=texture2D(s,u).rgb+texture2D(b,u).rgb*.20;vec2 q=u-.5;c*=e*(1.-dot(q,q)*.38);c=aces(c*.78);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.10);c=mix(c*vec3(.97,.99,1.03),c*vec3(1.03,1.005,.95),smoothstep(.1,.7,l));
 c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));c+=(fract(sin(dot(gl_FragCoord.xy+t,vec2(12.9898,78.233)))*43758.5453)-.5)*.014;gl_FragColor=vec4(c,1.);}`);
const draw=(m,to)=>{quad.material=m;renderer.setRenderTarget(to);renderer.render(qs,qc)};
let W=0,H=0,level=0;const LV=phone?[[1.75,1],[1.5,.8],[1.25,.62],[1,.5],[.85,.38]]:[[1.5,1],[1.25,.9],[1,.75],[.8,.5]];
export function resize(){W=innerWidth;H=innerHeight;const[d,g]=LV[level],r=fast?+(Q.get('dpr')||1):min(devicePixelRatio||1,d);renderer.setPixelRatio(r);renderer.setSize(W,H,false);const w=round(W*r),h=round(H*r);main.setSize(w,h);bA.setSize(w>>2,h>>2);bB.setSize(w>>2,h>>2);cam.aspect=W/H;cam.fov=cam.aspect<1?76:58;cam.updateProjectionMatrix();land.U.uDen.value=g;const ph=h/(2*Math.tan(cam.fov*PI/360));pm.uniforms.h.value=ph;bee.material.uniforms.h.value=ph}
addEventListener('resize',resize);resize();
function render(){const L=light.sun,c=SR*.55,f=fwd(),ax=cam.position.x+f.x*c,az=cam.position.z+f.z*c;
 // keep the shadow grid from swimming as you move
 const tx=2*SR/sun.shadow.mapSize.x,r=X.set(L.z,0,-L.x).normalize(),u=Y.crossVectors(L,r),p=Z.set(ax,0,az),a=round(p.dot(r)/tx)*tx,b=round(p.dot(u)/tx)*tx,d=p.dot(L);p.set(0,0,0).addScaledVector(r,a).addScaledVector(u,b).addScaledVector(L,d);sun.target.position.copy(p);sun.position.copy(p).addScaledVector(L,110);sun.color.setRGB(light.sunC.x,light.sunC.y,light.sunC.z);sun.intensity=1.0;scene.environmentIntensity=1.0;
 cam.updateMatrixWorld();land.update(cam,0);trees.update(cam);
 renderer.setRenderTarget(main);renderer.render(scene,cam);if(sun.shadow.map){land.U.uSh.value=sun.shadow.map.texture;land.U.uShM.value.copy(sun.shadow.matrix);land.U.uShOn.value=1}
 const w=main.width,h=main.height;bright.uniforms.s.value=main.texture;bright.uniforms.p.value.set(1/w,1/h);draw(bright,bA);blur.uniforms.s.value=bA.texture;blur.uniforms.p.value.set(5/w,0);draw(blur,bB);blur.uniforms.s.value=bB.texture;blur.uniforms.p.value.set(0,5/h);draw(blur,bA);
 last.uniforms.s.value=main.texture;last.uniforms.b.value=bA.texture;last.uniforms.t.value=T%1*90;last.uniforms.e.value=lerp(1.5,1.02,ss(-2,16,light.elev));draw(last,null)}
export const game={playing:false,M,me,S:()=>S,scene,cam,land,light,step,render,sky,hens,cars,renderer,trees,buildHouse,layout,props,goods,SPOTS,sleep,leaves:()=>leaves,trash:()=>trash,fm,swapRide,ride:()=>ride,other,lit:()=>lit,siteG:()=>siteG,blocked,enter};
{const s=S.job&&SITES.find(q=>q.id===S.job.id);if(s)enter(s,S.job);else{S.job=null;roadside()}}
let lt=0,avg=16,cool=4,re=false,was=0,cap=false;function frame(t){if(!quiet)requestAnimationFrame(frame);const dt=min(.05,(t-lt)/1000||.016),raw=t-lt;lt=t;if(document.hidden)return;if(re){re=false;resize()}land.U.uTime.value+=dt;step(dt,game.playing);sky.update(dt,scene);render();
 if(raw<200){avg+=(raw-avg)*.05;if((cool-=dt)<0){if(was&&avg>30&&avg<36&&avg>was-3){cap=true;level--;was=0;cool=5;re=true}else if(avg>(cap?40:24)&&level<LV.length-1){was=avg;level++;cool=5;avg=17;re=true}else{was=0;cool=1}}}}
if(!Q.has('manual'))requestAnimationFrame(frame);
addEventListener('visibilitychange',()=>{sound.hide(document.hidden);if(document.hidden&&game.playing&&!quiet)save()});addEventListener('pagehide',()=>{if(game.playing&&!quiet)save()});
