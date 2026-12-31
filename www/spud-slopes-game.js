import * as THREE from './arcade-three.module.min.js';
import {makeTracker} from './spud-slopes-track.js';
import {buildSound,openSound,closeSound} from './spud-slopes-sound.js';
// The page around the game (records, missions, leaderboard, gear shop) plugs in here.
export const hooks={start(){},end(){},tick(){},menu(){}};
const $=i=>document.getElementById(i),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),{sin,cos,abs,min,max,floor,sqrt,PI}=Math;
const _pool=Array.from({length:192},()=>V());let _pi=0;const Q3=(x=0,y=0,z=0)=>_pool[_pi=(_pi+1)%192].set(x,y,z);
const clamp=(v,a,b)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const SUN=V(-.76,.285,-.60).normalize();

// ---------- noise ----------
const hash=(x,y)=>{let n=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296};
function vn(x,y){const i=floor(x),j=floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return(hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v}
function ridged(x,y,o=5){let a=0,w=.55,p=1;for(;o--;){let n=1-abs(vn(x,y)*2-1);n*=n;a+=n*w*p;p=n;x=x*2.1+7.3;y=y*2.1+3.1;w*=.5}return a}
const rng=s=>()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};

// ---------- fog: distance haze, valley mist, glow toward the sun ----------
const G=n=>n.toFixed(4);
THREE.ShaderChunk.fog_pars_vertex='#ifdef USE_FOG\nvarying vec3 vFp;\n#endif';
THREE.ShaderChunk.fog_vertex='#ifdef USE_FOG\nvFp=transpose(mat3(viewMatrix))*mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment='#ifdef USE_FOG\nvarying vec3 vFp;uniform vec3 fogColor;uniform float fogDensity;\n#endif';
THREE.ShaderChunk.fog_fragment=`#ifdef USE_FOG
{float L=length(vFp);vec3 fd=vFp/L;float f=1.-exp(-pow(L*fogDensity,1.45));
f=max(f,smoothstep(-70.,-200.,vFp.y)*smoothstep(130.,460.,L)*.95); // mist lying in the valley
f+=(1.-f)*.30*smoothstep(260.,900.,L)*exp(-pow((vFp.y-18.-L*.02)/46.,2.)); // a band of haze across the peaks

float s=max(dot(fd,vec3(${G(SUN.x)},${G(SUN.y)},${G(SUN.z)})),0.);gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*(.92+vec3(.85,.52,.16)*s*s*s),f);
#ifdef OPAQUE
gl_FragColor.a=1.-max(smoothstep(420.,1500.,L)*.55,smoothstep(3.0,1.1,L));
#endif
}
#endif`;

THREE.ShaderChunk.project_vertex=`vec4 mvPosition=vec4(transformed,1.);
#ifdef USE_BATCHING
mvPosition=batchingMatrix*mvPosition;
#endif
#ifdef USE_INSTANCING
mvPosition=instanceMatrix*mvPosition;
#endif
#ifdef GROW
{vec4 w=modelMatrix*mvPosition;
#ifdef USE_INSTANCING
vec3 o=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
#else
vec3 o=w.xyz;
#endif
w.y-=(o.y-o.z*.3)*smoothstep(360.,585.,cameraPosition.z-o.z);mvPosition=viewMatrix*w;}
#else
mvPosition=modelViewMatrix*mvPosition;
#endif
gl_Position=projectionMatrix*mvPosition;`;
const grow=m=>{(m.defines??={}).GROW='';return m};

const FR={fr:{value:0}};
const WU={wT:{value:0},wS:{value:0},shk:{value:new THREE.Vector4(0,0,0,0)}};

// tiling detail map: xy = slope, z = height, w = sparkle
const detail=(()=>{const n=256,h=new Float32Array(n*n),d=new Uint8Array(n*n*4);
 const tn=(x,y,f)=>{const X=x*f/n,Y=y*f/n,i=floor(X),j=floor(Y),a=X-i,b=Y-j,u=a*a*(3-2*a),v=b*b*(3-2*b),q=(p,r)=>hash((p%f)+f*13,(r%f)+f*7);return(q(i,j)*(1-u)+q(i+1,j)*u)*(1-v)+(q(i,j+1)*(1-u)+q(i+1,j+1)*u)*v};
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){let s=0,w=.5;for(let f=4;f<=128;f*=2){s+=tn(x,y,f)*w;w*=.56}h[y*n+x]=s}
 const H=(x,y)=>h[((y+n)%n)*n+(x+n)%n];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const k=(y*n+x)*4;d[k]=clamp(128+(H(x-1,y)-H(x+1,y))*620,0,255);d[k+1]=clamp(128+(H(x,y-1)-H(x,y+1))*620,0,255);d[k+2]=clamp((H(x,y)-.1)*255,0,255);d[k+3]=hash(x*3+1,y*5+2)*255}
 const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t})();

// ---------- renderer
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas:$('c'),antialias:false,powerPreference:'high-performance'})}
catch(e){e.noGraphics=true;throw e}
let ratio=min(devicePixelRatio||1,1.75);
renderer.setPixelRatio(ratio);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0xbcd0ea,.00118);
const cam=new THREE.PerspectiveCamera(60,1,.15,2200);
const hemi=new THREE.HemisphereLight(0x9cc0ff,0x8fa6d0,1.1);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff0d8,3.6);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
{const c=sun.shadow.camera;c.left=-25;c.right=25;c.top=24;c.bottom=-24;c.near=20;c.far=260;sun.shadow.bias=-.0005;sun.shadow.normalBias=.07;sun.shadow.radius=2.6}
scene.add(sun,sun.target);

// ---------- four mountain zones ----------
const C=(...h)=>h.map(v=>new THREE.Color(v));
const mk=(zen,hor,sc,si,hs,hg,hi,fog,cl)=>({zen:new THREE.Color(zen),hor:new THREE.Color(hor),sc:new THREE.Color(sc),si,hs:new THREE.Color(hs),hg:new THREE.Color(hg),hi,fog:new THREE.Color(fog),cl});
const ZONES=[ // sky top, horizon, sun colour and strength, sky fill, light bounced off the snow, fill strength, haze, cloud
 mk(0x1d58b6,0xa6cbf2,0xffe6c6,7.0,0x8cadec,0xd6cabb,1.75,0x9dbfe8,.42), // golden-hour alpine
 mk(0x2f5eac,0xf5cf9f,0xffd6a6,7.3,0x90a8e2,0xdcc0a2,1.7,0xaebbdc,.55), // golden forest
 mk(0x1254a2,0xb8dff2,0xffeed6,6.6,0x84b8f0,0xbfd2dc,1.8,0x98c4e6,.32), // glacier
 mk(0x36509c,0xf4b8a6,0xffc6a4,6.9,0x94a2de,0xd8b2b0,1.7,0xaeaed8,.62)]; // alpenglow
const ZN=['High Alpine','Golden Forest','The Glacier','Alpenglow'],ZLEN=8,CL=60;
const zoneOf=i=>floor(max(0,i)/ZLEN)%4;
const Z={...mk(0,0,0,1,0,0,1,0,0)};
// soft cloud shade sliding across everything the sun lights
const CLD={cT:{value:new THREE.Vector2()},cN:{value:detail},cA:{value:1}};
THREE.ShaderChunk.lights_fragment_begin=THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );',`getDirectionalLightInfo( directionalLight, directLight );
#ifdef CLOUDS
{vec3 cw=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;vec2 cp=cw.xz-cw.y*vec2(${G(SUN.x/SUN.y)},${G(SUN.z/SUN.y)});float cs=texture2D(cN,cp*.00125+cT).z*.72+texture2D(cN,cp*.0046+cT*2.3).z*.28;directLight.color*=mix(1.,.24,smoothstep(.50,.66,cs)*cA);}
#endif`);
const clouded=m=>{if(m.userData.cl||!m.isMeshStandardMaterial)return;m.userData.cl=1;const k=m.customProgramCacheKey(),f=m.onBeforeCompile;(m.defines??={}).CLOUDS='';m.onBeforeCompile=(s,q)=>{f.call(m,s,q);Object.assign(s.uniforms,CLD);s.fragmentShader='uniform sampler2D cN;uniform vec2 cT;uniform float cA;\n'+s.fragmentShader};m.customProgramCacheKey=()=>k+'|cl'};
const skyU={tN:{value:detail},t:{value:0},zen:{value:Z.zen},hor:{value:Z.hor},sc:{value:Z.sc},cl:{value:.5},env:{value:0}};
const sky=new THREE.Mesh(new THREE.SphereGeometry(1900,40,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:skyU,
vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:`varying vec3 d;uniform float t,cl,env;uniform vec3 zen,hor,sc;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=0.,w=.5;for(int i=0;i<5;i++){a+=w*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p;w*=.5;}return a;}
uniform sampler2D tN;float dn(vec2 u){return texture2D(tN,u).z*.62+texture2D(tN,u*2.7+.31).z*.27+texture2D(tN,u*8.1+.7).z*.11;}
void main(){vec3 n=normalize(d),s=vec3(${G(SUN.x)},${G(SUN.y)},${G(SUN.z)});float a=max(dot(n,s),0.),y=max(n.y,0.);
vec3 c=mix(hor,zen,1.-exp(-y*3.6));c+=sc*(pow(a,6.)*.16+pow(a,48.)*.35);
if(n.y>.004){ // march through a slab of cloud: solid bases, bright tops, silver edges toward the sun
vec2 b0=n.xz/(n.y+.10);vec2 wd=vec2(t*.0021,t*.0007);float fade=smoothstep(.01,.20,n.y),T=1.,L=0.;float th=mix(.60,.47,cl);
for(int i=0;i<7;i++){float h=(float(i)+.5)/7.;vec2 u=b0*(1.+h*.30)*.062+wd;float prof=smoothstep(0.,.18,h)*(1.-h*.85);
float d=dn(u)-th-(1.-prof)*.16;if(d>0.){d=min(1.,d*9.);float sh=max(0.,dn(u+s.xz*.022+vec2(0.,.004))-th)*7.+max(0.,dn(u+s.xz*.055)-th)*4.;
float li=exp(-sh*1.5)*(.55+.45*h)+.16*h;float al=d*.42;L+=T*al*li;T*=1.-al;if(T<.03)break;}}
float hz=texture2D(tN,vec2(b0.x*.055+b0.y*.02,b0.y*.16)+wd*1.7).z*texture2D(tN,vec2(b0.x*.11,b0.y*.30)+wd*2.6).z;c=mix(c,sc*.55+hor*.6,smoothstep(.26,.52,hz)*.34*fade);
float o=(1.-T);if(o>.001){vec3 cc=mix(mix(zen,hor,.72)*.80,sc*(1.75+pow(a,5.)*1.6)+.10,clamp(L/o*1.25,0.,1.));cc=mix(cc,hor*1.02,smoothstep(.34,.04,n.y)*.65);c=mix(c,cc,o*fade*.96);T=1.-o*fade*.9;}
a=mix(a,a*.965,1.-T);}
c+=sc*(pow(a,2600.)*26.+pow(a,500.)*1.4)*(1.-env);gl_FragColor=vec4(c,env>.5?1.:.86);}`}));sky.frustumCulled=false;sky.renderOrder=90;scene.add(sky);
const ENV=[];{const p=new THREE.PMREMGenerator(renderer),s2=new THREE.Scene(),o=new THREE.Mesh(sky.geometry,sky.material);s2.add(o);skyU.env.value=1;
 for(const z of ZONES){skyU.zen.value=z.zen;skyU.hor.value=z.hor;skyU.sc.value=z.sc;skyU.cl.value=z.cl;ENV.push(p.fromScene(s2,0,1,3000).texture)}
 skyU.env.value=0;skyU.zen.value=Z.zen;skyU.hor.value=Z.hor;skyU.sc.value=Z.sc}
function zoneLight(dist){const f=max(0,dist)/(ZLEN*CL),i=floor(f),a=ZONES[i%4],b=ZONES[(i+1)%4],k=ss(.82,1,f-i);
 for(const n of['zen','hor','sc','hs','hg','fog'])Z[n].lerpColors(a[n],b[n],k);for(const n of['si','hi','cl'])Z[n]=lerp(a[n],b[n],k);
 skyU.cl.value=Z.cl;sun.color.copy(Z.sc);sun.intensity=Z.si;hemi.color.copy(Z.hs);hemi.groundColor.copy(Z.hg);hemi.intensity=Z.hi;scene.fog.color.copy(Z.fog);scene.environment=ENV[(k>.5?i+1:i)%4];scene.environmentIntensity=.35}

// ---------- ground ----------
const SLOPE=.3,HALF=15;
const cx=z=>26*sin(z*.0082)+11*sin(z*.0193+1)-9.26;
const dcx=z=>26*.0082*cos(z*.0082)+11*.0193*cos(z*.0193+1);
// mogul fields, and packed ice where the run bends hard or bumps up
const mog=z=>z>-150?0:ss(.60,.72,vn(z*.0115+70,3.3)),packAt=(u,z)=>z>-90?0:max(ss(.17,.30,abs(dcx(z))),mog(z))*ss(.40,.58,vn(u*.075+9,z*.034))*ss(15,10,abs(u)),bareAt=(u,z)=>ss(.60,.72,vn(u*.10+31,z*.055+7))*ss(11.5,16,abs(u))*ss(44,26,abs(u));
const wall=(z,s)=>ss(.25,.62,vn(z*.0042+(s>0?40:0),s*9.7))*1.45-.42; // each side can rise into a wall or drop to an open view
function ground(x,z){const u=x-cx(z),a=abs(u),t=max(0,a-HALF);
 let y=z*SLOPE+sin(z*.047)*.55+sin(z*.021+2)*1.5+(vn(x*.1+9,z*.055)-.5)*1.5+(vn(x*.33,z*.2)-.5)*.24*min(1,a/7);
 {const m=mog(z);if(m>0&&a<15)y+=sin(u*1.02+z*.42)*sin(u*1.02-z*.42)*.30*m*ss(15,11,a)}
 if(a>11.5&&a<44){const b=bareAt(u,z);if(b>0)y+=b*(.25+ridged(x*.23,z*.23,3)*.75)}
 if(t>0){const w=wall(z,Math.sign(u)),e=ss(0,16,t);y+=(w>0?w*.32*Math.pow(t,1.3):w*.5*t*ss(6,40,t))+t*.05;
  y+=(vn(x*.06,z*.045)-.5)*5*e+(ridged(x*.013+5,z*.013,4)-.35)*ss(14,70,t)*52*max(.25,w)+(ridged(x*.045+2,z*.036,3)-.4)*ss(9,40,t)*8*max(.3,w)}
 return y}

// board tracks pressed into the snow: a map that scrolls with the rider
const TW=48,trackRT=new THREE.WebGLRenderTarget(2048,2048,{depthBuffer:false,format:THREE.RGFormat});trackRT.texture.wrapS=trackRT.texture.wrapT=THREE.RepeatWrapping;
const tS=new THREE.Scene(),tC=new THREE.OrthographicCamera(0,1,1,0,-1,1);
const strip=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:0,depthTest:false}));
const stampG=new THREE.BufferGeometry();stampG.setAttribute('position',new THREE.BufferAttribute(new Float32Array(12),3));stampG.setAttribute('uv',new THREE.BufferAttribute(new Float32Array([0,0,1,0,0,1,1,1]),2));stampG.setIndex([0,1,2,2,1,3]);
const stampU={k:{value:1},side:{value:0},tN:{value:detail}};
const stamp=new THREE.Mesh(stampG,new THREE.ShaderMaterial({uniforms:stampU,depthTest:false,depthWrite:false,side:THREE.DoubleSide,transparent:true,blending:THREE.CustomBlending,blendEquation:THREE.MaxEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,
vertexShader:'varying vec2 u,q;void main(){u=uv;q=position.xy;gl_Position=projectionMatrix*vec4(position,1.);}',
fragmentShader:`varying vec2 u,q;uniform float k,side;uniform sampler2D tN;void main(){float x=u.x*2.-1.,a=abs(x),n=texture2D(tN,q*9.).z,m=texture2D(tN,q*31.).z;
float g=smoothstep(.56+.05*n,.17,a)*(.88+.2*m);float b=smoothstep(.34,.56,a)*smoothstep(1.,.58+.2*n,a)*clamp(.55+.6*sign(x)*side,.12,1.2)*(.35+n*.75+m*.45);
gl_FragColor=vec4(clamp(g*k,0.,1.),clamp(b*k,0.,1.),0.,1.);}`}));
stamp.frustumCulled=strip.frustumCulled=false;tS.add(strip,stamp);
let clearZ=0;const wrap=v=>((v%TW)+TW)%TW/TW;
function tdraw(o){strip.visible=o===strip;stamp.visible=o===stamp;const a=renderer.autoClear;renderer.autoClear=false;renderer.setRenderTarget(trackRT);renderer.render(tS,tC);renderer.setRenderTarget(null);renderer.autoClear=a}
function trackClear(z){ // wipe the strip that is about to come round again
 if(z-22<clearZ){const a=z-24,h=min(TW,clearZ-a);for(const y of[wrap(a),wrap(a)-1]){strip.scale.set(1,h/TW,1);strip.position.set(.5,y+h/TW/2,0);tdraw(strip)}clearZ=a}}
const WR=[[0,0],[1,0],[-1,0],[0,1],[0,-1]];
function trackStamp(a,b,w,k,side){const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1,nx=-dz/l*w,nz=dx/l*w,p=stampG.attributes.position,ox=floor(a.x/TW)*TW,oz=floor(a.z/TW)*TW;stampU.k.value=k;stampU.side.value=side;
 for(const[sx,sz]of WR){const f=(i,x,z)=>p.setXYZ(i,(x-ox)/TW+sx,(z-oz)/TW+sz,0);f(0,a.x-nx,a.z-nz);f(1,a.x+nx,a.z+nz);f(2,b.x-nx,b.z-nz);f(3,b.x+nx,b.z+nz);
  let hit=0;for(let i=0;i<4;i++){const X=p.getX(i),Y=p.getY(i);if(X>-.03&&X<1.03&&Y>-.03&&Y<1.03)hit=1}if(!hit)continue;p.needsUpdate=true;tdraw(stamp)}}

const snowU={tN:{value:detail},tT:{value:trackRT.texture},rid:{value:V()}};
const SUNG=`vec3(${G(SUN.x)},${G(SUN.y)},${G(SUN.z)})`;
function snowPatch(m,kind){ // 0 piste, 1 rocks, 2 far peaks, 3 glacier ice, 4 snow drifts
 const land=kind===0;grow(m);if(kind===2)delete m.defines.GROW;
 m.customProgramCacheKey=()=>'snow'+kind;
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,snowU);
  s.vertexShader='varying vec3 vW,vWN;'+(land?'attribute vec4 ice;varying vec4 vZ;':'varying float vH;')+'\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
 {vec4 q=vec4(transformed,1.);vec3 nn=objectNormal;
 #ifdef USE_INSTANCING
 q=instanceMatrix*q;nn=mat3(instanceMatrix)*nn;
 #endif
 vW=(modelMatrix*q).xyz;vWN=normalize(mat3(modelMatrix)*nn);}`+(land?'vZ=ice;':'vH=position.y;'));
  s.fragmentShader='varying vec3 vW,vWN;uniform sampler2D tN,tT;uniform vec3 rid;'+(land?'varying vec4 vZ;':'varying float vH;')+`
 float hs(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
 // each grain is a tiny mirror with its own tilt: it flashes only when the camera reaches the right angle
 float grains(vec2 p,vec3 v,float k){vec2 q=p*k,c=floor(q),f=fract(q)-.5;vec3 h3=fract(vec3(c.xyx)*vec3(.1031,.1030,.0973));h3+=dot(h3,h3.yzx+33.33);h3=fract((h3.xxy+h3.yzz)*h3.zyx);float a=h3.x,b=h3.y,d=h3.z;if(d<.8)return 0.;vec2 o=(vec2(b,d)-.5)*.6;
  float flash=pow(max(0.,sin(a*63.+dot(v,vec3(b*70.-35.,a*40.-20.,d*70.-35.)))),22.);return smoothstep(.30,.05,length(f-o))*flash*step(.80,d);}
 float glitter(vec2 p,vec3 v,float D){float l=log2(max(D,1.2)),i=floor(l),t=l-i;return mix(grains(p,v,150./exp2(i)),grains(p,v,75./exp2(i)),t);}
 float tk(vec2 o){vec4 t=texture2D(tT,o/${TW}.);return t.g*.105-t.r*.145;}
`+s.fragmentShader.replace('#include <clipping_planes_fragment>',land||kind===2?'':'{float q=smoothstep(5.6,7.2,length(vViewPosition));if(q<=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;}').replace('#include <normal_fragment_maps>',`
 vec3 wn=normalize(vWN);float glint=0.;
 {vec2 p=vW.xz;vec2 gx=dFdx(p),gy=dFdy(p);
#define TG(uv,s) textureGrad(tN,(uv)*(s),gx*(s),gy*(s))
 float D=length(vW-cameraPosition);vec3 vd=(vW-cameraPosition)/D;
 ${kind===2?`vec4 b=texture2D(tN,p*.006),c=texture2D(tN,p*.0021+.4);
 vec4 s1=texture2D(tN,vec2(p.x+p.y,vW.y*1.7)*.0042),s2=texture2D(tN,vec2(p.x-p.y,vW.y*1.5)*.013);
 float st=1.-wn.y*wn.y;wn=normalize(wn+vec3((s1.x-.5)*1.5+(s2.x-.5),(s1.y-.5)*1.3+(s2.y-.5)*1.1,(s1.x-.5)*1.1-(s2.x-.5))*smoothstep(.12,.5,st)*1.25);
 vec2 g=(b.xy-.5)*1.0+(c.xy-.5)*.7;float rk=smoothstep(.70,.50,wn.y+(b.z-.5)*.5);vec4 sd=s2;`:
 kind===1?`vec4 b=texture2D(tN,p*.45+vW.y*.21),c=texture2D(tN,vec2(p.x-p.y,vW.y)*.3),sd=texture2D(tN,vec2(p.x+p.y,vW.y*1.4)*.9);
 vec2 g=(b.xy-.5)*.7;float topn=wn.y;vec4 cr1=texture2D(tN,vec2(p.x*.8+p.y*.5,vW.y*.55)*1.7);float crk=smoothstep(.05,.0,abs(cr1.z-.47));wn=normalize(wn+vec3(c.x-.5,c.y-.5,b.x-.5)*2.0+vec3(sd.x-.5,sd.y-.5,.5-sd.x)*1.5+vec3(cr1.x-.5,cr1.y-.5,cr1.y-.5)*1.0);float rk=smoothstep(.60,.47,topn+(b.z-.5)*.7);`:
 kind===3?`vec4 b=texture2D(tN,vec2(p.x+p.y,vW.y*.35)*.34),c=texture2D(tN,vec2(p.x-p.y,vW.y)*.12),sd=c;vec2 g=vec2(0.);float topn=wn.y;
 wn=normalize(wn+vec3(b.x-.5,(b.y-.5)*.4,.5-b.x)*1.5+vec3(c.x-.5,c.y-.5,c.x-.5)*.8);float rk=1.;`:
 kind===4?`vec4 b=texture2D(tN,p*.4),sd=b;vec2 g=(b.xy-.5)*.5;float rk=0.;`:
 `vec4 a=vec4(.5),rq=vec4(.5);if(D<62.){a=mix(TG(p,.83),vec4(.5),smoothstep(46.,62.,D));rq=mix(textureGrad(tN,vec2(p.x*.9+p.y*.3,p.y*.2),vec2(gx.x*.9+gx.y*.3,gx.y*.2),vec2(gy.x*.9+gy.y*.3,gy.y*.2)),vec4(.5),smoothstep(46.,62.,D));}
 vec4 b=texture2D(tN,p*.13+.3),c=texture2D(tN,p*.019),rp=texture2D(tN,vec2(p.x*.23+p.y*.07,p.y*.045)),sd=texture2D(tN,vec2(p.x*.4+p.y,vW.y*1.5)*.055),s1=texture2D(tN,vec2(p.y+p.x*.4,vW.y*1.7)*.014);
 float nr=exp(-D*.045),md=exp(-D*.012);vec2 g=(a.xy-.5)*.30*nr+(rq.xy-.5)*.34*nr+(b.xy-.5)*.42+(rp.xy-.5)*.62*md+(c.xy-.5)*.30;
 // layered cliff rock with snow caught on the ledges
 float st=smoothstep(.10,.42,1.-wn.y*wn.y);wn=normalize(wn+vec3((s1.x-.5)*1.2,(s1.y-.5)*1.5+(sd.y-.5)*1.2,(s1.x-.5)*1.4+(sd.x-.5)*1.3)*st*1.25);
 float rk=smoothstep(.70,.50,wn.y+(b.z-.5)*.45+(1.-st)*.3);`}
 ${land?`float vI=vZ.x;{ // bare rock breaking through: craggy, with snow left on whatever faces up
 float br=smoothstep(.38,.62,vZ.z*.75+(b.z-.5)*.9+(a.z-.5)*.35);if(br>.01){vec4 k1=texture2D(tN,p*.21+vW.y*.13),k2=texture2D(tN,vec2(p.y,p.x)*.57);wn=normalize(wn+vec3((k1.x-.5)*2.1+(k2.x-.5)*1.3,0.,(k1.y-.5)*2.1+(k2.y-.5)*1.3)*br);rk=max(rk,br*smoothstep(.93,.80,wn.y+(k2.z-.5)*.22));}}`:''}
 vec3 snow=vec3(.90,.925,.965),rock=mix(vec3(.055,.052,.06),vec3(.235,.205,.19),clamp(sd.z*b.z*2.1,0.,1.));
 ${kind===1?`rock*=(1.-crk*.7)*(.65+.7*cr1.z);rock=mix(rock,vec3(.20,.17,.11),smoothstep(.6,.75,b.z)*.35);`:''}
 float cav=clamp(.72+b.z*.36,0.,1.05); // hollows sit a little darker
 vec3 col=mix(snow*mix(1.,cav,.55),rock,rk);float ro=mix(.62,.88,rk);
 ${land?`float tsh=0.,tr=0.;vec2 q=p;vec4 t0=vec4(0.);
 if(abs(p.x-rid.x)<20.&&p.y<rid.z+16.&&p.y>rid.z-3.){float fd=smoothstep(16.,11.,p.y-rid.z);
  // walk down into the track so the groove has real depth, then look back at the sun for its shadow
  float dn=max(.20,-dot(vd,wn));vec2 dir=vd.xz/dn;float h=.115;q=p-dir*h;float th=tk(q),ph=h,pt=th;
  for(int i=0;i<14;i++){if(h<=th)break;ph=h;pt=th;h-=.019;q+=dir*.019;th=tk(q);}
  float bk=clamp((th-h)/max(.0005,(th-h)+(ph-pt)),0.,1.);q-=dir*.019*bk;th=tk(q);
  float rise=max(.12,dot(${SUNG},normalize(vWN)));for(int i=1;i<7;i++){float k=float(i)*.055;tsh=max(tsh,(tk(q+${SUNG}.xz*k)-th-rise*k)*11.);}tsh=clamp(tsh,0.,1.)*fd;
  t0=texture2D(tT,q/${TW}.);float e=.045;vec2 dg=vec2(tk(q-vec2(e,0.))-tk(q+vec2(e,0.)),tk(q-vec2(0.,e))-tk(q+vec2(0.,e)))/(2.*e);tr=t0.r*fd;
  g+=dg*1.15*fd+(texture2D(tN,q*3.1).xy-.5)*(t0.g*1.3+t0.r*.35)*fd;
  col*=mix(vec3(1.),vec3(.76,.84,.95),tr*.8);col*=mix(vec3(1.),vec3(.50,.60,.82),tsh);col*=1.+t0.g*.08*fd;}`:''}
 wn=normalize(wn+vec3(g.x,0.,g.y)*(1.-rk*.6));
 ${kind===3?`float cap=smoothstep(.55,.8,topn+(b.z-.5)*.5);float up=clamp(vH/3.4+.5,0.,1.);float fr=pow(1.-max(0.,-dot(vd,wn)),3.);
 col=mix(mix(vec3(.02,.085,.15),vec3(.14,.36,.45),up*.7+b.z*.5),vec3(.42,.70,.80),fr*.7+smoothstep(.62,.8,c.z)*.4);col=mix(col,snow,cap);ro=mix(.14,.65,cap);
 totalEmissiveRadiance+=vec3(.03,.15,.20)*(1.-cap)*(.15+up*up*.7)*(.5+b.z);`:''}
 ${land?`float ic=vI*smoothstep(.46,.66,b.z*.6+c.z*.35+vI*.16);if(ic>.004){vec4 cr=TG(p,.045);float ck=smoothstep(.030,.0,abs(cr.z-.42))+smoothstep(.016,.0,abs(textureGrad(tN,p*.09+.2,gx*.09,gy*.09).z-.45))*.6;
 float deep=TG(p-vd.xz/max(.25,-vd.y)*.5,.06).z;wn=normalize(mix(wn,vWN+vec3(a.x-.5,0.,a.y-.5)*.07+vec3(rp.x-.5,0.,rp.y-.5)*.05,ic));
 col=mix(col,mix(mix(vec3(.03,.10,.16),vec3(.17,.35,.43),deep*1.3),vec3(.78,.90,.94),clamp(ck*.55+smoothstep(.55,.8,b.z)*.5,0.,1.)),ic);ro=mix(ro,.07+.25*b.z,ic);}
 { // freshly groomed corduroy marks the clean way down
  float gw=smoothstep(2.35,2.0,abs(vZ.w))*(1.-rk)*(1.-ic*.6),rx=vZ.w*4.6*6.2832,fq=clamp(1.-fwidth(rx)*.28,0.,1.);wn=normalize(wn+vec3(cos(rx)*.34*fq*gw,0.,0.));col=mix(col,vec3(.80,.875,.975)*(1.-.10*fq*(.5+.5*sin(rx))),gw*.62*(1.-tr));float eg=smoothstep(.22,.0,abs(abs(vZ.w)-2.2));col*=1.-eg*.16*(1.-rk);}
 float pk=(1.-.55*smoothstep(2.6,2.,abs(vZ.w)))*smoothstep(.34,.60,vZ.y*.82+(b.z-.5)*.75+(rp.z-.5)*.35)*(1.-ic)*(1.-rk);if(pk>.004){ // scraped, wind-polished ice between drifts of powder
  vec4 k3=texture2D(tN,p*.31+.2);float sc2=smoothstep(.66,.74,texture2D(tN,vec2(p.x*3.1+p.y*.5,p.y*.55)).z);float fz=smoothstep(.50,.72,k3.z);
  wn=normalize(mix(wn,normalize(vWN+vec3((k3.x-.5)*.16+(c.x-.5)*.2,0.,(k3.y-.5)*.16)),pk*.94));
  float fr2=pow(1.-max(0.,-dot(vd,wn)),4.);col=mix(col,mix(mix(vec3(.36,.51,.63),vec3(.58,.71,.80),b.z*1.1),vec3(.80,.88,.95),clamp(fz*.75+sc2*.22+fr2*.35,0.,1.))*mix(1.,.85,tr),pk);ro=mix(ro,.07+.40*fz+.12*sc2,pk);}
 if(D<70.)glint=(1.-pk*.8)*glitter(p,vd,D)*exp(-D*.03)*smoothstep(70.,45.,D)*(1.-rk)*(1.-ic)*(1.-tsh);`:kind===4||kind===1?`glint=glitter(vW.xz+vW.y,vd,D)*exp(-D*.05)*(1.-rk);`:''}
 diffuseColor.rgb=col;roughnessFactor=ro;normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`)
 .replace('#include <opaque_fragment>',`outgoingLight+=directLight.color*glint*max(0.,dot(normal,directLight.direction)+.25)*7.;
 #include <opaque_fragment>`)}
 return m}
const landM=snowPatch(new THREE.MeshStandardMaterial({color:0xffffff,envMapIntensity:1}),0);
const rockM=snowPatch(new THREE.MeshStandardMaterial({color:0xffffff}),1),peakM=snowPatch(new THREE.MeshStandardMaterial({color:0xffffff}),2),driftM=snowPatch(new THREE.MeshStandardMaterial({color:0xffffff}),4);

// far peaks all the way round
const peaks=(()=>{const na=300,nr=46,p=[],ix=[];for(let j=0;j<=nr;j++)for(let i=0;i<=na;i++){const a=i/na*PI*2,r=430+j/nr*1150,x=sin(a)*r,z=-cos(a)*r,k=ss(0,.3,j/nr)*ss(1.02,.7,j/nr);
  const open=.45+.55*ss(.12,.9,abs(a>PI?a-2*PI:a)),h=Math.pow(ridged((x+4000)*.0021,(z+4000)*.0021,6),1.25)*520*k*(.55+.45*open)+vn(x*.004+3,z*.004)*60*k;p.push(x,h-190,z)}
 for(let j=0;j<nr;j++)for(let i=0;i<na;i++){const a=j*(na+1)+i,b=a+na+1;ix.push(a,a+1,b,b,a+1,b+1)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();
 if(g.attributes.normal.getY(5000)<0){for(let i=0;i<ix.length;i+=3)[ix[i],ix[i+1]]=[ix[i+1],ix[i]];g.setIndex(ix);g.computeVertexNormals()}
 const m=new THREE.Mesh(g,peakM);m.frustumCulled=false;m.renderOrder=80;scene.add(m);return m})();

// ---------- trees: needle branches on cards, loaded with snow ----------
function branchTex(snowy){const n=256,c=document.createElement('canvas');c.width=n;c.height=n+40;const x=c.getContext('2d'),r=rng(snowy?5:9);
 x.fillStyle='#fff';x.fillRect(0,0,n,30);x.translate(0,40);x.lineCap='round';
 const twig=(x0,y0,a,l,w)=>{const X=x0+cos(a)*l,Y=y0+sin(a)*l;x.strokeStyle='#3a2a1c';x.lineWidth=w;x.beginPath();x.moveTo(x0,y0);x.lineTo(X,Y);x.stroke();
  for(let k=0;k<l*1.5;k++){const t=k/(l*1.5),px=x0+(X-x0)*t,py=y0+(Y-y0)*t,s=k%2?1:-1,b=a+s*(.7+r()*.5),q=(9+r()*8)*(1-t*.45),g=36+r()*44;x.strokeStyle=`rgb(${g*.42|0},${g|0},${g*.62|0})`;x.lineWidth=1.7;x.beginPath();x.moveTo(px,py);x.lineTo(px+cos(b)*q,py+sin(b)*q);x.stroke()}};
 const tw=[];for(let k=0;k<13;k++){const t=k/13,y=250-t*225,l=(1-t)*94+14;tw.push([128,y,-PI/2+1.02+r()*.12,l],[128,y,-PI/2-1.02-r()*.12,l])}
 twig(128,254,-PI/2,236,5);for(const[a,b,d,l]of tw)twig(a,b,d,l,2.4);
 if(snowy)for(const[a,b,d,l]of tw)for(let k=0;k<l*.17;k++){const t=.15+.85*r(),px=a+cos(d)*l*t+(r()-.5)*7,py=b+sin(d)*l*t+(r()-.5)*7,s=3+r()*7*(1-t*.4),v=214+r()*40|0;x.fillStyle=`rgba(${v-10},${v-2},${v+4>255?255:v+4},.93)`;x.beginPath();x.ellipse(px,py,s*1.25,s*.8,d,0,7);x.fill()}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
// evergreens: drooping needle branches in layers, each one carrying a real lump of snow
function treeGeo(seed,slim,lod,bare=0){const r=rng(seed),p=[],u=[],n=[],col=[],ix=[];let q=0;const H=7.4,VT=256/296,low=lod===2;
 const vert=(v,U,Vv,N,c)=>{p.push(v.x,v.y,v.z);u.push(U,Vv);n.push(N.x,N.y,N.z);col.push(c,c,c*1.03);return q++};
 const card=(A,B,v0,v1,s0,s1,N,c0,c1)=>{const a=vert(A.clone().sub(s0),0,v0*VT,N,c0),b=vert(A.clone().add(s0),1,v0*VT,N,c0),c=vert(B.clone().sub(s1),0,v1*VT,N,c1),d=vert(B.clone().add(s1),1,v1*VT,N,c1);ix.push(a,b,c,c,b,d)};
 const L=low?8:lod===1?(slim?13:11):slim?16:13,W=low?.74:.48,sc=bare?2.1:1.2;
 for(let k=0;k<L;k++){const t=k/(L-1),y=.7+Math.pow(t,.92)*(H-1.3),R=(slim?1.3:2.05)*Math.pow(1-t,.74)+.22,m=low?(t>.6?3:4):t>.8?4:t>.4?5:7;
  for(let i=0;i<m;i++){const a=(i+r()*.55)/m*PI*2+k*1.9,l=R*(.8+r()*.4),dr=(.42+.40*(1-t)+r()*.16)*l,o=V(cos(a),0,sin(a)),sd=V(-o.z,0,o.x),b=V(0,y,0),at=(f,h=0)=>b.clone().addScaledVector(o,l*f).add(V(0,-dr*Math.pow(f,1.7)+h,0));
   const N=V(o.x*.62,.66,o.z*.62).normalize(),sw=sd.clone().multiplyScalar(l*W),sh=.6+r()*.25;
   if(low)card(at(0),at(1),0,1,sw,sw,N,sh*.55,sh);else{card(at(0),at(.55),0,.55,sw,sw,N,sh*.42,sh*.8);card(at(.55),at(1),.55,1,sw,sw,N,sh*.8,sh)}
   // the snow load: a lumpy pillow that follows the bend of the branch
   const parts=low?1:lod===1?1:t>.75?1:2;for(let pc=0;pc<parts;pc++)if(r()<(bare?.42:low?.6:.74)){const nu=lod===0?3:2,nv=lod===0?4:2,f0=parts===2?(pc?.52:.10):.18+r()*.1,f1=parts===2?(pc?1.02:.56):1,ww=l*(.125+r()*.065)*(pc?1.15:.9)*(low?1.35:1),hh=.10+l*(.12+r()*.08),base=q,jt=r()*50,sx=(r()-.5)*l*.12;
    for(let a2=0;a2<=nu;a2++){const g=a2/nu,f=lerp(f0,f1,g),e=.30+.70*sin(g*PI)+.12*vn(jt+g*5,k),lump=.6+.8*vn(g*4+jt,k);
     for(let c=0;c<=nv;c++){const x=c/nv*2-1,up=sqrt(max(0,1-x*x*.97)),v=at(f,-.07+hh*up*e*lump-(1-up)*.09).addScaledVector(sd,sx+x*ww*e*(.7+.6*vn(jt+c*1.7,g*4)));vert(v,.5,1-12/296,V(sd.x*x*1.3+o.x*(g*2-1)*.9,.25+up,sd.z*x*1.3+o.z*(g*2-1)*.9).normalize(),(.52+.40*up+.08*vn(jt+c*3,g*7))/sc)}}
    for(let a2=0;a2<nu;a2++)for(let c=0;c<nv;c++){const z=base+a2*(nv+1)+c;ix.push(z,z+nv+1,z+1,z+1,z+nv+1,z+nv+2)}}}}
 // crown
 for(let i=0;i<3;i++){const a=i*PI/3,d=V(cos(a),0,sin(a)).multiplyScalar(.24);card(V(0,H-1.15,0),V(0,H+.05,0),0,1,d,d,V(0,1,0),.6/1,.8)}
 if(!bare){const b0=q,ns=low?5:7;for(let j=0;j<=3;j++)for(let i=0;i<=ns;i++){const a=i/ns*2*PI,t=j/3,R=.17*(1-t)*(1+.3*sin(a*2+seed))+.004;vert(V(cos(a)*R,H-.62+t*.62,sin(a)*R),.5,1-12/296,V(cos(a),.5,sin(a)).normalize(),.95/sc)}for(let j=0;j<3;j++)for(let i=0;i<ns;i++){const z=b0+j*(ns+1)+i;ix.push(z,z+ns+1,z+1,z+1,z+ns+1,z+ns+2)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(ix);return g}
// the whole tree leans with the wind, branch tips flutter, and a close pass at speed makes it shudder
const SWAY=(tips)=>`#include <begin_vertex>
#ifdef USE_INSTANCING
{vec3 o=instanceMatrix[3].xyz;float ph=o.x*.31+o.z*.23,y=position.y;float k=shk.w*smoothstep(3.5,1.,length(o.xz-shk.xy));
transformed.x+=(sin(wT*1.1+ph)*.6+sin(wT*2.3+ph*1.7)*.25+.35)*.0045*y*y+sin(wT*34.+y)*k*.012*y;
transformed.z+=cos(wT*.9+ph)*.0022*y*y+cos(wT*29.)*k*.012*y;
${tips?'float d=length(position.xz);transformed.y+=(sin(wT*2.6+ph+position.x*2.1+y*1.3)*.030+sin(wT*5.1+position.z*3.)*.012)*d+sin(wT*41.+position.x*5.+y*3.)*k*.10*d;':''}}
#endif`;
const swayU=q=>{q.uniforms.wT=WU.wT;q.uniforms.shk=WU.shk;q.vertexShader='uniform float wT;uniform vec4 shk;\n'+q.vertexShader};
const FADE='{float q=smoothstep(6.4,7.9,length(vViewPosition));if(q<=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;}'; // trees between you and the camera melt away
const leafM=[1,0].map(s=>{const m=new THREE.MeshStandardMaterial({map:branchTex(s),alphaTest:.42,side:THREE.DoubleSide,vertexColors:true,roughness:.85,envMapIntensity:.7});
 // keep the soft upward normals on both faces, and let low sun glow through the needles
 m.color.setScalar(s?1.2:2.1);m.customProgramCacheKey=()=>'leaf'+s;m.onBeforeCompile=q=>{swayU(q);q.vertexShader=q.vertexShader.replace('#include <begin_vertex>',SWAY(1));q.fragmentShader=q.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;').replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*'+(s?'.10':'.34')+';').replace('#include <clipping_planes_fragment>',FADE)};return m});
const trunkG=new THREE.CylinderGeometry(.018,.17,6.3,7).translate(0,2.95,0),trunkM=new THREE.MeshStandardMaterial({color:0x4a3626,roughness:.95});
trunkM.onBeforeCompile=q=>{swayU(q);q.vertexShader=q.vertexShader.replace('#include <begin_vertex>',SWAY(0));q.fragmentShader=q.fragmentShader.replace('#include <clipping_planes_fragment>',FADE)};
const TREES=[[3,0,0],[8,1,0],[21,1,1]].map(([a,b,m])=>[treeGeo(a,b,0,m),leafM[m],treeGeo(a,b,1,m),treeGeo(a,b,2,m)]);
const rockG=[2,11].map(s=>{const g=new THREE.IcosahedronGeometry(1,5),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=.50+ridged(x*.9+s,z*.9-y*.8+s,4)*.62+ridged(x*2.3+s*3,z*2.3+y*1.9,3)*.16+(vn(x*2+s,y*2+z)-.5)*.22;p.setXYZ(i,x*k*1.15,y*k*.85,z*k)}
 // weld so the light rolls smoothly over it
 const key=new Map(),nn=[];g.computeVertexNormals();const q=g.attributes.normal;for(let i=0;i<p.count;i++){const id=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>v.toFixed(3)).join();if(!key.has(id))key.set(id,V());key.get(id).add(V(q.getX(i),q.getY(i),q.getZ(i)));nn.push(id)}
 nn.forEach((id,i)=>{const v=key.get(id).clone().normalize();q.setXYZ(i,v.x,v.y,v.z)});return g});
const iceG=(()=>{const g=new THREE.BoxGeometry(2,3.4,2,12,16,12),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),k=(1-.26*(y/3.4+.5))*(.72+ridged(a*1.1+9,y*.16+3,3)*.42)+(vn(x*3+4,y*2+z*3)-.5)*.10;p.setXYZ(i,x*k*(abs(z)>.98&&abs(x)>.9?.84:1),y+(vn(x*1.3+2,z*1.3+7)-.5)*2.0*ss(.2,1.7,y),z*k*(abs(z)>.98&&abs(x)>.9?.84:1))}const h=g.toNonIndexed();h.computeVertexNormals();return h})();
const iceM=snowPatch(new THREE.MeshStandardMaterial({color:0xffffff,envMapIntensity:3}),3);
const driftG=(()=>{const g=new THREE.SphereGeometry(1,18,9,0,PI*2,0,PI*.5),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+(vn(x*2+5,z*2+5)-.5)*.35;p.setXYZ(i,x*k,Math.pow(y,1.6)*.42-.05,z*k)}g.computeVertexNormals();return g})();
const ringG=new THREE.TorusGeometry(.52,.085,12,36),ringM=new THREE.MeshStandardMaterial({color:0xffc23a,metalness:1,roughness:.18,emissive:0xff8a00,emissiveIntensity:.35,envMapIntensity:3});
// kicker: a shaped snow ramp with dyed lines, like a real terrain park
const RL=6.5,RW=2.4,RH=1.7,rampH=t=>RH*Math.pow(clamp(t,0,1),1.9);
const kickG=(()=>{const g=new THREE.PlaneGeometry(1,1,16,22),p=g.attributes.position;for(let i=0;i<p.count;i++){const a=p.getX(i)*2,t=p.getY(i)+.5,q=min(1,t/.93),e=max(0,abs(a)-.74)/.26,h=t>.94?0:rampH(q);p.setXYZ(i,a*(RW+e*1.1),h*(1-e*e)-(e>.9||t>.94?.7:0)+.03,-min(t,.94)*RL-(t>.94?.5:0))}g.computeVertexNormals();return g})();
const kickM=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle='#e9f1fb';x.fillRect(0,0,256,256);for(let i=0;i<2600;i++){const v=215+hash(i,1)*40|0;x.fillStyle=`rgba(${v-12},${v-4},${v},.5)`;x.fillRect(hash(i,2)*256,hash(i,3)*256,3,2)}
 x.fillStyle='#1c6fd6';for(const X of[52,196])x.fillRect(X,14,8,232);x.fillStyle='#ff5a2a';x.fillRect(38,18,180,9);x.fillStyle='#1c6fd6';for(let k=1;k<4;k++)x.fillRect(60,40+k*48,136,4);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return new THREE.MeshStandardMaterial({map:t,roughness:.7,side:THREE.DoubleSide})})();
const poleG=new THREE.CylinderGeometry(.035,.035,2.6,6).translate(0,1.1,0),poleM=new THREE.MeshStandardMaterial({color:0x222a36,roughness:.5}),flagG=new THREE.PlaneGeometry(.5,1.25,6,1).translate(.27,1.65,0),flagM=new THREE.MeshStandardMaterial({color:0xff4a1c,side:THREE.DoubleSide,roughness:.7,emissive:0xff3000,emissiveIntensity:.18});
// log cabins with lit windows
const box=new THREE.BoxGeometry(1,1,1),logM=(()=>{const c=document.createElement('canvas');c.width=128;c.height=128;const x=c.getContext('2d');for(let k=0;k<8;k++){const g=x.createLinearGradient(0,k*16,0,k*16+16);g.addColorStop(0,'#3a2416');g.addColorStop(.35,'#8a5c38');g.addColorStop(1,'#2a190f');x.fillStyle=g;x.fillRect(0,k*16,128,16)}for(let i=0;i<500;i++){x.fillStyle=`rgba(20,10,5,${hash(i,4)*.3})`;x.fillRect(hash(i,5)*128,hash(i,6)*128,14,1)}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshStandardMaterial({map:t,roughness:.9})})(),winM=new THREE.MeshBasicMaterial({color:new THREE.Color(4,2.2,.8)});
const roofG=(()=>{const s=new THREE.Shape();s.moveTo(-3.3,0);s.quadraticCurveTo(-3.6,.35,-3.1,.55);s.lineTo(-.4,2.5);s.quadraticCurveTo(0,2.75,.4,2.5);s.lineTo(3.1,.55);s.quadraticCurveTo(3.6,.35,3.3,0);s.lineTo(0,2);s.closePath();return new THREE.ExtrudeGeometry(s,{depth:6.4,bevelSize:.12,bevelThickness:.15,bevelSegments:3}).translate(0,0,-3.2)})(),roofM=new THREE.MeshStandardMaterial({color:0xe9f0fb,roughness:.75});
const gableG=(()=>{const s=new THREE.Shape();s.moveTo(-2.7,0);s.lineTo(0,1.95);s.lineTo(2.7,0);return new THREE.ExtrudeGeometry(s,{depth:5.2,bevelEnabled:false}).translate(0,0,-2.6)})();
function cabin(){const g=new THREE.Group(),b=(m,x,y,z,a,c,d,q=box)=>{const o=new THREE.Mesh(q,m);o.position.set(x,y,z);o.scale.set(a,c,d);o.castShadow=o.receiveShadow=true;g.add(o)};b(logM,0,.6,0,5.4,3.6,5.2);b(logM,0,2.4,0,1,1,1,gableG);b(roofM,0,2.35,0,1,1,1,roofG);b(logM,1.5,4.3,-1,.6,1.6,.6);b(roofM,1.5,5.15,-1,.75,.2,.75);
 for(const s of[-1,1]){for(const x of[-1.5,1.5])b(winM,x,1.2,s*2.62,.9,.9,.04);b(winM,s*2.72,1.2,.8,.04,.9,.9)}b(winM,0,3.2,2.62,.6,.6,.04);return g}

// soft contact shade, and long shadows for the trees too far away for the live shadow map
const cvTex=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'));return new THREE.CanvasTexture(c)};
const aoT=cvTex(128,128,x=>{const g=x.createRadialGradient(64,64,4,64,64,63);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.3,'rgba(255,255,255,.72)');g.addColorStop(.62,'rgba(255,255,255,.24)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128)});
const shT=cvTex(128,512,x=>{const q=rng(4);x.fillStyle='#fff';for(const[b,a]of[[7,.35],[3,.45],[0,.5]]){x.globalAlpha=a;for(let k=0;k<34;k++){const t=k/34,w=(1-t)*46+3;x.beginPath();x.moveTo(64-w*(.7+q()*.45)-b,500-t*470+16);x.lineTo(64,500-t*470-22);x.lineTo(64+w*(.7+q()*.45)+b,500-t*470+16);x.fill()}}});
const decal=(t,o,sh)=>{const m=new THREE.MeshBasicMaterial({map:t,color:0x24407c,transparent:true,opacity:o,depthWrite:false,polygonOffset:true,polygonOffsetFactor:sh?-14:-4,polygonOffsetUnits:sh?-60:-8});grow(m);m.customProgramCacheKey=()=>'dec'+sh;
 m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>','gl_FragColor.a*='+(sh?'smoothstep(26.,40.,length(vFp))*smoothstep(420.,300.,length(vFp))':'smoothstep(190.,90.,length(vFp))')+';\n#include <fog_fragment>')};return m};
const aoM=decal(aoT,.62,0),farM=decal(shT,.62,1),flatG=new THREE.PlaneGeometry(1,1).rotateX(-PI/2),longG=new THREE.PlaneGeometry(1,1).translate(0,.5,0).rotateX(-PI/2);
const SHD=V(-SUN.x,0,-SUN.z).normalize(),SHR=SUN.y/Math.hypot(SUN.x,SUN.z);

// ---------- chunks ----------
const COLS=(()=>{const a=[];for(let i=0;i<=20;i++)a.push(i*1.0);for(const v of[22,24,26.5,29.5,33,36.5,40.5,45,50,55.5,62,69,77,86,96,108,122,139,160,186,220])a.push(v);return[...a.slice(1).reverse().map(v=>-v),...a]})(),ROWS=40,NC=10;
const TMAX=150,RMAX=40,dum=new THREE.Object3D();
function makeChunk(){const nx=COLS.length,g=new THREE.BufferGeometry(),n=nx*(ROWS+1),ix=[];for(const[k,s]of[['position',3],['normal',3],['ice',4]])g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(n*s),s));
 for(let j=0;j<ROWS;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b=a+nx;ix.push(a,a+1,b,b,a+1,b+1)}g.setIndex(ix);
 const c={land:new THREE.Mesh(g,landM),items:new THREE.Group(),objs:[],index:-1};c.land.receiveShadow=true;
 const im=(a,b,m,sh=1)=>{const o=new THREE.InstancedMesh(a,b,m);o.castShadow=!!sh;o.receiveShadow=true;scene.add(o);return o};
 c.trees=TREES.map(([a,b])=>im(a,b,TMAX));c.trunk=im(trunkG,trunkM,TMAX);c.rocks=rockG.map(a=>im(a,rockM,RMAX));c.ice=im(iceG,iceM,RMAX);c.drift=im(driftG,driftM,150,0);c.ao=im(flatG,aoM,300,0);c.far=im(longG,farM,260,0);c.bam=im(bamG,bamM,14);c.dis=im(disG,disM,14,0);const ex=(k,g,m,n,sh=1)=>{c[k]=im(g,m,n,sh);c[k].count=0;c[k].userData.cap=n;c.ext.push(c[k])};c.ext=[];ex('rings',ringG,ringM,44);c.rings.customDepthMaterial=ringD;ex('kick',kickG,kickM,5);ex('pole',poleG,poleM,20);ex('flag',flagG,flagM,10);ex('arr',arrG,arrM,3);ex('leg',box,steelM,26);c.nb=0;for(const o of[c.ao,c.far]){o.receiveShadow=false;o.renderOrder=2}
 scene.add(c.land,c.items);return c}
grow(trunkM);for(const m of leafM)grow(m);
// everyone rides the same mountain each day, and it changes at midnight Chicago time
let seed=+new Date().toLocaleDateString('en-CA',{timeZone:'America/Chicago'}).replaceAll('-','');
const lane=z=>(vn(z*.031+3.7,seed%997)-.5)*24*(.55+.45*sin(z*.05)); // there is always one clean line down; it wanders
const railM=new THREE.MeshStandardMaterial({color:0xff5a2a,metalness:.55,roughness:.28,envMapIntensity:2}),steelM=new THREE.MeshStandardMaterial({color:0x4a5563,metalness:.8,roughness:.4}),barkM=trunkM,ballG=new THREE.SphereGeometry(1,26,18);{const p=ballG.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=.9+vn(x*2.4+7,y*2.4+z*1.7+7)*.22;p.setXYZ(i,x*k,y*k,z*k)}ballG.computeVertexNormals()}
// bamboo markers with bright discs line both sides, and big arrow boards stand on the outside of each bend
const bamG=new THREE.CylinderGeometry(.04,.05,2.9,6).translate(0,1.2,0),bamM=new THREE.MeshStandardMaterial({color:0xff5a1c,roughness:.6,emissive:0xff3a00,emissiveIntensity:.35}),disG=new THREE.CylinderGeometry(.27,.27,.05,18).rotateX(PI/2).translate(0,2.55,0),disM=new THREE.MeshStandardMaterial({color:0x1d6dff,roughness:.45,emissive:0x0a4dff,emissiveIntensity:.55});
const arrM=(()=>{const c=document.createElement('canvas');c.width=512;c.height=128;const x=c.getContext('2d');x.fillStyle='#ffd21f';x.fillRect(0,0,512,128);x.fillStyle='#14161c';for(let k=0;k<4;k++){const a=30+k*122;x.beginPath();x.moveTo(a,14);x.lineTo(a+44,14);x.lineTo(a+92,64);x.lineTo(a+44,114);x.lineTo(a,114);x.lineTo(a+48,64);x.fill()}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return new THREE.MeshStandardMaterial({map:t,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.28,roughness:.6,side:THREE.DoubleSide})})(),arrG=new THREE.PlaneGeometry(4.6,1.15).translate(0,1.75,0);
grow(bamM);grow(disM);
// rings turn on the graphics chip, so a whole hillside of them is one draw
const spinR=q=>{q.uniforms.wT=WU.wT;q.vertexShader='uniform float wT;\n'+q.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nfloat ra=wT*2.8+instanceMatrix[3].z*.35,rc=cos(ra),rs=sin(ra);objectNormal=vec3(rc*objectNormal.x+rs*objectNormal.z,objectNormal.y,rc*objectNormal.z-rs*objectNormal.x);').replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed=vec3(rc*transformed.x+rs*transformed.z,transformed.y,rc*transformed.z-rs*transformed.x);')};
ringM.onBeforeCompile=spinR;ringM.customProgramCacheKey=()=>'ring';grow(ringM);
const ringD=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});ringD.onBeforeCompile=q=>{q.uniforms.wT=WU.wT;q.vertexShader='uniform float wT;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat ra=wT*2.8+instanceMatrix[3].z*.35,rc=cos(ra),rs=sin(ra);transformed=vec3(rc*transformed.x+rs*transformed.z,transformed.y,rc*transformed.z-rs*transformed.x);')};
const ZERO=new THREE.Matrix4().makeScale(0,0,0),_m4=new THREE.Matrix4();
const addTo=(m,mat)=>{if(m.count<m.userData.cap){m.setMatrixAt(m.count++,mat);m.instanceMatrix.needsUpdate=true}return m.count-1};
const RAILH=.62,pend=[];
function fill(c,i){const k=pend.findIndex(q=>q.c===c);if(k>=0)pend.splice(k,1);land(c,i);pend.push({c,it:scenery(c)});if(i<4)while(!pend.at(-1).it.next().done);if(i<4)pend.pop()}
// one small slice of scenery per frame, so building the next stretch never causes a hitch
const work=()=>{if(pend.length&&pend[0].it.next().done)pend.shift()},settle=()=>{while(pend.length)work()};
function land(c,i){c.index=i;const z0=-i*CL,g=c.land.geometry,p=g.attributes.position,N=g.attributes.normal,I=g.attributes.ice,nx=COLS.length,dz=CL/ROWS,H=c.H??=new Float32Array(nx*(ROWS+3));
 for(let j=-1;j<=ROWS+1;j++){const z=z0-j*dz,X=cx(z);for(let a=0;a<nx;a++)H[(j+1)*nx+a]=ground(X+COLS[a],z)}
 const nv=V(),P=ZLEN*CL;let v=0;for(let j=0;j<=ROWS;j++){const z=z0-j*dz,X=cx(z),dX=(cx(z-dz)-cx(z+dz))/(2*dz);for(let a=0;a<nx;a++){const u=COLS[a],k=(j+1)*nx+a,y=H[k],l=max(0,a-1),q=min(nx-1,a+1);p.setXYZ(v,X+u,y,z);
   const gx=(H[k-a+q]-H[k-a+l])/(COLS[q]-COLS[l]),gz=(H[k+nx]-H[k-nx])/(2*dz)-gx*dX;nv.set(-gx,1,gz).normalize();N.setXYZ(v,nv.x,nv.y,nv.z);
   const m=((-z)%(P*4)+P*4)%(P*4);I.setXYZW(v,ss(P*2+30,P*2+70,m)*ss(P*3-5,P*3-60,m)*ss(17,8,abs(u))*ss(.42,.62,vn((X+u)*.045,z*.03)),packAt(u,z),abs(u)>11?bareAt(u,z):0,abs(u)<20?u-lane(z):99);v++}}
 p.needsUpdate=N.needsUpdate=I.needsUpdate=true;g.computeBoundingSphere();g.boundingSphere.radius+=80;c.objs=[];c.tl=[];c.nb=0;c.bam.count=c.dis.count=0;for(const e of c.ext)e.count=0;c.items.clear();for(const m of[...c.trees,c.trunk,...c.rocks,c.ice,c.drift,c.ao,c.far])m.count=0}
function*scenery(c){const i=c.index,z0=-i*CL,r=rng(seed*31+i*977),zone=zoneOf(i),nT=[0,0,0],nR=[0,0];let nK=0,nI=0,nD=0,nA=0,nF=0;
 const put=(m,k,x,y,z,s,ry,rx=0,sy=s)=>{dum.position.set(x,y,z);dum.rotation.set(rx,ry,rx*.7);dum.scale.set(s,sy,s);dum.updateMatrix();m.setMatrixAt(k,dum.matrix)};
 const X=V(),Y=V(),ZZ=V(),mt=new THREE.Matrix4();
 const shade=(x,z,w)=>{if(nA>=300)return;const e=.7;Y.set((ground(x-e,z)-ground(x+e,z))/(2*e),1,(ground(x,z-e)-ground(x,z+e))/(2*e)).normalize();X.set(1,0,0).addScaledVector(Y,-Y.x).normalize();ZZ.crossVectors(X,Y);mt.makeBasis(X.clone().multiplyScalar(w),Y,ZZ.clone().multiplyScalar(w)).setPosition(x+Y.x*.07,ground(x,z)+.07,z+Y.z*.07);c.ao.setMatrixAt(nA++,mt)};
 const long=(x,z,h,w)=>{if(nF>=260)return;const y=ground(x,z);let L=h/SHR,k=0;for(;k<3;k++){const up=ground(x+SHD.x*L,z+SHD.z*L)-y;L=clamp((h-up)/SHR,h*.4,h*3.4)}const e=V(SHD.x*L,ground(x+SHD.x*L,z+SHD.z*L)-y,SHD.z*L);X.set(-SHD.z,0,SHD.x).multiplyScalar(-w);mt.makeBasis(X,V(0,1,0),e.clone().negate()).setPosition(x,y+.16,z);c.far.setMatrixAt(nF++,mt)};
 const drift=(x,z,s)=>{if(nD<150)put(c.drift,nD++,x,ground(x,z)-.04,z,s,r()*7,0,s*.9)};
 const tree=(x,z,s,run)=>{const k=min(2,floor(r()*(zone===1?3:2.4))),y=ground(x,z)-.25;if(nT[k]>=TMAX||nK>=TMAX)return;const a=r()*7,t=(r()-.5)*.07;put(c.trees[k],nT[k]++,x,y,z,s,a,t);put(c.trunk,nK++,x,y,z,s,a,t);if(abs(x-cx(z))<HALF+7)c.tl.push([x,z,s]);if(run||r()<.5)drift(x,z,.8*s+.35);shade(x,z,4.6*s);long(x,z,7.2*s,3.4*s)};
 const rock=(x,z,s)=>{const k=r()<.5?0:1;if(nR[k]>=RMAX)return;put(c.rocks[k],nR[k]++,x,ground(x,z)+s*.12,z,s,r()*7,(r()-.5)*.5);drift(x+SHD.x*s*.55,z+SHD.z*s*.55,s*1.05);shade(x,z,s*3.6)};
 const berg=(x,z,s)=>{if(nI>=RMAX)return;const h=s*(.8+r()*.7);put(c.ice,nI++,x,ground(x,z)+h*1.0,z,s,r()*7,(r()-.5)*.28,h);drift(x,z,s*1.5);shade(x,z,s*4.2)};
 const dens=[56,112,20,72][zone];for(let k=0;k<dens;k++){const q=r()<.5?-1:1,z=z0-r()*CL,x=cx(z)+q*(HALF+3+Math.pow(r(),1.5)*66);if(vn(x*.05,z*.05)<(zone===1?.28:.40))continue;tree(x,z,.8+r()*1.15)}
 yield;
 for(let k=0;k<(zone===2?6:16);k++){const q=r()<.5?-1:1,z=z0-r()*CL,x=cx(z)+q*(HALF+1.4+r()*r()*26),kk=r()<.6?0:2;if(nT[kk]>=TMAX)continue;const w=.30+r()*.30;put(c.trees[kk],nT[kk]++,x,ground(x,z)-.12,z,w,r()*7,(r()-.5)*.2,w*.42);shade(x,z,w*4.2)}
 for(let k=0;k<13;k++){const q=r()<.5?-1:1,z=z0-r()*CL;rock(cx(z)+q*(HALF+2.5+r()*38),z,.7+r()*r()*4)}
 if(zone===2)for(let k=0;k<16;k++){const q=r()<.5?-1:1,z=z0-r()*CL;berg(cx(z)+q*(HALF+2.5+r()*13),z,1.0+r()*2.2)}
 if((zone===1||zone===3)&&i%4===1)for(const q of[-1,1]){const z=z0-18-r()*22,x=cx(z)+q*(HALF+8+r()*4),m=cabin();m.position.set(x,ground(x,z)-.1,z);m.rotation.y=-q*.9+r()*.3;c.items.add(m);shade(x,z,13);long(x,z,4.6,5)}
 if(i>=0){const nB=6;for(const q of[-1,1])for(let k=0;k<nB;k++){const z=z0-(k+.5)*CL/nB,x=cx(z)+q*(HALF+.9),n=c.nb++;dum.position.set(x,ground(x,z)-.2,z);dum.rotation.set(0,Math.atan(dcx(z)),q*.05);dum.scale.setScalar(1);dum.updateMatrix();c.bam.setMatrixAt(n,dum.matrix);c.dis.setMatrixAt(n,dum.matrix)}
  c.bam.count=c.dis.count=c.nb;c.bam.instanceMatrix.needsUpdate=c.dis.instanceMatrix.needsUpdate=true;
  for(const f of[.25,.75]){const z=z0-f*CL,bend=cx(z-34)-cx(z)+dcx(z)*34;const go=cx(z-46)-cx(z);if(abs(go)>9){const d=Math.sign(go),x=cx(z)-d*(HALF+2.6),y=ground(x,z)-.1;dum.position.set(x,y,z);dum.rotation.set(0,d*.35,0);dum.scale.set(d,1,1);dum.updateMatrix();addTo(c.arr,dum.matrix);for(const e of[-1.8,1.8]){dum.position.set(x+e,ground(x+e,z)-.2,z-.05);dum.rotation.set(0,0,0);dum.scale.set(1,1,1);dum.updateMatrix();addTo(c.pole,dum.matrix)}}}}
 yield;
 // the run: rows get closer and fuller the further you go
 if(i>0){const hard=min(1,i/22),RN=5,gap=lerp(4.0,2.7,hard);let feat=0;
  const ringAt=(x,Y,z)=>{_m4.makeTranslation(x,Y,z);return addTo(c.rings,_m4)},ring=(u,z,y)=>{const x=cx(z)+u;if(c.rings.count<44)c.objs.push({t:'ring',u,z,y:y||1,c,k:ringAt(x,ground(x,z)+(y||1.05),z)})};
  for(let row=0;row<RN;row++){if(row===2)yield;const z=z0-row*(CL/RN)-1.5,L0=lane(z-3),f=r();let what='';if(!feat){if(f<.34)what='ramp';else if(f<.54)what='rail';else if(f<.52+hard*.26&&i>3)what='ball'}feat=what==='ramp'||what==='rail'?2:max(0,feat-1);
   const cnt=1+floor(r()*2+hard*3.4);
   for(let k=0;k<cnt;k++){const zz=z-r()*(CL/RN),u=clamp(k===0&&hard>.2?lane(zz)+(r()<.5?-1:1)*(gap+.4+r()*1.4):(r()-.5)*28,-14.2,14.2);if(abs(u-lane(zz))<gap+.3)continue;const x=cx(zz)+u;
    if(zone===2&&r()<.6){const q=.5+r()*.32;berg(x,zz,q);c.objs.push({t:'hit',u,z:zz,r:q*.95,h:q*2.3})}
    else if(r()<(zone===0?.5:.72)){const q=.62+r()*.42;tree(x,zz,q,1);c.objs.push({t:'hit',u,z:zz,r:.6,h:q*5})}
    else{const q=.8+r()*.6;rock(x,zz,q);c.objs.push({t:'hit',u,z:zz,r:q*.82,h:q*.95})}}
   if(what==='ramp'){const zz=z-3,u=lane(zz-3),m=new THREE.Object3D(),x=cx(zz)+u;
    m.position.set(x,ground(x,zz),zz);m.rotation.order='YXZ';m.rotation.y=Math.atan(dcx(zz));m.rotation.x=-Math.atan((ground(x,zz)-ground(x,zz-RL))/RL);m.updateMatrix();addTo(c.kick,m.matrix);for(const q of[-1,1]){_m4.makeTranslation(q*(RW+1),0,-RL*.9).premultiply(m.matrix);addTo(c.pole,_m4);addTo(c.flag,_m4)}c.objs.push({t:'ramp',u,z:zz,g0:ground(x,zz),g1:ground(x,zz-RL)});
    for(let q=0;q<3;q++)ring(u,zz-RL-9-q*4.2,4.1+sin((q+.6)/3*PI))}
   else if(what==='rail'){const log=zone===1&&r()<.6,za=z-3,len=min(24,CL-row*(CL/RN)+14),u=clamp(lane(za)+(r()-.5)*2,-11,11),zb=za-len,xa=cx(za)+u,xb=cx(zb)+clamp(lane(zb),-11,11),ya=ground(xa,za),yb=ground(xb,zb);let up=RAILH;
    for(let q=1;q<10;q++){const t=q/10;up=max(up,ground(lerp(xa,xb,t),lerp(za,zb,t))-lerp(ya,yb,t)+.42)}
    const A=V(xa,ya+up,za),B2=V(xb,yb+up,zb),m=new THREE.Group(),LL=A.distanceTo(B2),bar=new THREE.Mesh(log?new THREE.CylinderGeometry(.24,.3,LL,12):new THREE.CapsuleGeometry(.075,LL,5,12),log?barkM:railM);bar.position.copy(A).add(B2).multiplyScalar(.5).y-=log?.27:.075;bar.quaternion.setFromUnitVectors(UPV,V().subVectors(B2,A).normalize());bar.castShadow=true;m.add(bar);
    for(let q=0;q<=4;q++){const t=.04+q*.23,x=lerp(xa,xb,t),zq=lerp(za,zb,t),y1=lerp(A.y,B2.y,t)-.1,y0=ground(x,zq)-.2,_=0;dum.position.set(x,(y0+y1)/2,zq);dum.rotation.set(0,0,0);dum.scale.set(log?.2:.1,y1-y0,log?.2:.1);dum.updateMatrix();addTo(c.leg,dum.matrix)}
    c.items.add(m);c.objs.push({t:'rail',u,z:za,end:zb,A,B:B2,log});for(let q=0;q<3;q++){const t=.3+q*.25,p=A.clone().lerp(B2,t);if(c.rings.count<44)c.objs.push({t:'ring',u:p.x-cx(p.z),z:p.z,y:p.y-ground(p.x,p.z)+1,c,k:ringAt(p.x,p.y+1.1,p.z)})}}
   else if(what==='ball'){const d=r()<.5?-1:1,q=1+r()*.6,m=new THREE.Mesh(ballG,driftM);m.scale.setScalar(q);m.castShadow=m.receiveShadow=true;c.items.add(m);const zz=z-6,o={t:'ball',u:-d*(HALF+7),u0:-d*(HALF+7),d,z:zz,r:q*.95,h:q*1.9,q,m,v:7+r()*4};m.position.set(cx(zz)+o.u,ground(cx(zz)+o.u,zz)+q*.8,zz);c.objs.push(o)}
   else if(!feat&&r()<.75)for(let q=0;q<4;q++){const a=z-q*2.7;ring(lane(a),a)}}}
 yield;
 const done=(m,n)=>{m.count=n;m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();m.boundingSphere.radius+=90};
 for(const m of c.ext)if(m.count){m.computeBoundingSphere();m.boundingSphere.radius+=90}
 c.trees.forEach((m,k)=>done(m,nT[k]));done(c.trunk,nK);c.rocks.forEach((m,k)=>done(m,nR[k]));done(c.ice,nI);done(c.drift,nD);done(c.ao,nA);done(c.far,nF)}
const UPV=new THREE.Vector3(0,1,0);
const chunks=Array.from({length:NC},makeChunk);

// ---------- Spuddy, the rider ----------
// woven fabric: weave, folds, stitched quilting, a soft fuzz of light round the edge, and wind flapping through it
const cloth=(c,o={})=>{const{rep=3,ro=.93,fold=1.6,rib=0,quilt=0,flap=0,hem=0,weave=1,fuzz=.5,zip=0,frost=0}=o,key=JSON.stringify(o),m=new THREE.MeshStandardMaterial({color:c,roughness:ro,envMapIntensity:.7});
 m.onBeforeCompile=s=>{s.uniforms.tN={value:detail};s.uniforms.wT=WU.wT;s.uniforms.wS=WU.wS;s.uniforms.fr=FR.fr;
  s.vertexShader='varying vec2 vU;uniform float wT,wS;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
vU=uv;${flap?`{float a=${hem?'smoothstep(.42,0.,uv.y)':'sin(clamp(uv.y,0.,1.)*3.14)'};transformed+=normal*(sin(position.y*31.+wT*27.+position.z*13.)*.55+sin(position.y*19.-wT*39.+position.x*21.)*.45+.35)*a*wS*${G(flap)};}`:''}`);
  s.fragmentShader='varying vec2 vU;uniform sampler2D tN;uniform float fr;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`{vec3 a=texture2D(tN,vU*vec2(${G(rep*.5)},${G(rep*.22)})).xyz,b=texture2D(tN,vU*${G(rep*4)}).xyz;
vec2 w=vU*vec2(${G(rep*70)},${G(rep*52)});float fw=clamp(1.-max(fwidth(w.x),fwidth(w.y))*.8,0.,1.)*${G(weave)};vec2 wv=vec2(cos(w.x*6.283),cos(w.y*6.283))*step(.5,fract((floor(w.x)+floor(w.y))*.5+.25));
normal=normalize(normal+vec3((a.xy-.5)*${G(fold)}+(b.xy-.5)*.35+wv*.22*fw,0.));diffuseColor.rgb*=(.62+a.z*.62)*(1.-.18*fw*(wv.x*wv.y+.4));
${rib?`float rb=sin(vU.x*${G(rib)});normal=normalize(normal+vec3(cos(vU.x*${G(rib)})*.6,sin(vU.y*170.)*.25*fw,0.));diffuseColor.rgb*=.74+.26*rb;`:''}
${frost?`{float up=normalize((vec4(normal,0.)*viewMatrix).xyz).y;float n1=texture2D(tN,vU*vec2(1.3,.8)).z*.6+texture2D(tN,vU*vec2(5.,3.)).z*.4;float f=${frost>1?'smoothstep(.45,1.,vU.y)':'1.'}*fr;float k=smoothstep(1.02-f*.55,1.20-f*.46,n1+up*.30+.05);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.90,.96),k*.94);roughnessFactor=mix(roughnessFactor,.8,k);normal=normalize(normal+vec3((texture2D(tN,vU*9.).xy-.5)*1.2*k,0.));}`:''}
${zip?`float zx=(vU.x-.25)*1.45;float fl=smoothstep(.030,.026,abs(zx-.010));normal=normalize(normal+vec3(smoothstep(.006,.0,abs(abs(zx-.010)-.028))*sign(zx)*.6,0.,0.));}{float zx=(vU.x-.25)*1.45;float tz=smoothstep(.0085,.0065,abs(zx));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05)+vec3(.42)*step(.5,fract(vU.y*88.)),tz);roughnessFactor=mix(roughnessFactor,.35,tz);`:''}
${quilt?`float qf=fract(vU.y*${G(quilt)}),qs=smoothstep(.10,.0,min(qf,1.-qf));normal=normalize(normal+vec3(0.,cos(qf*6.283)*.0-(qf-.5)*1.05,0.));diffuseColor.rgb*=1.-qs*.55;`:''}}`)
  .replace('#include <opaque_fragment>',`{float fz=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);outgoingLight+=diffuseColor.rgb*fz*${G(fuzz)}*(reflectedLight.indirectDiffuse+directLight.color*.35);}
#include <opaque_fragment>`)};
 m.customProgramCacheKey=()=>'cl'+key;return m};
const jacketC=cloth(0x27465e,{fold:1.5,quilt:9,flap:.034,hem:1,zip:1}),sleeveC=cloth(0x27465e,{fold:1.7,quilt:5,flap:.013}),bandC=cloth(0xc9592b,{fold:1.5,flap:.012}),pantC=cloth(0x8d7147,{fold:2.3,flap:.017,ro:.96}),
 mittC=cloth(0x2b211b,{rep:4,ro:.50,fold:1.1,weave:0,fuzz:.15}),bootC=cloth(0x5a3a22,{frost:1,rep:5,ro:.46,fold:1.0,weave:0,fuzz:.1}),soleC=new THREE.MeshStandardMaterial({color:0x15171b,roughness:.62}),metalC=new THREE.MeshStandardMaterial({color:0xb9c0c9,metalness:1,roughness:.26,envMapIntensity:1.6}),
 knitC=cloth(0x9c2a24,{rep:6,ro:1,fold:1,rib:190,fuzz:.9}),knit2=cloth(0xcfc3aa,{rep:6,ro:1,fold:1,rib:210,fuzz:.9}),scarfC=cloth(0xa52f27,{ro:1,fold:1,rib:70,fuzz:.9});scarfC.side=THREE.DoubleSide;const pomC=cloth(0xcfc3aa,{rep:6,ro:1,fold:1,rib:210,fuzz:.9}),trimC=new THREE.MeshStandardMaterial({color:0x58e4f5,roughness:.45}),furC=cloth(0xf4f9ff,{rep:8,ro:1,fold:3,fuzz:1.6});
const skinC=(()=>{const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');x.fillStyle='#c99a5b';x.fillRect(0,0,512,256);for(let i=0;i<900;i++){const v=hash(i,9),s=1+hash(i,8)*(v>.94?5:12);x.fillStyle=v>.94?'rgba(84,52,24,.75)':v>.5?'rgba(226,184,120,.16)':'rgba(140,92,44,.14)';x.beginPath();x.ellipse(hash(i,2)*512,hash(i,3)*256,s,s*.6,v*3,0,7);x.fill()}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshStandardMaterial({map:t,roughness:.68,envMapIntensity:.8})})();
// the lens shows a live picture of the sky and mountains around him
const eyeRT=new THREE.WebGLCubeRenderTarget(160,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter}),eyeCam=new THREE.CubeCamera(.6,2400,eyeRT);
const lensC=new THREE.ShaderMaterial({uniforms:{e:{value:eyeRT.texture},sc:{value:Z.sc}},vertexShader:'varying vec3 n,w;varying vec2 u;void main(){u=uv;n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
fragmentShader:`uniform samplerCube e;uniform vec3 sc;varying vec3 n,w;varying vec2 u;void main(){vec3 N=normalize(n),v=normalize(w-cameraPosition);if(dot(N,v)>0.)N=-N;vec3 r=reflect(v,N);vec3 c=textureCube(e,vec3(-r.x,r.y,r.z)).rgb;
float f=pow(1.-max(0.,-dot(N,v)),4.);vec3 t=mix(vec3(1.,.42,.12),vec3(.95,.16,.34),smoothstep(.15,.9,u.y+f*.5));t=mix(t,vec3(.35,.55,1.),smoothstep(.75,1.,u.x)*.5);
vec3 o=c*mix(t,vec3(1.),f*.8)*1.05+t*.035;o+=sc*pow(max(0.,dot(r,vec3(${G(SUN.x)},${G(SUN.y)},${G(SUN.z)}))),420.)*22.;gl_FragColor=vec4(o,1.);}`,side:THREE.DoubleSide});
const boardCv=document.createElement('canvas');let boardStops=null;
const boardC=(()=>{const c=boardCv;c.width=128;c.height=1024;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,1024);g.addColorStop(0,'#ff6a2a');g.addColorStop(.28,'#7b3fe0');g.addColorStop(.72,'#3c1d8f');g.addColorStop(1,'#19c3d6');x.fillStyle=g;x.fillRect(0,0,128,1024);
 for(let k=0;k<7;k++){x.fillStyle=['#fff3d6','#19c3d6','#ff9a3c'][k%3];x.globalAlpha=.85;x.beginPath();const y=k*150;x.moveTo(0,y);x.lineTo(128,y+70);x.lineTo(128,y+92);x.lineTo(0,y+26);x.fill()}x.globalAlpha=1;x.fillStyle='#fff';x.font='italic 900 74px sans-serif';x.save();x.translate(92,640);x.rotate(-PI/2);x.fillText('SPUDDY',0,0);x.restore();const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;const c2=document.createElement('canvas');c2.width=256;boardStops=x.getImageData(0,0,128,1024);c2.height=1024;const y=c2.getContext('2d');y.fillStyle='rgb(0,70,0)';y.fillRect(0,0,256,1024);y.lineCap='round';for(let i=0;i<420;i++){const a=hash(i,71)*256,b=hash(i,72)*1024,q=(hash(i,73)-.5)*1.1+(hash(i,75)>.7?1.3:0),l=8+hash(i,74)*90;y.strokeStyle=`rgba(0,${170+hash(i,76)*85|0},0,${.25+hash(i,77)*.6})`;y.lineWidth=.6+hash(i,78)*1.3;y.beginPath();y.moveTo(a,b);y.lineTo(a+sin(q)*l,b+cos(q)*l);y.stroke()}
 for(let i=0;i<260;i++){x.strokeStyle=`rgba(255,255,255,${hash(i,81)*.28})`;x.lineWidth=.5+hash(i,82);const a=hash(i,83)*128,b=hash(i,84)*1024,q=(hash(i,85)-.5)*1.4;x.beginPath();x.moveTo(a,b);x.lineTo(a+sin(q)*40,b+cos(q)*40);x.stroke()}t.needsUpdate=true;
 const rg=new THREE.CanvasTexture(c2);rg.anisotropy=8;return new THREE.MeshPhysicalMaterial({map:t,roughness:1,roughnessMap:rg,clearcoat:.7,clearcoatRoughness:.12,envMapIntensity:1.5})})();
const rider=new THREE.Group(),rig=new THREE.Group();rider.add(rig);scene.add(rider);
const M=(g,m,p=rig)=>{const o=new THREE.Mesh(g,m);o.castShadow=o.receiveShadow=true;p.add(o);return o};
const lathe=(pts,seg=20)=>new THREE.LatheGeometry(pts.map(([x,y])=>new THREE.Vector2(x,y)),seg);
// limb from y=0 to y=len, rounded and a little baggy
const limb=(len,a,b,bulge=0,folds=0)=>{const p=[[.001,-a*.8]];for(let k=1;k<4;k++)p.push([a*sin(k/4*PI/2),-a*.8*cos(k/4*PI/2)]);for(let k=0;k<=14;k++){const t=k/14;p.push([lerp(a,b,t)+sin(t*PI)*bulge+sin(t*folds*PI*2)*.007,t*len])}for(let k=1;k<4;k++)p.push([b*cos(k/4*PI/2),len+b*.8*sin(k/4*PI/2)]);p.push([.001,len+b*.8]);return lathe(p,18)};
const UP=V(0,1,0),_d=V(),_q=new THREE.Quaternion();
const aim=(o,a,b)=>{o.position.copy(a);_d.subVectors(b,a).normalize();o.quaternion.setFromUnitVectors(UP,_d)};
function ik(a,b,l1,l2,pole,out){_d.subVectors(b,a);let d=_d.length();const m=(l1+l2)*.998;if(d>m){b=Q3().copy(a).addScaledVector(_d,m/d);d=m;_d.subVectors(b,a)}const n=Q3().copy(_d).divideScalar(d),t=(l1*l1-l2*l2+d*d)/(2*d),h=sqrt(max(0,l1*l1-t*t)),p=Q3().copy(pole).addScaledVector(n,-pole.dot(n)).normalize();out.copy(a).addScaledVector(n,t).addScaledVector(p,h);return b}
// board
const boardG=(()=>{const g=new THREE.BoxGeometry(1,.022,1,10,1,60),p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++){const x=p.getX(i)*2,t=p.getZ(i)*2,a=abs(t),end=a>.8?sqrt(max(0,1-Math.pow((a-.8)/.2,2.2))):1,w=(.148+.022*a*a)*end;u.setXY(i,x*.5+.5,t*.5+.5);p.setXYZ(i,x*w,p.getY(i)+Math.pow(max(0,a-.7)/.3,2)*.13,t*.86)}g.computeVertexNormals();return g})();
boardC.onBeforeCompile=s=>{s.uniforms.tN={value:detail};s.uniforms.fr=FR.fr;s.vertexShader='varying vec3 vB;varying float vT;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvB=position;vT=normal.y;');
 s.fragmentShader='varying vec3 vB;varying float vT;uniform sampler2D tN;uniform float fr;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`float fk=0.;if(vT>.2){vec4 a=texture2D(tN,vB.xz*vec2(2.1,1.6)),b=texture2D(tN,vB.xz*9.);float ed=smoothstep(.07,.17,abs(vB.x))*.22+smoothstep(.5,.85,abs(vB.z))*.20;float n=a.z*.62+b.z*.30+ed;fk=smoothstep(1.0-fr*.46,1.16-fr*.40,n+.06);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.885,.95)*(.80+.25*b.z),fk*.90);roughnessFactor=mix(roughnessFactor,.82,fk);vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);normal=normalize(normal+vec3((b.xy-.5)*1.5+(a.xy-.5)*.9,0.)*fk);}`).replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.clearcoat*=1.-fk;')};boardC.customProgramCacheKey=()=>'board';
const board=M(boardG,boardC);
// little ridges of loose snow that pile up round the bindings
const heapM=new THREE.MeshStandardMaterial({color:0xe6eef8,roughness:.85}),heaps=[[.04,-.02,.13,.17],[-.05,-.52,.10,.14],[.05,.55,.11,.15],[-.03,.12,.09,.12],[.07,-.32,.07,.10]].map(([x,z,a,b])=>{const m=M(driftG,heapM);m.position.set(x,.045,z);m.userData=[a,b];return m});
board.position.y=.03;{const e=M(boardG,metalC);e.position.y=.026;e.scale.set(1.035,.42,1.006)}
const feet=[-.27,.29].map((z,i)=>{const g=new THREE.Group();g.position.set(.0,.045,z);g.rotation.y=i?-.12:.28;rig.add(g);
 M(new THREE.BoxGeometry(.3,.03,.15),soleC,g).position.y=.015;const hb=M(new THREE.CylinderGeometry(.098,.09,.19,14,1,true,PI*1.1,PI*.8),soleC,g);hb.position.set(-.045,.135,0);hb.material.side=THREE.DoubleSide;
 const b=M(new THREE.CapsuleGeometry(.075,.17,6,14).rotateZ(PI/2),bootC,g);b.position.set(.035,.09,0);b.scale.set(1,.95,.95);M(limb(.13,.080,.086,.005),bootC,g).position.set(-.045,.1,0);for(let k=0;k<3;k++){const q=M(new THREE.CapsuleGeometry(.006,.075,3,6).rotateX(PI/2),knit2,g);q.position.set(.055-.028*k,.165+.028*k,0)};const s=M(new THREE.CapsuleGeometry(.08,.18,4,14).rotateZ(PI/2),soleC,g);s.scale.y=.32;s.position.set(.035,.045,0);
 for(const[x,y,r]of[[.0,.16,.093],[.09,.105,.08]]){const t=M(new THREE.TorusGeometry(r,.014,6,18),metalC,g);t.position.set(x,y,0);t.rotation.set(0,PI/2,0);t.rotation.x=.0;t.scale.set(1,.85,1)}return g});
const L1=.44,L2=.44,A1=.3,A2=.28;
const shinC=cloth(0x8d7147,{fold:2.3,flap:.017,ro:.96,frost:2});
const thigh=[0,1].map(()=>M(limb(L1,.135,.112,.014,2),pantC)),shin=[0,1].map(()=>M(limb(L2-.03,.112,.112,.022,3),shinC));
const torso=new THREE.Group();rig.add(torso);
const seat=M(new THREE.SphereGeometry(.19,20,14),pantC,torso);seat.scale.set(1.0,.95,1.14);seat.position.y=-.06;
const coat=M(lathe([[.222,-.17],[.238,-.15],[.240,-.10],[.236,-.05],[.230,0],[.230,.05],[.233,.10],[.236,.155],[.239,.21],[.242,.265],[.244,.33],[.240,.385],[.228,.44],[.19,.5],[.135,.555],[.128,.60],[.12,.62]],40),jacketC,torso);coat.scale.set(.8,1,1.02);
const band=M(lathe([[.244,.245],[.255,.27],[.259,.33],[.249,.37]],30),bandC,torso);band.scale.set(.8,1,1.02);
const hem=M(new THREE.TorusGeometry(.225,.02,8,30).rotateX(PI/2),trimC,torso);hem.scale.set(.8,1,1.02);hem.position.y=-.165;hem.visible=false;
const hood=M(new THREE.SphereGeometry(.15,18,12,0,PI*2,0,PI*.62),jacketC,torso);hood.position.set(-.1,.5,0);hood.scale.set(.75,.8,1.15);hood.rotation.z=2.0;
// avalanche pack with straps
{const bx=(m,x,y,z,a,b,d,q=.045)=>{const g=new THREE.BoxGeometry(1,1,1,8,10,8),p=g.attributes.position;for(let i=0;i<p.count;i++){const v=[p.getX(i)*a,p.getY(i)*b,p.getZ(i)*d],h=[a/2-q,b/2-q,d/2-q],c=v.map((t,k)=>clamp(t,-h[k],h[k])),e=V(v[0]-c[0],v[1]-c[1],v[2]-c[2]);if(e.length()>0)e.normalize().multiplyScalar(q);p.setXYZ(i,c[0]+e.x,c[1]+e.y,c[2]+e.z)}g.computeVertexNormals();const o=M(g,m,torso);o.position.set(x,y,z);return o};
 const pk=cloth(0x262c30,{fold:1.2}),pk2=cloth(0x596030,{fold:1.2});bx(pk,-.265,.25,0,.17,.43,.29);bx(pk2,-.36,.17,0,.07,.2,.23,.03);bx(pk,-.275,.475,0,.15,.09,.27,.04);for(const z of[-.1,.1]){bx(steelM,-.352,.33,z,.02,.03,.035,.008);const t=M(new THREE.TorusGeometry(.235,.02,6,20,PI),pk,torso);t.position.set(-.02,.33,z*1.25);t.scale.set(.95,.95,2.0);t.rotation.z=-PI/2+1.5}}
const furR=(()=>{const g=new THREE.TorusGeometry(.15,.062,14,60).rotateX(PI/2),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=.88+vn(x*60+20,y*60+z*50+30)*.26;p.setXYZ(i,x*k,y*k*1.1,z*k)}g.computeVertexNormals();const m=M(g,furC,torso);m.position.y=.555;m.scale.set(1.05,1,1.2);m.visible=false;return m})();
const badgeCv=document.createElement('canvas');badgeCv.width=badgeCv.height=128;const badgeT=new THREE.CanvasTexture(badgeCv);badgeT.colorSpace=THREE.SRGBColorSpace;const badgeC=new THREE.MeshStandardMaterial({map:badgeT,transparent:true,roughness:.6,emissive:0xffffff,emissiveMap:badgeT,emissiveIntensity:.15,polygonOffset:true,polygonOffsetFactor:-4}),badge=M(new THREE.PlaneGeometry(.19,.19),badgeC,torso);badge.castShadow=false;badge.position.set(-.399,.175,0);badge.rotation.y=-PI/2;
const wrapS=M(new THREE.TorusGeometry(.125,.062,12,24).rotateX(PI/2),scarfC,torso);wrapS.position.y=.57;wrapS.scale.set(1,1.1,1.05);
const head=new THREE.Group();head.position.y=.84;torso.add(head);
let mouth;
{const g=new THREE.SphereGeometry(1,40,28),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+.05*(vn(x*1.7+4,y*1.7+z)-.5)+.035*sin(x*3+y*2);p.setXYZ(i,x*.2*k*(1-.06*y),y*.265*k,z*.215*k)}g.computeVertexNormals();M(g,skinC,head);
 M(new THREE.SphereGeometry(.045,14,10),skinC,head).position.set(.2,-.045,0);
 mouth=M(new THREE.TorusGeometry(.07,.012,6,16,PI*.9),soleC,head);mouth.position.set(.175,-.1,0);mouth.rotation.set(0,PI/2,0);mouth.rotateZ(PI*1.05);
 const strap=M(new THREE.CylinderGeometry(.222,.224,.062,30,1,true),cloth(0x1c2126,{rib:0,fold:.6}),head);strap.position.y=.055;strap.scale.set(.96,1,1.02);
 // visor wrapped round the face: rounded outline, nose notch, bulging lens, rubber frame
 const out=a=>{const c=cos(a),d=sin(a);let y=Math.sign(d)*Math.pow(abs(d),.62)*.082,x=Math.sign(c)*Math.pow(abs(c),.55);if(d<0)y+=.030*Math.exp(-x*x*22);return[x*.80,y]},wrapP=(x,y,R)=>V(cos(x)*R*.95,y+.052,sin(x)*R);
 {const g=new THREE.BufferGeometry(),p=[],uv=[],ix=[],NA=48,NR=7;for(let j=0;j<=NR;j++)for(let i=0;i<=NA;i++){const[ox,oy]=out(i/NA*2*PI),q=j/NR,v=wrapP(ox*q,oy*q,.228+.026*sqrt(1-q*q*.97));p.push(v.x,v.y,v.z);uv.push(ox*q/1.6+.5,oy*q/.17+.5)}for(let j=0;j<NR;j++)for(let i=0;i<NA;i++){const a=j*(NA+1)+i;ix.push(a,a+NA+1,a+1,a+1,a+NA+1,a+NA+2)}
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();M(g,lensC,head);
  const pts=[];for(let i=0;i<48;i++){const[ox,oy]=out(i/48*2*PI);pts.push(wrapP(ox,oy,.229))}M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts,true),96,.0125,8,true),soleC,head)}
 const cr=M(new THREE.SphereGeometry(.232,30,16,0,PI*2,0,PI*.5),knitC,head);cr.position.y=.1;cr.scale.set(.96,1.0,1.02);const cf=M(new THREE.TorusGeometry(.213,.034,10,34).rotateX(PI/2),knit2,head);cf.position.y=.115;cf.scale.set(.97,1.5,1.03);
 const pg=new THREE.SphereGeometry(.075,34,24),q=pg.attributes.position;for(let i=0;i<q.count;i++){const k=.9+(vn(q.getX(i)*110+20,q.getY(i)*110+q.getZ(i)*70+30))*.3;q.setXYZ(i,q.getX(i)*k,q.getY(i)*k,q.getZ(i)*k)}pg.computeVertexNormals();M(pg,pomC,head).position.y=.355}
const upper=[0,1].map(()=>M(limb(A1,.098,.08,.008,2),sleeveC)),fore=[0,1].map(()=>M(limb(A2,.082,.068,.01,3),sleeveC)),hand=[0,1].map(()=>{const g=new THREE.Group();rig.add(g);const a=M(new THREE.SphereGeometry(.074,16,12),mittC,g);a.scale.set(.8,1.25,1);a.position.y=.07;const t=M(new THREE.CapsuleGeometry(.024,.05,4,8),mittC,g);t.position.set(.05,.05,.03);t.rotation.z=-.6;const c=M(new THREE.CylinderGeometry(.075,.082,.07,16),bandC,g);return g});
// scarf tails that stream in the wind
const SN=11,tails=[[scarfC,-.12,.56,.05,.052,.082,1],[scarfC,-.12,.56,.10,.052,.082,1],[soleC,-.33,.05,-.11,.011,.034,1.7],[soleC,-.33,.05,.11,.011,.030,1.7]].map(([mt,x,y,z,w,len,fr],k)=>{const g=new THREE.PlaneGeometry(1,1,2,SN-1),m=M(g,mt,scene);m.frustumCulled=false;return{g,k,m,a:V(x,y,z),w,len,fr,p:Array.from({length:SN},()=>V())}});soleC.side=THREE.DoubleSide;
const P={crouch:.2,lean:0,twist:0,air:0,grab:0,gh:0,gt:V(.2,.16,-.08),bs:0,cv:0,lv:0,ax:0,av:0,wob:0};
// loose snow thrown off the board
function shed(q){for(let i=0;i<14+q*70;i++)emit(grain,S.x+rn(-.3,.3),S.y+rn(.05,.35),S.z+rn(-.7,.7),rn(-2.6,2.6),rn(.8,3.6),-S.v*rn(.72,.92),rn(.35,.9),rn(.015,.05),0,1);for(let i=0;i<4+q*10;i++)emit(mist,S.x,S.y+.15,S.z+rn(-.6,.6),rn(-1.5,1.5),rn(.4,1.6),-S.v*rn(.7,.85),rn(.4,.8),.15,rn(.5,1),.5)}
// ---------- gear from the shop: looks only, nothing here changes speed, steering or scoring ----------
const LOOK={
 'no-snowboard':{},
 'ember-snowboard':{stops:['#ffd257','#ff6a2b','#a51717','#ff6a2b','#ffd257'],band:'#fff0a8',lit:.35},
 'aurora-snowboard':{stops:['#5cffc9','#3aa6ff','#a14dff','#3aa6ff','#5cffc9'],band:'#eafff8',lit:.5},
 'golden-snowboard':{stops:['#fff0a0','#ffc72e','#d8950f','#ffc72e','#fff0a0'],band:'#fffbe0',lit:.30},
 'no-snowjacket':{coat:0x27465e,sleeve:0x27465e,chest:0xc9592b,pants:0x8d7147,trim:0x23282d,hat:0x9c2a24,band:0xcfc3aa,pom:0xcfc3aa,scarf:0xa52f27},
 'frost-snowjacket':{coat:0x6fb0e0,sleeve:0x4f8fc8,chest:0xe6f4fc,pants:0x3f5a75,trim:0xf2fdff,hat:0x3f7fc4,band:0xdcecf8,pom:0xffffff,fur:0xf4fbff,back:'flake',ink:'#f2fdff'},
 'neon-snowjacket':{coat:0x2c2160,sleeve:0x2c2160,chest:0xff4fae,pants:0x1b1438,trim:0x4dfff0,lit:1.5,hat:0xff4fae,band:0x2a2054,pom:0x3a2d6c,back:'bolt',ink:'#4dfff0'},
 'royal-snowjacket':{coat:0x8d2643,sleeve:0x7d1e3a,chest:0xe0aa3c,pants:0x3f162a,trim:0xffd76a,hat:0xf6c342,band:0xd9a032,pom:0xffe9a0,fur:0xfff3dc,back:'crown',ink:'#ffd76a'},
 'no-snowtrail':{},'ember-snowtrail':{trail:[0xff6a2b,0xffb347,0xff3d1f]},'neon-snowtrail':{trail:[0x2dffe8,0xff2f9c]},'rainbow-snowtrail':{trail:[0xff3347,0xff9a2e,0xffe23d,0x37e060,0x2f9dff,0xa04dff]}};
const SHAPE={bolt:[[14,-70],[-40,10],[-4,10],[-16,70],[42,-14],[6,-14]],crown:[[-56,40],[-66,-30],[-26,2],[0,-52],[26,2],[66,-30],[56,40]]};
let trailLook=0;
function wear(look){const b=LOOK[look.snowboard]||{},j=LOOK[look.snowjacket]||LOOK['no-snowjacket'],t=LOOK[look.snowtrail]?.trail,x=boardCv.getContext('2d');
 if(b.stops){const g=x.createLinearGradient(0,0,0,1024);b.stops.forEach((c,i)=>g.addColorStop(i/(b.stops.length-1),c));x.fillStyle=g;x.fillRect(0,0,128,1024);x.fillStyle=b.band;x.globalAlpha=.85;for(let k=0;k<6;k++){x.beginPath();const y=60+k*170;x.moveTo(0,y);x.lineTo(128,y+34);x.lineTo(128,y+56);x.lineTo(0,y+22);x.fill()}x.globalAlpha=1;x.fillStyle='#fff';x.strokeStyle='#0005';x.lineWidth=5;x.font='italic 900 74px sans-serif';x.save();x.translate(92,640);x.rotate(-PI/2);x.strokeText('SPUDDY',0,0);x.fillText('SPUDDY',0,0);x.restore();for(let i=0;i<160;i++){x.strokeStyle=`rgba(255,255,255,${hash(i,81)*.24})`;x.lineWidth=.5+hash(i,82);const a=hash(i,83)*128,y=hash(i,84)*1024,q=(hash(i,85)-.5)*1.4;x.beginPath();x.moveTo(a,y);x.lineTo(a+sin(q)*40,y+cos(q)*40);x.stroke()}}
 else x.putImageData(boardStops,0,0);
 boardC.map.needsUpdate=true;boardC.emissiveMap=b.lit?boardC.map:null;boardC.emissive.set(b.lit?0xffffff:0);boardC.emissiveIntensity=b.lit||0;boardC.needsUpdate=true;
 jacketC.color.set(j.coat);sleeveC.color.set(j.sleeve);bandC.color.set(j.chest);pantC.color.set(j.pants);shinC.color.set(j.pants);knitC.color.set(j.hat);knit2.color.set(j.band);pomC.color.set(j.pom);trimC.color.set(j.trim);hem.visible=true;
 for(const m of[trimC,bandC]){m.emissive.copy(m.color);m.emissiveIntensity=(j.lit||0)*(m===bandC?.45:1)}
 furR.visible=!!j.fur;if(j.fur)furC.color.set(j.fur);wrapS.visible=!!j.scarf;for(const q of tails)if(q.g&&q.len>.05)q.off=!j.scarf;if(j.scarf)scarfC.color.set(j.scarf);
 const c=badgeCv.getContext('2d');c.clearRect(0,0,128,128);badge.visible=!!j.back;badgeC.emissiveIntensity=j.lit||.15;if(j.back){c.save();c.translate(64,64);c.scale(.82,.82);c.fillStyle=c.strokeStyle=j.ink;c.lineWidth=11;c.lineCap=c.lineJoin='round';c.beginPath();if(j.back==='flake'){for(let k=0;k<3;k++){const a=k*PI/3;c.moveTo(-sin(a)*62,-cos(a)*62);c.lineTo(sin(a)*62,cos(a)*62)}c.stroke()}else{SHAPE[j.back].forEach(([a,q],i)=>i?c.lineTo(a,q):c.moveTo(a,q));c.closePath();c.fill()}c.restore()}badgeT.needsUpdate=true;
 trailLook=t?t.length:0;if(t)t.forEach((h,i)=>pU.tc.value[i].set(h).multiplyScalar(1.7))}
// the player's own mouth, cheeks and beard, wrapped round the front of the head
const faceCv=document.createElement('canvas');faceCv.width=faceCv.height=512;const faceT=new THREE.CanvasTexture(faceCv);faceT.colorSpace=THREE.SRGBColorSpace;faceT.anisotropy=4;
const faceMesh=(()=>{const g=new THREE.PlaneGeometry(1,1,24,24),p=g.attributes.position;for(let i=0;i<p.count;i++){const z=-p.getX(i)*.39,y=p.getY(i)*.48,q=max(.04,1-(y/.265)**2-(z/.215)**2);p.setXYZ(i,.2*sqrt(q)*1.045+.006,y,z)}g.computeVertexNormals();const m=M(g,new THREE.MeshStandardMaterial({map:faceT,transparent:true,roughness:.7,polygonOffset:true,polygonOffsetFactor:-2}),head);m.castShadow=false;m.visible=false;return m})();
function setFace(imgs){faceMesh.visible=!!imgs?.length;mouth.visible=!faceMesh.visible;if(!imgs?.length)return;const x=faceCv.getContext('2d'),k=.43/134;x.clearRect(0,0,512,512);
 // 134 art units span the head, whose centre in the art is (150,98)
 const sx=512*k/.39,sy=512*k/.48;for(const im of imgs)x.drawImage(im,256-150*sx,256-98*sy,300*sx,400*sy);x.clearRect(0,0,512,248);faceT.needsUpdate=true}
const setSkin=h=>{const b=new THREE.Color(0xf2cf90),c=skinC.color.set(h);c.setRGB(min(1.5,c.r/b.r),min(1.5,c.g/b.g),min(1.8,c.b/b.b))}; // relative to the classic Spuddy
function trailPuff(x,y,z,n,vz){for(let k=0;k<n;k++){tint=1+(Math.random()*trailLook|0);emit(grain,x+rn(-.25,.25),y+rn(.02,.3),z+rn(-.3,.5),rn(-.9,.9),rn(.4,1.8),vz+rn(-1.5,1.5),rn(.6,1.1),rn(.04,.09),0,1)}tint=0}
const _h=V(),_n=V(),k1=V(),k2=V(),a1=V();
function pose(now,dt){const c=P.crouch,br=sin(now*.0021)*.006;
 _h.set(-.06-.16*c,.93-.36*c+br,.015+P.lean*.02);const bend=.18+.78*c,tw=-.55-P.twist;
 torso.position.copy(_h);torso.rotation.order='YZX';torso.rotation.set(P.lean*.22+P.ax*.10,-tw*.55,-bend-abs(P.lean)*.12);torso.updateMatrix();
 head.rotation.set(0,1.05-tw*.1,bend*.72);head.rotation.order='YZX';
 for(const i of[0,1]){const f=feet[i],an=Q3(f.position.x-.035,f.position.y+.19,f.position.z),hp=Q3(0,-.02,i?.1:-.1).applyMatrix4(torso.matrix),k=i?k2:k1;ik(hp,an,L1,L2,Q3(1,.15,i?.35:-.55),k);aim(thigh[i],hp,k);aim(shin[i],k,an)}
 for(const i of[0,1]){const s=i?1:-1,sh=Q3(-.0,.435,s*.215).applyMatrix4(torso.matrix),sw=sin(now*.006+i*2)*.02;
  const t=i?Q3(-.02-.12*c,.98-.2*c+P.air*.28+sw,.56+.1*abs(P.lean)):Q3(.2+.05*c,.9-.16*c+P.air*.22+sw,-.52-.12*c);
  t.x+=P.lean*(i?-.16:.13)+P.ax*(i?-.22:.22);t.y+=max(0,(i?-1:1)*P.lean)*.26+abs(P.ax)*.20+P.air*.10-P.cv*.012+sin(now*.021+i*3)*.16*P.wob;t.z+=(i?1:-1)*(abs(P.lean)*.10+P.wob*.05);if(i===P.gh)t.lerp(P.gt,P.grab);else if(P.grab>.01)t.lerp(i?Q3(-.25,1.25,.75):Q3(.05,1.25,-.8),P.grab*.85);
  const e=i?k2:k1;const w=ik(sh,t,A1,A2,Q3(-.35,-.6,s*.5),e);aim(upper[i],sh,e);aim(fore[i],e,w);hand[i].position.copy(w);hand[i].quaternion.copy(fore[i].quaternion)}
 rider.updateMatrixWorld(true);
 // tails, solved in world space from the back of the neck
 const sp=S?S.v:10;
 for(const t of tails){const p=t.p;p[0].copy(t.a).applyMatrix4(torso.matrixWorld);const l=t.len;for(let i=1;i<SN;i++){const w=i/SN,g=now*.001*t.fr;_d.set(sin(g*9-i*.75+t.k*2)*.42*w+P.lean*-.35,.22-9/(sp+12)+cos(g*11-i*.9+t.k)*.32*w,1).normalize().multiplyScalar(l);p[i].copy(p[i-1]).add(_d)}
  const q=t.g.attributes.position;for(let i=0;i<SN;i++){const w=t.w*(1+.27*i/SN),a=sin(now*.007-i*.5+t.k)*.7;for(let j=0;j<3;j++){const o=(j-1)*w;q.setXYZ(i*3+j,p[i].x+o*cos(a),p[i].y+o*sin(a)+(j===1?.008:0),p[i].z)}}q.needsUpdate=true;t.g.computeVertexNormals()}}

// ---------- powder ----------
// four different puffs of billowing snow; each one rolls, grows and breaks up as it ages
const puffT=(()=>{const n=256,h=128,d=new Uint8Array(n*n*4),fb=(x,y)=>{let s=0,w=.5;for(let o=0;o<5;o++){s+=vn(x,y)*w;x=x*2.03+5;y=y*2.03+9;w*=.5}return s};for(let y=0;y<n;y++)for(let x=0;x<n;x++){const q=(x/h|0)+(y/h|0)*2,u=(x%h)/h*2-1,v=(y%h)/h*2-1,R=Math.hypot(u,v),wx=fb(u*1.7+q*13+20,v*1.7+20),wy=fb(u*1.7+40,v*1.7+q*17+40),f=fb(u*2.3+wx*2.2+q*7+60,v*2.3+wy*2.2+60),a=clamp((1-R)*1.55+(f-.47)*2.3*ss(0,.5,R)+.08,0,1)*ss(1,.72,R),k=(y*n+x)*4;d[k]=clamp(f*255*1.05,0,255);d[k+1]=clamp(wx*255,0,255);d[k+2]=255;d[k+3]=a*255}const t=new THREE.DataTexture(d,n,n);t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t})();
const pU={m:{value:puffT},sc:{value:1},sun:{value:Z.sc},amb:{value:Z.hs},sd:{value:new THREE.Vector2(-.8,.5)},mx:{value:900},tc:{value:Array.from({length:6},()=>new THREE.Color(1,1,1))},gp:{value:snowU.rid.value},rs:{value:new THREE.Vector4(0,0,6,1)}};
function parts(n,soft){const g=new THREE.BufferGeometry(),a=new THREE.BufferAttribute(new Float32Array(n*3).fill(-9999),3),b=new THREE.BufferAttribute(new Float32Array(n*4),4);g.setAttribute('position',a);g.setAttribute('b',b);
 const p=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:pU,transparent:true,depthWrite:false,vertexShader:'attribute vec4 b;uniform float sc,mx;varying float A,E;varying vec2 K,Q;varying float F,Hh;varying vec3 Tn;uniform vec3 gp,tc[6];uniform vec4 rs;void main(){Tn='+(soft?'vec3(-1.)':'b.w<.5?vec3(-1.):tc[int(b.w+.5)-1]')+';A=b.y;Hh=(position.y-gp.y-(position.z-gp.z)*.3)/max(.05,b.x);E=b.z;float r=fract(b.w);float an=b.w*6.283+(1.-b.z)*(r-.5)*2.4;K=vec2(cos(an),sin(an));Q=vec2(floor(r*2.),floor(fract(r*7.)*2.))*.5;vec4 q=viewMatrix*vec4(position,1.);gl_PointSize=min(b.x*sc/max(.2,-q.z),mx);A*=smoothstep(1.6,6.2,-q.z);vec4 q2=q;q2.z=min(-.2,q.z+b.x*.55);gl_Position=projectionMatrix*q;vec4 g2=projectionMatrix*q2;gl_Position.z=g2.z/g2.w*gl_Position.w;vec2 sd2=(gl_Position.xy/gl_Position.w-rs.xy)*vec2(rs.w,1.);if(-q.z<rs.z+6.)A*=mix(.07,1.,smoothstep(.14,.58,length(sd2*vec2(1.25,.85))-b.x/max(.5,-q.z)*.35));F=1.-exp(q.z*.0035);}',
 fragmentShader:soft?`uniform sampler2D m;uniform vec3 sun,amb;uniform vec2 sd;varying float A,E,F,Hh;varying vec2 K,Q;void main(){vec2 c=gl_PointCoord-.5;vec2 u=mat2(K.x,-K.y,K.y,K.x)*c*.98;if(max(abs(u.x),abs(u.y))>.496)discard;vec4 t=texture2D(m,(u+.5)*.5+Q);
 float er=(1.-E)*.62;float a=smoothstep(er,er+.42,t.a)*A*smoothstep(-.12,.30,Hh+.5-gl_PointCoord.y);if(a<.004)discard;
 vec2 nn=vec2(c.x,-c.y)*2.;float l=dot(nn,sd)*.55+.5;l=clamp(l*.75+(t.r-.45)*1.15+.10,0.,1.);
 vec3 lit=mix(sun,vec3(1.),.45)*2.35,shd=amb*.62+vec3(.20,.23,.30);vec3 col=mix(shd,lit,smoothstep(.12,.85,l));gl_FragColor=vec4(mix(col,amb*.4+.5,F),a);}`
 :'uniform vec3 sun;varying float A;varying vec3 Tn;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(Tn.x<0.?mix(sun,vec3(1.),.6)*2.3:Tn,smoothstep(.5,.15,r)*A);}'}));p.frustumCulled=false;p.renderOrder=5;scene.add(p);
 return{p,a,b,n,i:0,v:new Float32Array(n*3),l:new Float32Array(n),L:new Float32Array(n),s:new Float32Array(n),gr:new Float32Array(n),al:new Float32Array(n),rd:soft?Float32Array.from({length:n},()=>Math.random()*50):new Float32Array(n)}}
let tint=0;
const mist=parts(360,1),grain=parts(900,0),slide=parts(150,1);
// a glowing ribbon behind the board: a strip that follows where the board has been
const RN=56,rib=(()=>{const g=new THREE.BufferGeometry(),uv=[],ix=[];for(let i=0;i<RN;i++){uv.push(0,i/(RN-1),1,i/(RN-1));if(i<RN-1){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}}
 g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(RN*6),3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);
 const m=new THREE.Mesh(g,new THREE.ShaderMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,uniforms:{tc:pU.tc,n:{value:1},t:{value:0}},
  vertexShader:'varying vec2 U;void main(){U=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform vec3 tc[6];uniform float n,t;varying vec2 U;void main(){float q=U.x*n-.5;int a=int(clamp(floor(q),0.,n-1.)),b=int(clamp(floor(q)+1.,0.,n-1.));vec3 c=mix(tc[a],tc[b],smoothstep(.25,.75,fract(q)));float e=smoothstep(0.,.14,U.x)*smoothstep(1.,.86,U.x),f=(1.-U.y);float w=.82+.18*sin(U.y*34.-t*9.);gl_FragColor=vec4(c*w*1.15,e*f*sqrt(f)*.92*smoothstep(0.,.03,U.y));}'}));
 m.frustumCulled=false;m.visible=false;m.renderOrder=5;scene.add(m);return{m,p:g.attributes.position,h:new Float32Array(RN*4),n:0,d:0}})();
function ribbon(dt,t,show){const h=rib.h,p=rib.p.array;rib.m.visible=!!trailLook&&(show||state==='play');if(!rib.m.visible){rib.n=0;return}
 rib.m.material.uniforms.n.value=trailLook;rib.m.material.uniforms.t.value=t;const w=.27;
 if(show){for(let i=0;i<RN;i++){const q=i/(RN-1),x=S.x+sin(q*5-t*2.2)*.32*q,z=S.z+.7+q*4.6,y=max(ground(x,z)+.1,S.y+.1+sin(q*7-t*3)*.13*q),k=w*(1+q*.5);p[i*6]=x-k;p[i*6+1]=y+k*.55;p[i*6+2]=z;p[i*6+3]=x+k;p[i*6+4]=y+.02;p[i*6+5]=z}rib.p.needsUpdate=true;return}
 const bx=S.x,bz=S.z+.55,by=max(S.y+.1,ground(bx,bz)+.13);
 if(!rib.n||abs(h[2]-bz)>12){for(let i=0;i<RN;i++){h[i*4]=bx;h[i*4+1]=by;h[i*4+2]=bz}rib.n=1}
 // the head rides on the board; a new point is laid every 30 cm
 if((h[4]-bx)**2+(h[5]-by)**2+(h[6]-bz)**2>.09)h.copyWithin(4,0,(RN-1)*4);
 h[0]=bx;h[1]=by;h[2]=bz;
 for(let i=0;i<RN;i++){const a=max(0,i-1)*4,b=min(RN-1,i+1)*4,dx=h[b]-h[a],dz=h[b+2]-h[a+2],l=sqrt(dx*dx+dz*dz)||1,k=w*(1+i/RN*.35),nx=-dz/l*k,nz=dx/l*k,j=i*4;p[i*6]=h[j]+nx;p[i*6+1]=h[j+1];p[i*6+2]=h[j+2]+nz;p[i*6+3]=h[j]-nx;p[i*6+4]=h[j+1];p[i*6+5]=h[j+2]-nz}
 rib.p.needsUpdate=true}
function emit(c,x,y,z,vx,vy,vz,life,size,grow,al){if(Qy.p<1&&Math.random()>Qy.p)return;if(z<cam.position.z-70||z>cam.position.z+3)return;const i=c.i=(c.i+1)%c.n;c.a.setXYZ(i,x,y,z);c.v[i*3]=vx;c.v[i*3+1]=vy;c.v[i*3+2]=vz;c.l[i]=c.L[i]=life;if(c===mist)swirl[i]=0;else if(c===grain)c.rd[i]=tint;c.s[i]=size;c.gr[i]=grow;c.al[i]=al}
function run(c,dt,grav,drag,sw){let any=0;for(let i=0;i<c.n;i++){if(c.l[i]<=0)continue;any=1;if(sw&&sw[i]){const a=sw[i]*dt,k=i*3,X=c.v[k],Zv=c.v[k+2]+S.v*.72;c.v[k]=X*cos(a)-Zv*sin(a);c.v[k+2]=X*sin(a)+Zv*cos(a)-S.v*.72}c.l[i]-=dt;if(c.l[i]<=0){c.a.setXYZ(i,0,-9999,0);c.b.setXYZW(i,0,0,0,0);continue}const k=i*3,d=Math.exp(-drag*dt);c.v[k]*=d;c.v[k+1]=c.v[k+1]*d-grav*dt;c.v[k+2]*=d;c.a.setXYZ(i,c.a.getX(i)+c.v[k]*dt,c.a.getY(i)+c.v[k+1]*dt,c.a.getZ(i)+c.v[k+2]*dt);const t=c.l[i]/c.L[i];const g=1-t;c.b.setXYZW(i,c.s[i]+c.gr[i]*sqrt(g),c.al[i]*min(1,t*3)*min(1,g*14+.3),t,c.rd[i])}if(any||c.live){c.a.needsUpdate=c.b.needsUpdate=true}c.live=any;c.p.visible=!!any}
const rn=(a,b)=>a+Math.random()*(b-a);
// thick plume: n puffs thrown to one side (dx) and up, with loose grains flying ahead of them
function plume(x,y,z,n,dx,up,back,size,al=.85){for(let k=0;k<n;k++){const q=Math.random();emit(mist,x+rn(-.15,.15),y+rn(0,.12),z+rn(-.55,.55),dx*rn(.35,1.1),up*rn(.35,1),-S.v*back*rn(.82,1.02),rn(.7,1.45),size*rn(.3,.6),size*rn(1.5,2.6),al*rn(.75,1))}
 for(let k=0;k<n*3;k++)emit(grain,x+rn(-.1,.1),y+.03,z+rn(-.6,.6),dx*rn(.3,1.5)+rn(-.5,.5),up*rn(.4,1.45),-S.v*back*rn(.8,1.06),rn(.35,.95),rn(.012,.045),0,1)}
function burst(x,y,z,n,sp){for(let k=0;k<n;k++){const a=k/n*2*PI+Math.random(),q=sp*rn(.5,1);emit(mist,x+cos(a)*.5,y+rn(0,.2),z+sin(a)*.6,cos(a)*q*1.15,rn(.1,.5)*sp*.5,sin(a)*q*.5-S.v*rn(.55,.8),rn(.6,1.0),rn(.3,.6),rn(.8,1.6),.65);for(let j=0;j<4;j++)emit(grain,x,y,z,cos(a+j)*q*1.2,rn(.4,1)*sp*.9,sin(a+j)*q-S.v*.7,rn(.5,1.1),rn(.015,.06),0,1)}}
// snowfall: every flake lives in a box that travels with the camera, slants with the wind,
// smears along its own motion and swells into a soft blur close to the lens. All done on the graphics chip.
const SUNG0=()=>`vec3(${G(SUN.x)},${G(SUN.y)},${G(SUN.z)})`;
const wxU={t:{value:0},w:{value:V()},cv:{value:V()},cp:{value:V()},rp:{value:V()},sc:{value:Z.sc},asp:{value:1},am:{value:1}};
const quads=(n,f)=>{const p=[],b=[],ix=[];for(let i=0;i<n;i++){for(let k=0;k<4;k++){p.push(hash(i,f+1),hash(i,f+2),hash(i,f+3));b.push(k&1?1:-1,k>>1?1:-1,hash(i,f+4),hash(i,f+5))}ix.push(i*4,i*4+1,i*4+2,i*4+2,i*4+1,i*4+3)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('b',new THREE.Float32BufferAttribute(b,4));g.setIndex(ix);return g};
const wx=(g,v,f,o)=>{const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:wxU,transparent:true,depthWrite:false,side:THREE.DoubleSide,vertexShader:'attribute vec4 b;uniform float t,asp,am;uniform vec3 w,cv,cp,rp;varying vec2 q;varying float A,S;\n'+v,fragmentShader:'uniform vec3 sc;varying vec2 q;varying float A,S;\n'+f}));m.frustumCulled=false;m.renderOrder=o;scene.add(m);return m};
const flakes={p:wx(quads(760,100),`void main(){float far=step(.45,b.w);vec3 B=mix(vec3(9.,7.,11.),vec3(34.,22.,46.),far);
vec3 v=w*(.75+.5*b.z)+vec3(sin(t*1.3+b.z*40.),sin(t*1.7+b.w*50.)*.4,cos(t*1.1+b.z*30.))*.55;vec3 c=cp-vec3(0.,0.,B.z*.32);vec3 P=mod(position*B+w*(.75+.5*b.z)*t+v*0.-c+B*.5,B)-B*.5+c+vec3(sin(t*1.3+b.z*40.),0.,cos(t*1.1+b.z*30.))*.3;
vec4 V0=viewMatrix*vec4(P,1.),V1=viewMatrix*vec4(P-(v-cv)*.014,1.);float z=-V0.z;vec4 c0=projectionMatrix*V0,c1=projectionMatrix*V1;
vec2 d=c0.xy/max(.05,c0.w)-c1.xy/max(.05,c1.w);d.x*=asp;float l=length(d);vec2 dir=l>1e-5?d/l:vec2(0.,1.);l=min(l,.16);
float r=mix(.008,.021,b.z*b.z)*projectionMatrix[1][1]/max(.3,z);float blur=smoothstep(3.4,.8,z);r*=1.+blur*1.1;r=max(r,.0011);
vec2 o=dir*b.y*(r+l*.5)+vec2(-dir.y,dir.x)*b.x*r;o.x/=asp;q=b.xy;S=blur;A=am*smoothstep(.45,1.3,z)*smoothstep(B.z*.62,B.z*.35,z)*mix(.85,.16,blur)*r/(r+l*.16);
gl_Position=c0;gl_Position.xy+=o*c0.w;if(z<.3)gl_Position=vec4(2.,2.,2.,1.);}`,
'void main(){float r=length(q);float a=smoothstep(1.,mix(.25,.55,S),r)*(1.-S*.35*smoothstep(.75,.2,r));gl_FragColor=vec4(mix(sc,vec3(1.),.6)*1.7,a*A);}',7)};
// tiny ice crystals hanging in the air round the rider: each one flashes as it turns through the sun
const motes=wx(quads(150,300),`void main(){vec3 B=vec3(13.,6.5,17.);vec3 P=mod(position*B+w*.16*t+vec3(sin(t*.7+b.z*30.),sin(t*.5+b.w*40.),cos(t*.6+b.z*20.))*.5-rp+B*.5,B)-B*.5+rp+vec3(0.,1.6,-1.5);
vec4 V0=viewMatrix*vec4(P,1.);float z=-V0.z;vec3 vd=normalize(P-cp);float f=pow(max(0.,sin(b.z*90.+t*(2.5+4.*b.w)+dot(vd,vec3(31.,17.,23.))*2.)),18.);float s=pow(max(0.,dot(vd,${SUNG0()})),2.);
float r=(.010+.030*f)*projectionMatrix[1][1]/max(.5,z);vec4 c0=projectionMatrix*V0;q=b.xy;S=f;A=(.10+f*(.75+s))*smoothstep(1.,2.5,z);gl_Position=c0;gl_Position.xy+=vec2(b.x*r/asp,b.y*r)*c0.w;}`,
'void main(){vec2 a=abs(q);float core=smoothstep(.34,.0,length(q));float ray=(smoothstep(.07,.0,a.x)*smoothstep(1.,.0,a.y)+smoothstep(.07,.0,a.y)*smoothstep(1.,.0,a.x))*S;gl_FragColor=vec4(mix(sc,vec3(1.),.35)*(2.+S*7.),clamp(core+ray,0.,1.)*A);}',8);
const swirl=new Float32Array(mist.n);
// shockwave: a ring of thrown snow racing outward along the ground
const ringU={k:{value:1},p:{value:0},tN:{value:detail},sc:{value:Z.sc},am:{value:Z.hs}},ring=(()=>{const g=new THREE.RingGeometry(.12,1,72,10).rotateX(-PI/2),m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:ringU,transparent:true,depthWrite:false,side:THREE.DoubleSide,vertexShader:'uniform float k,p;uniform sampler2D tN;varying float r,n,H,Q;void main(){r=length(position.xz);float a=atan(position.z,position.x);n=texture2D(tN,vec2(a*.95,p*.12)).z*.6+texture2D(tN,vec2(a*2.9,.4+p*.3)).z*.4;float w=exp(-pow((r-.80)/.10,2.));H=w;vec3 q=position;q.xz*=1.+(n-.45)*.28;q.y+=w*(.10+n*.34)*(1.-k*.6);vec4 mv=modelViewMatrix*vec4(q,1.);Q=smoothstep(2.2,5.2,-mv.z);gl_Position=projectionMatrix*mv;gl_Position.z-=.004*gl_Position.w;}',
 fragmentShader:'uniform float k;uniform vec3 sc,am;varying float r,n,H,Q;void main(){float a=Q*smoothstep(.40,.82,r)*smoothstep(1.,.80,r)*smoothstep(.30,.85,n+H*.22)*(1.-k)*(1.-k);gl_FragColor=vec4(mix(am*.5+.3,mix(sc,vec3(1.),.4)*1.9,clamp(H*n*1.7,0.,1.)),a*.9);}'}));m.frustumCulled=false;m.renderOrder=4;m.visible=false;scene.add(m);return m})();
// flying chunks of crust and ice
const chipN=34,chips=new THREE.InstancedMesh((()=>{const g=new THREE.IcosahedronGeometry(1,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=.6+vn(x*2.3+7,y*2.3+z*1.7+7)*.75;p.setXYZ(i,x*k*1.25,y*k*.6,z*k)}g.computeVertexNormals();return g})(),new THREE.MeshStandardMaterial({color:0xdcecf7,roughness:.28,envMapIntensity:1.6,flatShading:true}),chipN);chips.frustumCulled=false;chips.castShadow=true;chips.count=0;scene.add(chips);
const chip=Array.from({length:chipN},()=>({l:0,p:V(),v:V(),r:V(),s:0,b:0}));let chipI=0;
function impact(x,y,z,k){ // k: 0 to 1 from how fast he comes down
 ringU.k.value=0;ringU.p.value=Math.random()*9;ring.visible=true;ring.userData={t:0,T:.55+.3*k,R:2.4+2.6*k};ring.position.set(x,y+.08,z);const e=.9;ring.rotation.set(Math.atan((ground(x,z-e)-ground(x,z+e))/(2*e)),0,Math.atan((ground(x+e,z)-ground(x-e,z))/(2*e)));
 const n=16+30*k|0,spn=Math.random()<.5?-1:1;for(let i=0;i<n;i++){const a=i/n*2*PI+rn(-.2,.2),R=rn(.9,1.6),q=(3.5+7*k)*rn(.55,1.1);emit(mist,x+cos(a)*R,y+rn(0,.25),z+sin(a)*R+.3,cos(a)*q-sin(a)*spn*q*.55,rn(.4,1.4)+k*rn(.2,2.0),sin(a)*q*.8+cos(a)*spn*q*.55-S.v*rn(.62,.86),rn(.7,1.25)+k*.35,rn(.4,.8),rn(1.3,2.4)*(.65+.6*k),.88);swirl[mist.i]=spn*rn(1.4,3.2)}
 for(let i=0;i<50+120*k;i++){const a=rn(0,7),q=rn(2,9)*(.5+k);emit(grain,x+cos(a)*.5,y,z+sin(a)*.5,cos(a)*q,rn(1.5,6.5)*(.5+k*.7),sin(a)*q-S.v*.75,rn(.4,1.1),rn(.014,.055),0,1)}
 for(let i=0;i<6+16*k;i++){const c=chip[chipI=(chipI+1)%chipN],a=rn(0,7),q=rn(1.5,6)*(.6+k);c.l=rn(1.1,1.9);c.b=0;c.s=rn(.03,.085)*(.8+k*.6);c.p.set(x+cos(a)*.6,y+.1,z+sin(a)*.6);c.v.set(cos(a)*q,rn(2.5,6.5)*(.6+k*.5),sin(a)*q-S.v*rn(.55,.85));c.r.set(rn(-14,14),rn(-14,14),rn(-14,14))}}
function chipStep(dt){let n=0;for(const c of chip){if(c.l<=0)continue;c.l-=dt;c.v.y-=15*dt;c.p.addScaledVector(c.v,dt);const g=ground(c.p.x,c.p.z)+c.s*.4;if(c.p.y<g){c.p.y=g;c.v.y=abs(c.v.y)*.34;c.v.x*=.6;c.v.z*=.6;c.r.multiplyScalar(.6);c.b++}dum.position.copy(c.p);dum.rotation.set(c.r.x*c.l,c.r.y*c.l,c.r.z*c.l);dum.scale.setScalar(c.s*min(1,c.l*4)*ss(1.2,4.2,c.p.distanceTo(cam.position)));dum.updateMatrix();chips.setMatrixAt(n++,dum.matrix)}chips.count=n;if(n)chips.instanceMatrix.needsUpdate=true;
 if(ring.visible){const u=ring.userData;u.t+=dt;const k=u.t/u.T;if(k>=1)ring.visible=false;else{ringU.k.value=k;const R=u.R*(1-Math.pow(1-k,2.6))+.5;ring.scale.set(R*1.15,1+u.R*.16,R);const e=.9;ring.position.set(S.x,ground(S.x,S.z)+.06,S.z+.25);ring.rotation.set(Math.atan((ground(S.x,S.z-e)-ground(S.x,S.z+e))/(2*e))*-1*-1,0,0)}}}
const slideS=Array.from({length:slide.n},()=>[rn(-26,26),Math.pow(Math.random(),2)*9,rn(0,16),rn(0,7),rn(5,11)]);

// thin white streaks of wind-blown snow rushing past the lens
const streakU={t:{value:0},a:{value:0}},streaks=(()=>{const n=46,p=[],b=[],ix=[];for(let i=0;i<n;i++){const a=hash(i,5)*2*PI,R=1.15+hash(i,6)*2.6;for(let k=0;k<4;k++){p.push(cos(a)*R,sin(a)*R*1.25,hash(i,7));b.push(k&1?1:-1,k>>1,.6+hash(i,8)*.8,hash(i,9))}ix.push(i*4,i*4+1,i*4+2,i*4+2,i*4+1,i*4+3)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('b',new THREE.Float32BufferAttribute(b,4));g.setIndex(ix);
 const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:streakU,transparent:true,depthWrite:false,side:THREE.DoubleSide,vertexShader:'attribute vec4 b;uniform float t;varying vec2 q;varying float A;void main(){float f=fract(position.z+t*(.8+.4*b.w));float z=-mix(20.,1.6,f)-b.y*1.7*b.z;vec2 d=normalize(vec2(-position.y,position.x));vec3 v=vec3(position.xy+d*b.x*(.0035+.004*b.w)*(1.+f),z);v.xy+=vec2(sin(position.z*40.+t*3.),cos(position.z*31.+t*2.))*.12;q=vec2(b.x,b.y);A=smoothstep(0.,.25,f)*smoothstep(1.,.8,f)*(.35+.65*b.w);gl_Position=projectionMatrix*vec4(v,1.);}',fragmentShader:'uniform float a;varying vec2 q;varying float A;void main(){gl_FragColor=vec4(vec3(1.6),a*A*(1.-q.x*q.x)*smoothstep(0.,.35,q.y)*smoothstep(1.,.5,q.y));}'}));m.frustumCulled=false;m.renderOrder=8;scene.add(m);return m})();

const banks=(()=>{const g=new THREE.PlaneGeometry(1,1),m=new THREE.ShaderMaterial({uniforms:pU,transparent:true,depthWrite:false,vertexShader:'varying vec2 u;varying float R;void main(){u=uv;R=fract(instanceMatrix[3].x*.013);vec4 c=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);vec3 s=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),1.);vec4 q=viewMatrix*c;q.xy+=position.xy*s.xy;gl_Position=projectionMatrix*q;}',
fragmentShader:'uniform sampler2D m;uniform vec3 sun,amb;uniform vec2 sd;varying vec2 u;varying float R;void main(){vec2 o=vec2(floor(R*2.),floor(fract(R*7.)*2.))*.5;vec4 a=texture2D(m,(u*.96+.02)*.5+o),b=texture2D(m,(vec2(1.-u.x,u.y)*vec2(.8,.9)+.08)*.5+vec2(.5)-o);float d=a.a*.65+b.a*.55;vec2 n=(u-.5)*2.;float l=clamp(dot(n,sd)*.4+.5+(a.r-.45)*1.2,0.,1.);gl_FragColor=vec4(mix(amb*.75+.10,mix(sun,vec3(1.),.3)*1.75,l),smoothstep(.12,.95,d)*.46*smoothstep(0.,.25,u.y));}'}),
 o=new THREE.InstancedMesh(g,m,13);o.frustumCulled=false;o.renderOrder=1;scene.add(o);return o})(),bankS=Array.from({length:13},(_,i)=>[(hash(i,401)-.5)*2.5,520+hash(i,402)*420,-25+hash(i,403)*135,150+hash(i,404)*190,hash(i,405)]);

// ---------- film finish: glow, sun shafts, speed blur, colour ----------
const rt=(o={})=>new THREE.WebGLRenderTarget(2,2,{type:THREE.HalfFloatType,...o}),mainRT=rt({samples:4}),A=rt(),B=rt(),R=rt(),D=rt();
const qs=new THREE.Scene(),qc=new THREE.OrthographicCamera(-1,1,1,-1,0,1),quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));quad.frustumCulled=false;qs.add(quad);
const pass=(n,f)=>new THREE.ShaderMaterial({uniforms:Object.fromEntries(n.split(' ').map(k=>[k,{value:0}])),depthTest:false,depthWrite:false,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 v;'+f});
const bright=pass('s','uniform sampler2D s;void main(){vec3 c=texture2D(s,v).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(min(c*max(l-3.1,0.)/max(l,.001),vec3(6.)),1.);}');
const blur=pass('s d','uniform sampler2D s;uniform vec2 d;void main(){vec3 c=texture2D(s,v).rgb*.227;c+=(texture2D(s,v+d*1.385).rgb+texture2D(s,v-d*1.385).rgb)*.316;c+=(texture2D(s,v+d*3.23).rgb+texture2D(s,v-d*3.23).rgb)*.07;gl_FragColor=vec4(c,1.);}');
const soft=pass('s px','uniform sampler2D s;uniform vec2 px;void main(){vec4 o=vec4(0.);for(int i=0;i<4;i++){vec2 k=vec2(i==0||i==2?-1.:1.,i<2?-1.:1.)*px;vec4 c=texture2D(s,v+k);float w=max(.015,1.-c.a);o+=vec4(min(c.rgb,vec3(6.))*w,w);}gl_FragColor=o*.25;}');
const blur4=pass('s d','uniform sampler2D s;uniform vec2 d;void main(){gl_FragColor=texture2D(s,v)*.227+(texture2D(s,v+d*1.385)+texture2D(s,v-d*1.385))*.316+(texture2D(s,v+d*3.23)+texture2D(s,v-d*3.23))*.07;}');
const rays=pass('s sun','uniform sampler2D s;uniform vec2 sun;void main(){vec2 u=v,d=(sun-v)/16.;u+=d*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));vec3 c=vec3(0.);float w=1.;for(int i=0;i<16;i++){u+=d;c+=texture2D(s,u).rgb*w;w*=.88;}gl_FragColor=vec4(c/8.,1.);}');
const grade=pass('s b r sp px sv t D dq',`uniform sampler2D s,b,r,D;uniform float sp,sv,t,dq;uniform vec2 px;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 q=v-vec2(.5,.42);float e=dot(q,q);vec4 c0=texture2D(s,v);vec3 c=c0.rgb;
float n1=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
// motion blur only near the edges, streaming out from where he is heading
float m=smoothstep(.13,.40,e)*sp;if(m>.02){vec2 d=q*m*.052;for(int i=1;i<6;i++)c+=texture2D(s,v-d*(float(i)+n1-.5)).rgb;c/=6.;}
vec3 n=texture2D(s,v+vec2(px.x,0.)).rgb+texture2D(s,v-vec2(px.x,0.)).rgb+texture2D(s,v+vec2(0.,px.y)).rgb+texture2D(s,v-vec2(0.,px.y)).rgb;
c=max(c*.86,c+(c0.rgb-n*.25)*.30*(1.-m)*c0.a);
vec4 dd=texture2D(D,v);float co=clamp(1.-c0.a,0.,1.);if(dd.a>.0)c=mix(c,dd.rgb/dd.a,smoothstep(.04,.62,co)*.92*dq);
c+=texture2D(b,v).rgb*.35+(sv>.01?texture2D(r,v).rgb*vec3(1.,.86,.66)*.17*sv:vec3(0.));
c=pow(aces(c*.74),vec3(1./2.2));float l=dot(c,vec3(.299,.587,.114));
// icy blue shadows, clean whites, gold only in the warm highlights
float w1=max(0.,c.r-c.b);c=mix(vec3(l),c,1.10+.10*smoothstep(.0,.25,w1));
c+=vec3(-.030,-.002,.040)*smoothstep(.62,.12,l)*smoothstep(.0,.10,l);c+=vec3(.030,.013,-.022)*smoothstep(.45,.75,l)*smoothstep(.98,.80,l);
c=mix(c,vec3(dot(c,vec3(.3333))),smoothstep(.86,1.,l)*.55);
c=mix(c,c*c*(3.-2.*c),.38);c=min(c*1.025,vec3(1.));
vec2 w=v-.5;c*=1.-dot(w,w)*.26;c+=(n1-.5)*.012;gl_FragColor=vec4(c,1.);}`);
const dbs=new THREE.Vector2();
function size(){renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;renderer.getDrawingBufferSize(dbs);mainRT.setSize(dbs.x,dbs.y);for(const t of[A,B,R,D])t.setSize(max(2,dbs.x>>2),max(2,dbs.y>>2));grade.uniforms.px.value=new THREE.Vector2(1/dbs.x,1/dbs.y)}
addEventListener('resize',size);size();
function draw(m,u,o){quad.material=m;for(const k in u)m.uniforms[k].value=u[k];renderer.setRenderTarget(o);renderer.render(qs,qc)}
const sv=V(),d2=new THREE.Vector2(),sunUV=new THREE.Vector2();
let eyeN=-1,eyeZ=-1;
function eyeStep(){const z=floor(-S.z/170);if(eyeN<0){if(z===eyeZ&&eyeZ!==-1)return;eyeZ=z;eyeN=0}
 if(eyeN===0){eyeCam.position.set(S.x,S.y+3.2,S.z);eyeCam.updateMatrixWorld(true);if(eyeCam.coordinateSystem!==renderer.coordinateSystem){eyeCam.coordinateSystem=renderer.coordinateSystem;eyeCam.updateCoordinateSystem();eyeCam.updateMatrixWorld(true)}}
 const sh=renderer.shadowMap.autoUpdate,hid=[rider,mist.p,grain.p,flakes.p,motes,ring,chips,slide.p,shoe,streaks,...tails.map(t=>t.m),...chunks.slice().sort((a,b)=>a.index-b.index).slice(4).flatMap(c=>[...c.trees,c.items])].filter(o=>o.visible);hid.forEach(o=>o.visible=false);renderer.shadowMap.autoUpdate=false;
 eyeRT.texture.generateMipmaps=eyeN===5;renderer.setRenderTarget(eyeRT,eyeN);renderer.render(scene,eyeCam.children[eyeN]);renderer.setRenderTarget(null);renderer.shadowMap.autoUpdate=sh;hid.forEach(o=>o.visible=true);if(++eyeN>5)eyeN=-1}
function render(){if(eyeZ<0)for(let i=0;i<6;i++)eyeStep();else if(Qy.eye&&frameN++%Qy.eye===0)eyeStep();renderer.setRenderTarget(mainRT);renderer.render(scene,cam);draw(bright,{s:mainRT.texture},A);
 if(Qy.dof){draw(soft,{s:mainRT.texture,px:d2.set(1/dbs.x,1/dbs.y)},D);draw(blur4,{s:D.texture,d:d2.set(1/D.width,0)},B);draw(blur4,{s:B.texture,d:d2.set(0,1/D.height)},D)}
 sv.copy(SUN).multiplyScalar(500).add(cam.position).project(cam);const vis=sv.z<1?ss(2.2,.9,max(abs(sv.x),abs(sv.y))):0;
 if(vis>.01)draw(rays,{s:A.texture,sun:sunUV.set(sv.x*.5+.5,sv.y*.5+.5)},R); // skipped whenever the sun is out of frame
 for(let i=1;i<3;i++){draw(blur,{s:A.texture,d:d2.set(i*1.2/A.width,0)},B);draw(blur,{s:B.texture,d:d2.set(0,i*1.2/A.height)},A)}
 draw(grade,{s:mainRT.texture,b:A.texture,r:R.texture,D:D.texture,dq:Qy.dof,sv:vis,t:(performance.now()*.001)%7,sp:state==='play'&&S?clamp((S.v-25)/15,0,1):0},null)}
// Quality tiers. Pixel ratio is capped, and if the game sits under 50 frames a second for 2 seconds it steps down one notch:
// resolution first, then powder and snow density, shadow detail, depth blur and haze layers. After a long smooth stretch it tries one notch up.
let level=0,frameN=0,bad=0,good=0,avg=.0167,lockUp=0;
const TIERS=[{px:1.75,sh:2048,p:1,snow:1,dof:1,mx:.50,eye:4},{px:1.5,sh:2048,p:.8,snow:.75,dof:1,mx:.42,eye:8},{px:1.3,sh:1024,p:.62,snow:.55,dof:1,mx:.34,eye:0},{px:1.1,sh:1024,p:.45,snow:.4,dof:0,mx:.27,eye:0},{px:.9,sh:1024,p:.32,snow:.25,dof:0,mx:.2,eye:0}];
let Qy=TIERS[0];
function setTier(n){level=clamp(n,0,TIERS.length-1);Qy=TIERS[level];ratio=min(devicePixelRatio||1,Qy.px);if(sun.shadow.mapSize.x!==Qy.sh){sun.shadow.mapSize.set(Qy.sh,Qy.sh);sun.shadow.map?.dispose();sun.shadow.map=null}flakes.p.geometry.setDrawRange(0,(760*Qy.snow|0)*6);motes.geometry.setDrawRange(0,(150*Qy.snow|0)*6);banks.count=level>2?6:13;farM.visible=level<4;size()}
function adapt(raw){if(state!=='play'||paused){bad=good=0;return}avg+=(raw-avg)*.06;
 if(avg>.020){good=0;bad+=raw;if(bad>2){bad=0;if(level<TIERS.length-1){setTier(level+1);lockUp++}else if(avg>.030&&avg<.036&&!capped){capped=true;setTier(1)}}}
 else{bad=max(0,bad-raw*2);if(avg<.0175&&level>0&&lockUp<3&&!capped){good+=raw;if(good>25){good=0;setTier(level-1)}}}}
let capped=false; // low-power mode holds phones at 30: lowering quality can't help, so keep it pretty

// ---------- sound ----------
let ac=null,snd=null,muted=false,nRing=0;const mute0={};
function audio(){openSound();if(ac){if(ac.state!=='running')ac.resume().catch(()=>{});return}try{ac=new(window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});snd=buildSound(ac);if(muted)snd.mute(true);if(ac.state!=='running')ac.resume().catch(()=>{})}catch{ac=snd=null}}
// phones can cut the sound off (a call, Siri, silent switch): pick it up again on the next touch
addEventListener('pointerdown',()=>{if(ac&&ac.state!=='running')audio()},true);

// ---------- the ride ----------
let S=null,state='menu',paused=false,popT=0,bodyMode=false,tracker=null,stream=null,ctl={steer:0,crouch:0,brake:0},lastZone=-1;
function pop(t,sub=''){$('pop').textContent=t;if(sub){const e=document.createElement('small');e.textContent=sub;$('pop').append(e)}$('pop').className='on';popT=1.2}
function reset(){S={u:0,z:-6,y:0,vy:0,air:false,big:false,spin:0,sdir:1,st:0,v:17,gap:26,spinT:0,flip:0,flipT:0,g:null,gN:'',gT:0,rail:null,rp:0,rN:'',bs:0,ry:0,mult:1,cT:0,last:'',tricks:0,slash:0,hold:0,hdir:0,chg:0,latv:0,wind:0,buf:0,onR:null,coy:0,sk:0,fk:0,dip:0,wy:0,wx:0,boost:0,fr:.12,fq:0,soft:0,lv:0,ice:0,top:0,rings:0,spins:0,bonus:0,crash:0,safe:0,t:0,shake:0,ramp:null,x:0,land:0,pitch:0,hd:0};
 pend.length=0;chunks.forEach((c,i)=>fill(c,i-1));settle();S.x=cx(S.z);S.y=ground(S.x,S.z);px0=null;clearZ=S.z+30;trackClear(S.z);lastZone=-1}
const score=()=>max(0,floor(-S.z-6+S.bonus));
const camW=V(),camK=V(),_a={x:0,z:0},_b={x:0,z:0};let px0=null,camP=V(),camL=V(),camSnap=true,camRoll=0,camPX=0,camPY=0,camPZ=0;
function start(){audio();reset();camP.set(S.x+.8,S.y+3.7,S.z+10);camL.set(S.x,S.y+1,S.z-2);camPX=S.x;camPY=S.y;camPZ=S.z;popT=0;$('pop').className='';emitA=emitB=0;paused=false;state='play';camSnap=false;ctl.steer=ctl.crouch=ctl.brake=0;fingers.clear();down=null;for(const i of['start','over','menuPanel','calib','gear','boards'])$(i).hidden=true;room=null;$('hud').hidden=$('gapw').hidden=$('pause').hidden=$('hint').hidden=false;hooks.start();hintT=bodyMode?7:9}
function end(){state='over';overT=0;$('over').hidden=false;$('gapw').hidden=$('pause').hidden=$('hint').hidden=true;$('hint').textContent=$('target').textContent='';$('pop').className='';snd?.bury();
 hooks.end({score:score(),dist:max(0,floor(-S.z-6)),rings:S.rings,tricks:S.tricks,spins:S.spins,top:S.top,body:bodyMode})}
let overT=0,hintT=0;
const RAMPV=()=>11.6+S.v*.05;
function jump(v,big){if(S.air||S.crash>0)return;S.air=true;S.big=!!big;S.vy=v;S.spin=S.flip=S.spinT=S.flipT=S.wy=S.wx=S.sk=S.fk=0;S.airT=0;S.g=null;S.gT=0;S.gN='';S.wind=S.buf=0;S.onR=null;if(S.rail){S.rail=null}else{S.rp=0;S.rN=''}snd?.pop(big)}
// one press of jump, wherever he is: off the snow, up a ramp, a hair late off the lip, or a hair early before landing
function hop(w=0){if(S.crash>0)return;
 if(S.air){if(S.coy>0){S.coy=0;S.vy+=2.4+w*.8;S.boost=1;snd?.pop(true);S.lv=-.35;return}if(airLeft()<.20)S.buf=.24;return}
 if(S.rail){jump(9.4+w);return}
 if(S.onR){S.onR.done=1;jump(RAMPV()+1.9+w*.9,1);return}
 jump(8.3+2.7*w,w>.75)}
const iceAt=()=>{const P2=ZLEN*CL,m=((-S.z)%(P2*4)+P2*4)%(P2*4);return max(packAt(S.u,S.z),ss(P2*2+30,P2*2+70,m)*ss(P2*3-5,P2*3-60,m)*ss(17,8,abs(S.u))*ss(.42,.62,vn(S.x*.045,S.z*.03)))};
function crash(m){S.crash=1.15;S.air=false;S.spin=S.flip=S.spinT=S.flipT=0;S.g=S.rail=null;S.rp=0;S.mult=1;S.cT=0;S.v=14;S.gap-=4;S.safe=2.2;S.shake=.6;pop(m);burst(S.x,S.y+.2,S.z,16,6);snd?.crash()}
// ---------- tricks ----------
const GRABS=[['Indy',1,.2,.12,.16,0,.0],['Melon',0,-.2,.12,-.1,0,.12],['Method',0,-.2,.14,.02,.25,.62],['Stalefish',1,-.2,.12,.18,-.1,-.2],['Nose grab',0,0,.16,-.74,.42,0],['Tail grab',1,0,.16,.78,-.42,0],['Mute',0,.2,.12,-.12,.1,-.35]];
let bag=[];
// how long until the board touches down, and whether another turn still fits
const GR=()=>S.big?16:18;
function airLeft(){const h=max(0,S.y-ground(S.x,S.z)),w=S.vy+S.v*SLOPE*.5,g=GR();return(w+sqrt(max(0,w*w+2*g*h)))/g}
// spins and flips have weight: they wind up, carry momentum, and ease off so the landing can be spotted
const WY=9.6,WX=8.0,remY=()=>S.spinT*2*PI-S.spin,remX=()=>S.flipT*2*PI-S.flip,turnLeft=()=>max(abs(remY())/WY,abs(remX())/WX);
const fits=(a,b)=>max((abs(remY())+a*2*PI)/WY,(abs(remX())+b*2*PI)/WX)/1.55+.16<airLeft();
function turn(rem,w,top,dt,left){const need=abs(rem)/max(.07,left-.13),m=max(top,min(need*1.18,top*2.2)),ac=max(46,m*6.5),want=Math.sign(rem)*min(m,sqrt(2*ac*.62*abs(rem)));w+=clamp(want-w,-ac*dt,ac*dt);return abs(rem)<.02&&abs(w)<1.2?0:w}
function spinBy(d){if(S.air){if(!fits(1,0))return;S.spinT+=d;snd?.spin()}else if(S.rail){S.bs=S.bs?0:d;S.rN=S.bs?'Boardslide':'50-50';S.rp+=60;snd?.rail(S.rail.log)}}
function flipBy(d){if(S.air){if(!fits(0,1))return;S.flipT+=d;snd?.spin()}}
function grab(on){if(!on){if(S.g)S.g=null;return}if(!S.air||S.g)return;if(!bag.length)bag=GRABS.map((_,i)=>i).sort(()=>Math.random()-.5);S.g=GRABS[bag.pop()];S.gN=S.g[0];P.gh=S.g[1];P.gt.set(S.g[2],S.g[3],S.g[4])}
function landTrick(clean){const a=abs(Math.round(S.spin/(2*PI))),fl=Math.round(S.flip/(2*PI)),f=abs(fl),nm=[];let p=0;
 if(S.rp>30){nm.push(S.rN);p+=S.rp}
 const sp=a?150*Math.pow(a,1.5):0,fp=f?260*Math.pow(f,1.6):0;
 if(a&&f){nm.push(`${f>1?'Double ':''}${fl<0?'Rodeo':'Misty'} ${a*360}`);p+=(sp+fp)*1.5}else if(f){nm.push(['','','Double ','Triple '][min(3,f)]+(fl>0?'Frontflip':'Backflip'));p+=fp}else if(a){nm.push(''+a*360);p+=sp}
 if(S.gT>.12){nm.push(S.gN);p+=50+S.gT*170}
 if(!nm.length)return 0;const name=nm.join(' + '),rep=name===S.last;if(rep)p*=.5;if(!clean)p*=.4;p=Math.round(p/10)*10;S.last=name;S.tricks++;S.spins+=a;
 const got=p*S.mult;S.bonus+=got;S.top=max(S.top,got);S.gap+=min(5.5,p/110)*(clean?1:.3);pop(name,`+${got.toLocaleString()}${S.mult>1?`  ×${S.mult}`:''}${clean?rep?'  same trick':'':'  sketchy'}`);
 if(clean){S.mult=min(5,S.mult+1);S.cT=7;snd?.win(S.mult)}return p}
const _r={t:0,x:0,y:0},railAt=(o,z)=>{const t=(o.z-z)/(o.z-o.end);_r.t=t;_r.x=lerp(o.A.x,o.B.x,t);_r.y=lerp(o.A.y,o.B.y,t);return _r};const _railOld=(o,z)=>{const t=0;return{t,x:lerp(o.A.x,o.B.x,t),y:lerp(o.A.y,o.B.y,t)}};
function ride(o,now){S.rail=o;S.air=false;S.y=now;if(!(S.rp>30))S.rp=0;S.rp+=40;S.bs=abs(ctl.steer)>.45?Math.sign(ctl.steer):0;S.rN=S.bs?'Boardslide':'50-50';S.g=null;S.spin=S.flip=S.spinT=S.flipT=0;snd?.rail(o.log)}
function step(dt){work();S.t+=dt;const tuck=S.air||S.rail?0:ctl.crouch,brk=!S.air&&!S.rail?ctl.brake:0,mx=min(38,23+S.t*.19)+tuck*5;S.v+=((brk?9:mx)-S.v)*dt*(brk?1.7:S.crash>0?.25:.6);S.crash=max(0,S.crash-dt);S.safe=max(0,S.safe-dt);S.soft=max(0,S.soft-dt);S.sk*=Math.exp(-dt*8.5);S.fk*=Math.exp(-dt*11);S.dip*=Math.exp(-dt*5.5);
 if(S.cT>0&&!S.air&&!S.rail&&(S.cT-=dt)<=0)S.mult=1;
 // the longer a turn is held, the deeper the edge bites
 {const on=!S.air&&!S.rail&&S.crash<=0,d=abs(ctl.steer)>.28?Math.sign(ctl.steer):0;if(d&&d===S.hdir)S.hold+=dt;else{if(on&&S.chg>.3&&!brk){S.v+=1.7*S.chg;S.gap+=.18*S.chg;S.lv=-.25*S.chg}S.hdir=d;S.hold=S.chg=0}
  if(on&&d&&abs(S.st)>.66)S.chg=min(1,S.chg+dt*1.5);if(on)S.v-=S.v*dt*.075*ss(.72,1,abs(S.st))}
 if(ctl.steer*S.st<-.42&&!S.air&&S.slash<.05){S.slash=.4;if(S.fr>.25){const q=S.fr*.22;S.fr-=q;shed(q)}}S.slash=max(0,S.slash-dt);
 {const deep=.70+.30*ss(0,.65,S.hold),to=ctl.steer*(S.air?1:deep)*(S.crash>0?.2:1),back=abs(to)<abs(S.st)||to*S.st<0;S.st+=(to-S.st)*min(1,dt*(S.air?2.6:(back?10:9)*(1-S.ice*.38)))}
 const pz=S.z;S.latv+=(S.st*(S.air?4.5:12+S.v*.13)*(brk?.4:1)-S.latv)*min(1,dt*(S.air?4:16-10.5*S.ice));const lat=S.latv;S.z-=S.v*dt;S.u=clamp(S.u+lat*dt,-HALF+.6,HALF-.6);if(abs(S.u)>=HALF-.61){S.st*=.8;S.latv*=.6}
 S.x=cx(S.z)+S.u;let g=ground(S.x,S.z);
 if(S.rail){const o=S.rail,q=railAt(o,S.z);S.x=q.x;S.u=q.x-cx(S.z);S.y+=(q.y-S.y)*min(1,dt*22);S.rp+=S.v*dt*(S.bs?9:6);S.st*=.9;
  if(Math.random()<dt*60)emit(grain,S.x,q.y+.04,S.z+rn(-.3,.3),rn(-1.5,1.5),rn(.5,2.5),-S.v*.8,rn(.2,.5),rn(.012,.03),0,1);
  if(q.t>=1){S.rail=null;S.air=true;S.big=false;S.vy=3.4;S.coy=.13;S.spin=S.flip=S.spinT=S.flipT=S.wy=S.wx=0;S.airT=0;S.gT=0;S.gN='';S.y=q.y}}
 else if(S.air){const py=S.y;S.airT+=dt;S.vy-=GR()*dt;S.y+=S.vy*dt-S.v*SLOPE*dt*.5;
  {const L=airLeft(),tk=S.g?1.13:1;S.wy=turn(remY(),S.wy,WY*tk,dt,L);S.wx=turn(remX(),S.wx,WX*tk,dt,L);let a=S.wy*dt,b=S.wx*dt;const ry=remY(),rx=remX();if(a*ry>0&&abs(a)>abs(ry)){a=ry;S.wy=0}if(b*rx>0&&abs(b)>abs(rx)){b=rx;S.wx=0}S.spin+=a;S.flip+=b;S.coy=max(0,S.coy-dt);S.buf=max(0,S.buf-dt)}
  if(S.g&&airLeft()<.24)S.g=null; // he lets go of the board by himself before landing
  if(S.g&&P.grab>.6)S.gT+=dt;
  if(S.vy<4)for(const c of chunks)for(const o of c.objs)if(o.t==='rail'&&S.z<o.z&&S.z>o.end){const q=railAt(o,S.z);if(abs(q.x-S.x)<1.35&&py>=q.y-.35&&S.y<=q.y+.1){const off=max(abs(S.spinT*2*PI-S.spin),abs(S.flipT*2*PI-S.flip));if(off<2.2){const k=S.rp;S.rp=0;landTrick(off<1.2);S.rp=k;ride(o,q.y)}break}}
  if(S.air&&S.y<=g){S.y=g;S.air=false;const off=max(abs(S.spinT*2*PI-S.spin),abs(S.flipT*2*PI-S.flip)),hold=false;
   if(off>2.3)crash(S.flipT?'Under-rotated':'Wipeout');else{const ry=remY(),rx=remX(),clean=off<.95;S.sk=-clamp(ry,-1.6,1.6);S.fk=clamp(rx,-.9,.9);if(off>.12&&off<.95)P.wob=max(P.wob,.45*off);S.soft=.8;S.lv=S.big?1:.5;S.land=1;{const dn=clamp((-S.vy-S.v*SLOPE*.5+S.v*.12-5)/11,0,1);snd?.land(clamp(dn,S.big?.35:.08,1),iceAt());S.big||dn>.55?impact(S.x,g+.05,S.z,clamp(dn,.25,1)):burst(S.x,g+.05,S.z,8,4);S.shake=max(S.shake,.10+dn*.42);if(S.fr>.05&&(S.big||dn>.5)){const q=S.fr*(.35+.35*dn);S.fr-=q;shed(q)}}{const dn=clamp((-S.vy-S.v*SLOPE*.5+S.v*.12-5)/11,0,1),tr=S.spinT||S.flipT||S.gT>.12;S.dip=max(S.dip,.12+.42*dn);if(clean)S.v+=tr?1.6+1.2*dn:.5+.9*dn}landTrick(clean);if(!clean){S.v*=.93;P.wob=1}S.spin=S.flip=S.spinT=S.flipT=S.wy=S.wx=0;S.rp=0;S.big=false;S.g=null;S.coy=0;if(S.buf>0){S.buf=0;S.y+=.02;jump(9.3)}}}}
 else{let y=g;S.onR=null;
  for(const c of chunks)for(const o of c.objs){if(o.t==='ramp'&&abs(o.u-S.u)<RW+.2){const t=(o.z-S.z)/RL;if(t>0&&t<.93)y=max(g,lerp(o.g0,o.g1,t)+rampH(t/.93)+.03),S.onR=o;else if(t>=.93&&(o.z-pz)/RL<.93&&!o.done){o.done=1;S.y=g+RH;{const w=S.wind;jump(RAMPV()+w*2.2,1);S.coy=w>.1?0:.13}break}}
   else if(o.t==='rail'&&S.z<o.z&&S.z>o.end&&S.crash<=0){const q=railAt(o,S.z),d=abs(q.x-S.x);if(pz>=o.z&&d<.95){S.y=q.y-.3;ride(o,S.y);break}else if(d<.55){S.y=q.y-.25;ride(o,S.y);break}}}
  if(!S.air&&!S.rail)S.y=y;
  if(!S.air&&!S.rail&&S.crash<=0){const q=Math.sign(S.st)||1,n=S.v/27,e=min(1.6,S.st*S.st+S.slash*1.4+brk*.55)*(1-S.ice*.62);if(S.ice>.3&&abs(S.st)>.3&&Math.random()<dt*70*S.ice)emit(grain,S.x,S.y+.05,S.z+rn(-.6,.5),-q*rn(2,9),rn(1,4.5),-S.v*rn(.6,.95),rn(.25,.6),rn(.015,.045),0,1);
   if(trailLook){trE+=dt*(24+30*e);while(trE>1){trE--;trailPuff(S.x,S.y,S.z+.7,1,-S.v*.62)}}
   emitA+=dt*(9+e*78)*n;while(emitA>1){emitA--;plume(S.x-q*.14,S.y+.03,S.z+(brk?-.7:.85-.45*min(1,e)),1,(e<.08?rn(-.9,.9):-q*(.6+6.2*e))*(brk?.4:1),.45+4.6*e,brk?1.12:.55+.18*e,.26+1.2*e,min(.95,.30+e*.9))}}}
 // powder sticks to the board and boots a little at a time
 if(!S.air&&!S.rail&&S.crash<=0)S.fr=min(1,S.fr+dt*(.022+.075*min(1,S.st*S.st+S.slash))*(1-S.ice*.8));
 // tracks in the snow
 trackClear(S.z);if(!S.air&&!S.rail&&S.crash<=0){const b=px0===_a?_b:_a,e=abs(S.st);b.x=S.x;b.z=S.z;if(px0)trackStamp(px0,b,brk?1.15:lerp(.50,.44,e),lerp(.62,1,min(1,e*1.3+brk))*(1-S.ice*.68),-Math.sign(S.st)*min(1,e*1.4));px0=b}else px0=null;
 // brushing past a tree at speed shakes the snow out of it
 for(const c of chunks)for(const o of c.tl){if(!(o[1]<=pz&&o[1]>S.z)||abs(o[0]-S.x)>4.2||S.v<19)continue;snd?.whoosh((o[0]-S.x)/3.4,clamp(S.v/36,0,1)*(1.1-abs(o[0]-S.x)/5));const w=o[2],hy=ground(o[0],o[1]);WU.shk.value.set(o[0],o[1],0,1);for(let k=0;k<9;k++){const h=rn(1.2,6)*w,R=(1-h/(7.5*w))*1.7*w,a=rn(0,7);emit(mist,o[0]+cos(a)*R,hy+h,o[1]+sin(a)*R,rn(-.5,.5),rn(-1.6,-.4),rn(-5,-1),rn(.8,1.6),rn(.25,.5),rn(.8,1.5),.62);for(let q=0;q<3;q++)emit(grain,o[0]+cos(a)*R,hy+h,o[1]+sin(a)*R,rn(-.8,.8),rn(-1,0),rn(-4,0),rn(.7,1.4),rn(.012,.04),0,1)}}
 for(const c of chunks){for(const o of c.objs){
   if(o.t==='ball'&&S.z-o.z<64&&S.z-o.z>-6){o.u+=o.d*o.v*dt;const X=cx(o.z)+o.u;o.m.position.set(X,ground(X,o.z)+o.q*.8,o.z);o.m.rotation.z-=o.d*o.v*dt/o.q;if(S.z-o.z<45&&Math.random()<dt*22)emit(mist,X,o.m.position.y-o.q*.6,o.z,-o.d*rn(0,2),rn(.4,1.6),rn(-.5,.5),rn(.5,1),.4,rn(1,1.8),.7)}
   if(o.done||o.t==='ramp'||o.t==='rail')continue;if(!(o.z<=pz+.5&&o.z>=S.z-.5))continue;const hi=S.y-ground(cx(o.z)+o.u,o.z),dx=abs(o.u-S.u);
   if(o.t==='ring'){if(dx<1.35&&abs(hi+.9-o.y)<1.9){o.done=1;o.c.rings.setMatrixAt(o.k,ZERO);o.c.rings.instanceMatrix.needsUpdate=true;S.rings++;S.bonus+=25*S.mult;S.gap+=.12;snd?.ring(nRing++)}}
   else if(dx<o.r+.3&&hi<o.h&&!S.rail){if(!S.safe&&S.soft<=0){o.done=1;crash(o.t==='ball'?'Flattened':'Crunch')}}else if(dx<o.r+1.2&&!S.safe){o.done=1;S.bonus+=30*S.mult;S.gap+=.5;pop('Close one',`+${30*S.mult}`);snd?.near()}}
  if(-(c.index+1)*CL>S.z+16)fill(c,c.index+NC)}
 // the avalanche speeds up all run long: tricks, tucking and close calls are what keep you ahead
 S.gap=min(30,S.gap+(S.v-mx)*dt*.10+tuck*dt*.42-dt*min(1.8,.12+S.t*.0122));if(S.gap<=0)end();
 const zn=zoneOf(floor((-S.z+6)/CL));if(zn!==lastZone){if(lastZone>=0)pop(ZN[zn]);lastZone=zn}}
let trE=0,room=null,emitA=0,emitB=0;

// ---------- frame ----------
let hudA=-1,hudB=-1,hudM=-1,last=performance.now(),bodyCd=0;const qA=new THREE.Quaternion(),qB=new THREE.Quaternion(),qC=new THREE.Quaternion(),AX=V(1,0,0),AY=V(0,1,0),shoe=new THREE.Mesh(flatG,aoM.clone());shoe.material.onBeforeCompile=()=>{};shoe.material.customProgramCacheKey=()=>'shoe';shoe.renderOrder=3;scene.add(shoe);
function frame(now){const raw=(now-last)/1000;let dt=min(.034,max(0,raw));last=now;if(raw<.25&&!T.off)adapt(raw);
 readBody();
 const play=state==='play'&&!paused;if(play&&S.big&&S.vy>-6&&S.airT>.06)dt*=.76; // a beat of slow motion off the kickers
 if(paused&&state==='play')dt=0;
 if(play){if(!S.air&&!S.rail&&((down&&!down.moved&&!down.air&&now-down.t>70)||keys.has('Space')||keys.has('ArrowUp')||keys.has('KeyW')))S.wind=min(1,S.wind+dt*3.4);else S.wind=max(0,S.wind-dt*8);
  if(S.air&&S.airT>.1){ // keep holding a direction and the rotation keeps building
   const d=down&&down.sw&&down.dx!==undefined&&now-down.sw0>250?[down.dx,down.dy]:keys.size?[(keys.has('ArrowRight')||keys.has('KeyD')?1:0)-(keys.has('ArrowLeft')||keys.has('KeyA')?1:0),(keys.has('ArrowUp')||keys.has('KeyW')?1:0)-(keys.has('ArrowDown')||keys.has('KeyS')?1:0)]:null;
   if(d&&turnLeft()<.26){if(d[0]&&S.spinT)spinBy(d[0]);if(d[1]&&S.flipT)flipBy(d[1])}}
  if(bodyMode&&S.air&&S.airT>.1){bodyCd-=dt;if(abs(ctl.steer)>.45&&bodyCd<=0){spinBy(Math.sign(ctl.steer));bodyCd=.55}if(ctl.crouch>.95&&!S.flipT)flipBy(-1);grab(ctl.crouch>.35&&S.airT<1.25)}
  if(S.air&&down&&down.air&&!down.sw&&performance.now()-down.t>120)grab(true);step(dt)}
 else if(state==='over'){overT+=dt;S.gap=max(-20,S.gap-dt*16);if(S.v>.1){S.v*=Math.exp(-dt*2.5);S.z-=S.v*dt;S.x=cx(S.z)+S.u;S.y=ground(S.x,S.z);S.st*=.95}}
 if(play){if(hintT>0){hintT-=dt;$('hint').textContent=bodyMode?(hintT>4.5?'Lean your whole body to steer':hintT>2?'Crouch for speed, pop up to jump':'In the air: lean to spin, duck to grab'):S.air||S.rail?(S.rail?'Swipe to boardslide, tap to jump off':'Swipe to spin or flip, hold to grab'):(hintT>6?'Drag left or right to carve':hintT>3?'Tap to jump. In the air, swipe for tricks':'Tricks keep you ahead of the avalanche')}else $('hint').textContent=''}
 // rider
 const yaw=Math.atan(dcx(S.z)),e=1.2,gx=(ground(S.x+e,S.z)-ground(S.x-e,S.z))/(2*e),gz=(ground(S.x,S.z+e)-ground(S.x,S.z-e))/(2*e);
 let pit=-Math.atan(gz);if(!S.air)for(const c of chunks)for(const o of c.objs)if(o.t==='ramp'&&abs(o.u-S.u)<RW){const t=(o.z-S.z)/RL;if(t>.02&&t<.93)pit+=.62*t}
 S.pitch+=((S.air?-.08+clamp(S.vy*.028,-.32,.38):pit)-S.pitch)*min(1,dt*16);S.land=max(0,S.land-dt*2.6);
 const hdT=-Math.atan2(S.latv*.55+S.st*6.5,max(12,S.v))*1.35;S.hd+=(hdT-S.hd)*min(1,dt*9);
 rider.position.set(S.x,S.y+(S.air||S.rail?0:.015+.07*mog(S.z)),S.z);const bk=ctl.brake&&!S.air&&!S.rail&&play?1:0;S.ry+=((S.rail?S.bs*PI/2:bk*1.25)-S.ry)*min(1,dt*12);
 qA.setFromAxisAngle(AY,state==='menu'?-yaw:yaw);qB.setFromAxisAngle(AX,S.pitch-S.flip+S.fk);qC.setFromAxisAngle(AY,S.hd-S.spin+S.ry-S.sk);rider.quaternion.copy(qA).multiply(qB).multiply(qC);if(S.flip){a1.set(0,.95,0).applyQuaternion(rider.quaternion);rider.position.y+=.95-a1.y;rider.position.x-=a1.x;rider.position.z-=a1.z}
 {const h=S.y-ground(S.x,S.z);shoe.position.set(S.x,S.y-h+.05,S.z);shoe.rotation.order='YXZ';shoe.rotation.set(-Math.atan(gz),yaw+S.hd+S.ry,Math.atan(gx));shoe.scale.set(1.5+h*.4,1,2.5+h*.4);shoe.material.opacity=.7/(1+h*1.4)}
 const cr=S.crash>0?S.crash/1.15:0;
 rig.rotation.order='ZXY';rig.rotation.z=(S.air?-P.lean*.2:-P.lean*(.74+.20*ss(.1,.8,S.hold))+Math.atan(gx)*.7)+(cr?sin(cr*PI)*1.25*(S.st<0?-1:1):0);rig.rotation.x=cr?-sin(cr*PI*2)*.5:0;rig.position.y=cr?sin(cr*PI)*.35:0;if(S.g||P.grab>.02){const q=S.g||P.lg;if(q){P.lg=q;rig.rotation.x+=q[5]*P.grab;rig.rotation.z+=q[6]*P.grab}}if(bk)rig.rotation.z+=.32;
 const kc=min(1,dt*9),wantC=S.air?(S.g?1.12:abs(S.flipT*2*PI-S.flip)>.4?1.0:abs(S.spinT*2*PI-S.spin)>.4?.7:S.big?.55:.45):S.rail?.55:max(ctl.crouch*1,S.wind*.92,bk*.75,.2+abs(S.st)*(.42+.22*ss(.1,.8,S.hold)),S.land*.95);// legs and lean behave like springs, so he sinks into landings and swings through turns
 {const h=dt/2;for(let i=0;i<2;i++){P.cv+=((wantC-P.crouch)*190-P.cv*19)*h;P.crouch=clamp(P.crouch+P.cv*h,.02,1.2);P.lv+=((S.st-P.lean)*120-P.lv*15)*h;P.lean+=P.lv*h;P.av+=((-P.lv*.10-(S.air?0:S.st*.25))-P.ax)*90*h-P.av*8*h;P.ax=clamp(P.ax+P.av*h,-1,1)}if(S.lv){P.cv+=S.lv*9;S.lv=0}P.wob=max(0,P.wob-dt*1.4)}
 P.air+=((S.air?1:0)-P.air)*kc;P.twist+=((S.air?clamp(S.spinT*2*PI-S.spin,-1,1)*.6:S.rail?-S.bs*.7:S.st*.35)-P.twist)*kc;P.grab+=((S.g&&S.air?1:0)-P.grab)*min(1,dt*(S.g?9:6.5));
 rider.visible=!(S.safe>0&&S.crash<=0&&floor(now/80)%2);for(const t of tails)t.m.visible=rider.visible&&!t.off;
 pose(now,dt);snowU.rid.value.set(S.x,S.y,S.z);
 // camera
 S.shake=max(0,S.shake-dt*.9);S.ice+=((play&&!S.air&&!S.rail?iceAt():0)-S.ice)*min(1,dt*6);const near=max(0,1-S.gap/16),sh=(S.shake*.42+near*.05+S.ice*.030*min(1,S.v/25))*(play?1:0),spd=clamp((S.v-16)/22,0,1),por=innerHeight>innerWidth;
 const want=camW.set(0,0,0),look=camK.set(0,0,0);{const d=S.x-camPX,dz=S.z-camPZ,dy=S.y-camPY;camPX=S.x;camPZ=S.z;camPY=S.y;if(abs(d)<3&&state!=='menu'){camP.x+=d*.86;camL.x+=d*.86;if(S.t<1.6){camP.z+=dz;camL.z+=dz;camP.y+=dy*.9;camL.y+=dy*.9}}}
 if(state==='menu'&&room){const side=room==='snowtrail',a=side?1.42:room==='snowboard'?1.05+sin(now*.0005)*.5:now*.00055,R=(side?5.8:5)*(por?1:.8);want.set(S.x+sin(a)*R,S.y+(room==='snowboard'?2.6:1.5),S.z-cos(a)*R);want.y=max(want.y,ground(want.x,want.z)+.6);look.set(S.x,S.y-(por?(room==='snowboard'?.45:.3):.1),S.z+(side?.3:0));if(trailLook&&Math.random()<dt*90)trailPuff(S.x,S.y,S.z+.8,2,2.6)}
 else if(state==='menu'){const a=now*.00012,k=sin(a)*.5;want.set(S.x+3.1+k*.6,S.y+1.15,S.z-2.7+k);want.y=max(want.y,ground(want.x,want.z)+.7);look.set(S.x+(por?0:-.9),S.y+(por?.62:.95),S.z)}
 else{ // high enough to look over his head and down the run
  const gy=ground(S.x,S.z),by=gy+(S.y-gy)*.72,back=(por?6.1:5.9)+spd*.8+(S.air?.8:0),b=yaw*.75,X=S.x-S.st*(por?.2:.5);want.set(X+sin(b)*back,by+SLOPE*back+(por?3.25:2.75)+spd*.25,S.z+cos(b)*back);want.y=max(want.y,ground(want.x,want.z)+1.5);
  if(S.air&&S.big)want.x+=1.1;const f=17;look.set(lerp(S.x,cx(S.z-f)+S.u*.8,por?.38:.7)+S.st*(por?.5:1.1),by-SLOPE*f+(por?1.45:1.3),S.z-f)}
 if(state==='menu'||camSnap){camP.copy(want);camL.copy(look)}else{const k=1-Math.exp(-dt*(S.t<1.4?3.2:9));camP.x+=(want.x-camP.x)*k;camP.y+=(want.y-camP.y)*(1-Math.exp(-dt*(S.t<1.4?3.2:7)));camP.z=lerp(camP.z,want.z,S.t<1.6?max(k,ss(.7,1.6,S.t)):1);camL.lerp(look,1-Math.exp(-dt*11));if(S.t>=1.6)camL.z=look.z;else camL.lerp(look,ss(1,1.6,S.t))}
 cam.position.copy(camP);cam.position.y-=S.dip*.55;{const q=now*.001,a=sin(q*47)*.6+sin(q*71+2)*.4,b=sin(q*53+1)*.55+sin(q*83)*.45;cam.position.x+=a*sh*.6;cam.position.y+=b*sh;cam.lookAt(camL);cam.rotateZ(sin(q*39)*sh*.05);cam.rotateX(sin(q*61)*sh*.03)}camRoll+=((state==='play'?-S.st*.085:0)-camRoll)*min(1,dt*5);cam.rotateZ(camRoll);
 const fov=state==='menu'?(por?46:36):(por?66:54)+spd*10;if(abs(cam.fov-fov)>.05){cam.fov+=(fov-cam.fov)*(state==='menu'?1:min(1,dt*4+.02));cam.updateProjectionMatrix()}
 pU.mx.value=dbs.y*Qy.mx;d2.set(SUN.dot(a1.setFromMatrixColumn(cam.matrixWorld,0)),SUN.dot(a1.setFromMatrixColumn(cam.matrixWorld,1))).normalize();pU.sd.value.copy(d2);
 pU.sc.value=dbs.y/(2*Math.tan(cam.fov*PI/360));
 // only draw fine detail where it can be seen
 for(const c of chunks){const d=S.z+c.index*CL,n=d<44&&d>-75,m=d<165,O=clamp(floor(d/CL)+3,0,30);c.trees.forEach((o,k)=>{o.geometry=TREES[k][d<=4&&d>-58?0:d<62&&d>-58?2:3];o.renderOrder=O});c.land.renderOrder=O;c.trunk.renderOrder=O;for(const o of c.trees)o.castShadow=n;for(const o of c.rocks)o.castShadow=n;c.ice.castShadow=n;c.trunk.castShadow=n;for(const o of c.ext){o.castShadow=n;o.visible=d>-75&&d<460}c.bam.castShadow=n;c.bam.visible=c.dis.visible=d>-75&&d<330;c.trunk.visible=c.drift.visible=m;c.ao.visible=d<200;const vis=d>-75;c.far.visible=vis;for(const o of c.trees)o.visible=vis;c.items.visible=d<400}
 a1.set(S.x,S.y+1.5,S.z).applyMatrix4(cam.matrixWorldInverse);pU.rs.value.z=-a1.z;a1.applyMatrix4(cam.projectionMatrix);pU.rs.value.set(a1.x,a1.y,pU.rs.value.z,cam.aspect*1.6);
 WU.wT.value=(now*.001)%1000;WU.wS.value=lerp(.12,1,spd)+(S.air?.25:0);WU.shk.value.w=max(0,WU.shk.value.w-dt*1.3);streakU.t.value=(streakU.t.value+dt*(.5+spd*1.1))%1000;streakU.a.value+=((play?ss(.30,.95,spd)*.42+(S.air&&S.big?.12:0):0)-streakU.a.value)*min(1,dt*3);streaks.visible=streakU.a.value>.01;if(streaks.visible){streaks.position.copy(cam.position);streaks.quaternion.copy(cam.quaternion)}
 FR.fr.value+=(S.fr-FR.fr.value)*min(1,dt*7);heaps.forEach((m,i)=>{const k=clamp(FR.fr.value*1.5-.25-i*.10,0,1),[a,b]=m.userData;m.visible=k>.03;m.scale.set(a*(.6+.4*k),0.11*k,b*(.6+.4*k))});
 // weather: wind swings slowly round, clouds drift, shade slides over the slopes
 {const q=now*.001;wxU.t.value=q%4000;wxU.w.value.set(3.2+sin(q*.11)*1.4,-2.1,1.6+sin(q*.07)*1.2);wxU.cp.value.copy(cam.position);wxU.rp.value.set(S.x,S.y,S.z);wxU.cv.value.set(play?dcx(S.z)*-S.v+S.st*10:0,play?-S.v*SLOPE:0,play?-S.v:0);wxU.asp.value=cam.aspect;wxU.am.value=[.75,.6,1,.7][zoneOf(floor(-S.z/CL))];
  CLD.cT.value.set((q*.0105)%1,(q*.0042)%1);CLD.cA.value=lerp(CLD.cA.value,state==='menu'?.25:1,min(1,dt*.8));
  for(let i=0;i<bankS.length;i++){const[a,R,h,w,p]=bankS[i],t=a+((q*.0035+p)%1-.5)*.5;dum.position.set(cam.position.x+sin(t)*R,cam.position.y+h-R*.07,cam.position.z-cos(t)*R);dum.rotation.set(0,0,0);dum.scale.set(w*1.7,w*.55,1);dum.updateMatrix();banks.setMatrixAt(i,dum.matrix)}banks.instanceMatrix.needsUpdate=true}
 // sun and shadow follow the rider
 zoneLight(-S.z);const fz=S.z-9,q=.05;sun.target.position.set(Math.round(S.x/q)*q,ground(S.x,fz),Math.round(fz/q)*q);sun.position.copy(sun.target.position).addScaledVector(SUN,150);
 sky.position.copy(cam.position);peaks.position.set(cam.position.x*.96,cam.position.y,cam.position.z*.985);skyU.t.value=now*.001;
 if(dt){run(mist,dt,1.6,1.7,swirl);chipStep(dt);run(grain,dt,9,.5);
  slide.p.visible=state!=='menu';const back=state==='over'?S.gap-4:max(1.2,S.gap*.75)+3.5;for(let i=0;i<slide.n;i++){const[a,h,d,ph,s]=slideS[i],z=S.z+back+d*(state==='over'?1.2:1),x=S.x+a+sin(now*.003+ph)*1.6,side=state==='play'?clamp((abs(a)-4)/8,0,1)*near*13:0,zz=z-side;slide.a.setXYZ(i,x,ground(x,zz)+h*(.5+near*.5)+abs(sin(now*.005+ph))*1.3+.6,zz);slide.b.setXYZW(i,s,.9,.86+.12*sin(now*.002+ph),ph*7)}slide.a.needsUpdate=slide.b.needsUpdate=true}
 if(play){hooks.tick(score());{const a=score(),b=floor(-S.z-6);if(a!==hudA)$('pts').textContent=(hudA=a).toLocaleString();if(b!==hudB)$('dist').textContent=(hudB=b).toLocaleString()+' m'}if(S.mult!==hudM){hudM=S.mult;$('combo').hidden=hudM<2;$('cx').textContent='×'+hudM}$('cb').style.transform=`scaleX(${clamp(S.cT/7,0,1)})`;const k=clamp(S.gap/30,0,1);$('fill').style.transform=`scaleX(${k})`;$('fill').style.background=k>.5?'#fff':k>.27?'#ffc233':'#ff4a2a';$('gapt').textContent=k>.5?'Avalanche':k>.27?'Avalanche closing in':'Go go go!'}
 $('white').style.opacity=state==='play'?near*near*.75:state==='over'?min(.35,overT*.4):0;
 if(popT>0&&(popT-=min(.034,raw))<=0)$('pop').className='';
 if(snd&&ac.state==='running'){const w=(S.spin-(S.sp0||0))/max(dt,.004),f=(S.flip-(S.fl0||0))/max(dt,.004);S.sp0=S.spin;S.fl0=S.flip;
  snd.update({on:play,v:S.v,lean:min(1,abs(S.st)+S.slash*.6),side:-S.st,brake:ctl.brake&&!S.air?1:0,ice:S.ice,bump:play?mog(S.z):0,air:S.air||S.crash>.3,rail:!!S.rail,log:!!S.rail?.log,spin:Math.hypot(w,f),ang:S.spin+S.flip,near},min(.1,max(0,raw)))}
 ribbon(dt,now*.001,state==='menu'&&room==='snowtrail');
 if(!T.off)render()}

// ---------- touch and keys ----------
let down=null;const fingers=new Set();
const cv=$('c'),keys=new Set();
cv.addEventListener('pointerdown',e=>{if(state!=='play'||paused)return;try{cv.setPointerCapture(e.pointerId)}catch{}fingers.add(e.pointerId);if(fingers.size>1){ctl.brake=1;return}const t=performance.now();down={id:e.pointerId,x:e.clientX,y:e.clientY,t,moved:false,air:S.air,rail:!!S.rail,ax:e.clientX,ay:e.clientY,at:t,cd:0};if(S.air&&(S.coy>0||airLeft()<.20)){hop();down.sw=true}});
cv.addEventListener('pointermove',e=>{if(!down||e.pointerId!==down.id||state!=='play'||paused)return;const t=performance.now(),X=e.clientX,Y=e.clientY;
 if(S.air||S.rail){ // flicks in the air: sideways spins, up or down flips, corners do both
  if(t-down.at>190){down.ax=X;down.ay=Y;down.at=t}const dx=X-down.ax,dy=Y-down.ay,a=abs(dx),b=abs(dy);if(Math.hypot(dx,dy)>14)down.moved=true;
  if(Math.hypot(dx,dy)>38&&t>down.cd&&(S.rail||S.airT>.05)){down.cd=t+270;down.ax=X;down.ay=Y;down.at=t;down.sw=true;down.sw0=t;grab(false);down.dx=a>b*.62?Math.sign(dx):0;down.dy=b>a*.62?(dy<0?1:-1):0;if(down.dx)spinBy(down.dx);if(down.dy&&S.air)flipBy(down.dy)}
  if(!down.air&&!down.sw)ctl.steer=clamp((X-down.x)/min(110,innerWidth*.2),-1,1);return}
 if(down.air||down.rail){down.air=down.rail=false;down.x=X;down.y=Y;down.moved=true}
 if(bodyMode)return;const R=min(100,innerWidth*.19),dx=X-down.x,dy=Y-down.y;if(Math.hypot(dx,dy)>12)down.moved=true;if(!down.moved)return;ctl.steer=clamp(dx/R,-1,1);if(dx>R)down.x=X-R;if(dx<-R)down.x=X+R;ctl.crouch=clamp((dy-30)/70,0,1);if(dy<-60&&!down.fl){down.fl=1;hop(.35)}});
const up=(c,e)=>{fingers.delete(e.pointerId);if(fingers.size<2)ctl.brake=0;if(!down||e.pointerId!==down.id)return;if(!c&&!down.moved&&!down.air&&state==='play'&&!paused&&!S.air)hop(S.wind);grab(false);down=null;if(!bodyMode)ctl.steer=ctl.crouch=0};
cv.addEventListener('pointerup',e=>up(0,e));cv.addEventListener('pointercancel',e=>up(1,e));
const ks=()=>{if(bodyMode)return;const k=(...a)=>a.some(c=>keys.has(c))?1:0;ctl.steer=k('ArrowRight','KeyD')-k('ArrowLeft','KeyA');ctl.crouch=S?.air?0:k('ArrowDown','KeyS');ctl.brake=k('ShiftLeft','ShiftRight')};
addEventListener('keydown',e=>{if(!/^(Arrow|Space|Shift|Key[ADSWG])/.test(e.code)||e.target.tagName==='BUTTON'&&e.code==='Space'||state!=='play')return;e.preventDefault();if(e.repeat)return;keys.add(e.code);const c=e.code;
 if(S.air||S.rail){if(/Left$|KeyA/.test(c)&&!/Shift/.test(c))spinBy(-1);if(/ArrowRight|KeyD/.test(c))spinBy(1);if(/ArrowUp|KeyW/.test(c))flipBy(1);if(/ArrowDown|KeyS/.test(c))flipBy(-1);if(/KeyG|Space/.test(c)){if(S.rail)hop();else if(S.coy>0||airLeft()<.2)hop();else grab(true)}}
 ks()});
addEventListener('keyup',e=>{keys.delete(e.code);if(/KeyG|Space/.test(e.code))grab(false);if(/Space|ArrowUp|KeyW/.test(e.code)&&state==='play'&&!paused&&!S.air&&S.wind>0)hop(S.wind);ks()});
function pause(v){if(state!=='play'||paused===v)return;paused=v;$('menuPanel').hidden=!v;$('recal').hidden=!bodyMode;$('gapw').hidden=$('hint').hidden=v;down=null}
$('how').onclick=()=>{audio();$('tricks').hidden=false;$('start').hidden=true};$('howX').onclick=()=>{$('tricks').hidden=true;$('start').hidden=false};
function toMenu(){state='menu';paused=false;reset();setMenuSpot();for(const i of['over','menuPanel','hud','gapw','calib'])$(i).hidden=true;$('start').hidden=false;$('hint').textContent=$('target').textContent='';stopCam();hooks.menu()}
function setMenuSpot(){S.z=-24;S.x=cx(S.z);S.y=ground(S.x,S.z);P.crouch=.35;S.st=.12}
$('go').onclick=()=>{bodyMode=false;start()};$('again').onclick=$('restart').onclick=start;$('menu').onclick=$('quit').onclick=toMenu;$('pause').onclick=()=>pause(true);$('resume').onclick=()=>pause(false);
$('mute').onclick=()=>{muted=!muted;audio();snd?.mute(muted);$('waves').style.display=muted?'none':''};
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause(true);ac?.suspend();closeSound()}else if(ac){openSound();ac.resume().catch(()=>{})}});

// ---------- Camera Mode ----------
function stopCam(){stream?.getTracks().forEach(t=>t.stop());stream=null;tracker?.stop();tracker=null;bodyMode=false;setup=null;$('cam').hidden=$('calib').hidden=true}
let setup=null;
const guide=on=>{$('spot').hidden=!on;$('live').hidden=on;$('calGo').hidden=!on};
$('camGo').onclick=()=>{audio();$('start').hidden=true;$('calib').hidden=false;guide(true);$('calNote').textContent=''};
$('calX').onclick=()=>{stopCam();toMenu()};
$('calGo').onclick=async()=>{audio();$('calNote').textContent='Asking for your camera…';
 try{if(!navigator.mediaDevices?.getUserMedia)throw{name:'NotAllowedError'};const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:30}}});if($('calib').hidden){s.getTracks().forEach(t=>t.stop());return}stream=s}
 catch(e){$('calNote').textContent=e?.name==='NotFoundError'?'No camera found on this device.':"The camera isn't available here. Open this page in Safari or Chrome and tap Allow.";return}
 $('calNote').textContent='';$('v').srcObject=stream;await $('v').play().catch(()=>{});
 try{tracker=makeTracker($('v'))}catch{stopCam();toMenu();$('note').textContent="Body control isn't supported on this browser. Touch works great.";return}
 begin(false)};
$('recal').onclick=()=>{$('menuPanel').hidden=true;begin(true)};
function begin(again){bodyMode=false;setup={step:'find',t:0,hold:0,again,far:[0,0],say:'',next:'',nt:0};tracker.forget();guide(false);$('calib').hidden=$('cam').hidden=false;$('cam').className='big';$('dot').hidden=true}
// words change only when the advice has been the same for a moment, so it never flickers
function tell(big,small='',now){const m=big+'|'+small;if(m===setup.say)return;if(m!==setup.next){setup.next=m;setup.nt=performance.now()}if(!now&&setup.say&&performance.now()-setup.nt<350)return;setup.say=m;$('calT').textContent=big;$('calS').textContent=small;$('calS').className=small.startsWith('Riding')?'count':''}
// what to fix first: distance, then where you are in the picture
function advice(r){
 if(r.fs>.185)return['Step back','You are too close. About 3 feet is best.'];
 if(r.fs<.06)return['Come closer','You are too far. About 3 feet is best.'];
 if(r.fx<.32)return['Move to your right','Get in the middle of the picture.'];
 if(r.fx>.68)return['Move to your left','Get in the middle of the picture.'];
 if(r.fy<.15)return['Tilt the phone back','Leave room above your head for jumps.'];
 if(r.fy>.56)return['Tilt the phone down','Your head should be in the top half.']}
function guideBody(r,dt){const q=setup,R=tracker.rider;q.t+=dt;
 $('dot').hidden=!r.face;if(r.face)markHead(r,'#ffd34a');
 if(q.step==='find'){const fix=r.ok?advice(r):null;
  if(!r.face){q.hold=0;tell('Stand about 3 feet back',q.t>7?"I can't find your face yet. Face the phone. If a bright window is behind you, turn so it is in front of you.":'Face the phone so it can see your head and chest.');return}
  if(fix){q.hold=0;tell(...fix);return}
  if(!r.ok)return;q.hold+=dt;$('dot').style.borderColor='#4dff9a';tell('Perfect spot','Stand up straight and hold still.');
  if(q.hold>1.3){R.full=1.25;R.center(r.face);snd?.tick(1);q.step=q.again?'ready':'left';q.t=q.hold=0}return}
 meter(r.steer);
 if(q.step==='left'||q.step==='right'){const side=q.step==='left'?-1:1,k=side<0?0:1,lean=R.lean*side;q.far[k]=max(q.far[k],lean);
  if(r.lost>1.2&&q.t>2){q.step='find';q.t=q.hold=0;return}
  if(q.far[k]>.75){q.hold+=dt;$('dot').style.borderColor='#4dff9a';if(q.hold>.45){snd?.tick(1);q.step=side<0?'right':'ready';q.t=q.hold=0}return}
  tell(side<0?'← Lean left':'Lean right →',q.t>5?'A little more. Bend at your waist and move your head sideways.':'Bend sideways, like you are carving.',q.t<.1);return}
 if(q.step==='ready'){if(!q.again)R.full=min(q.far[0],q.far[1])*.72;
  if(!r.ok){tell('Stand up straight','Look at the phone.');return}
  // count only while the player stands still, then use that exact spot as the middle
  const still=abs(R.lean)<.45||q.t>9;q.hold=still?q.hold+dt:0;const n=3-floor(q.hold);tell('Stand up straight',still&&n>0?'Riding in '+n:'Come back to the middle.');if(n!==q.n&&still&&n>0){q.n=n;snd?.tick()}
  if(q.hold>=3){const f=R.full;R.center(r.face);R.full=f;snd?.tick(1);bodyMode=true;setup=null;$('cam').className='';if(q.again){$('calib').hidden=true;pause(false)}else start()}}}
const meter=v=>{$('lean').style.transform=`translateX(${v*46}%)`};
function markHead(r,colour){const d=$('dot').style;d.left=r.fx*100+'%';d.top=r.fy*100+'%';d.width=r.fs*190+'%';d.borderColor=colour}
let bodyT=0;
function readBody(){if(!tracker)return;const now=performance.now();
 if(tracker.failed){const was=state;stopCam();if(was!=='play')toMenu();else pause(false);$('note').textContent=$('hint').textContent="Body control isn't supported on this browser. Touch works great.";return}
 const r=tracker.update();if(!r)return;const dt=min(.2,(now-bodyT)/1000);bodyT=now;T.body=r;
 if(setup){guideBody(r,dt);return}if(!bodyMode)return;
 $('dot').hidden=!r.face;if(r.face)markHead(r,r.ok?'#4dff9a':'#fff8');$('cam').classList.toggle('away',r.lost>.8);
 ctl.steer=r.steer;ctl.crouch=r.crouch;
 if(r.lost>.8&&state==='play'){$('hint').textContent='Step back into the picture';hintT=0}
 if(r.jump){if(state==='play'&&!paused)hop(.4);else if(state==='over'&&overT>1.6)start()}}

export const game={wear,setSkin,setFace,start,toMenu,get state(){return state},room(tab){if(tab&&state!=='menu')toMenu();room=tab;$('start').hidden=!!tab},ping(){snd?.win(5)},wake:audio};
const T={off:false,start,frame,ctl,render,reset,jump,hop,remY,remX,impact,setTier,get tier(){return level},get avg(){return avg},CLD,packAt,mog,eyeRT,WU,airLeft,spinBy,flipBy,grab,P,lane,settle,remY,remX,airLeft,land,ground,cx,cam,renderer,chunks,step,get S(){return S},get state(){return state},body:null};
if(location.hostname==='127.0.0.1')window.__t=T; // local testing only
for(const m of[railM,steelM,kickM,flagM,poleM,ringM,logM,roofM,driftM,rockM,iceM,peakM])clouded(m);scene.traverse(o=>{if(o.material)clouded(o.material)});
reset();setMenuSpot();renderer.setAnimationLoop(frame);
