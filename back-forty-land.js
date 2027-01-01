// Golden Acres: the ground, every blade of grass, wildflowers and trees.
import {THREE,V,LAMP,LAMPK,noise3,rng,fbm,vn,clamp,lerp,ss,sin,cos,abs,min,max,floor,sqrt,PI,hypot,pow,random,round} from './back-forty-kit.js';
import {light} from './back-forty-sky.js';
export const WORLD=256,ROAD=43; // metres covered by the maps; z of the road's centre line
// land you can own. Home is yours from the start.
export const LOTS={home:{x0:-31,x1:31,z0:-31,z1:38},west:{x0:-85,x1:-31,z0:-31,z1:38},north:{x0:-85,x1:85,z0:-119,z1:-31},east:{x0:31,x1:85,z0:-31,z1:38}};
// the back field: a pond with a dock, a trail, and woods along the back
const PD={x:10,z:-58,a:15,b:11};export const pondD=(x,z)=>{const u=(x-PD.x)/PD.a,v=(z-PD.z)/PD.b,a=Math.atan2(v,u);return(hypot(u,v)-1-.07*sin(a*3+1)-.05*sin(a*5))*12};
export const POND={...PD,y:(fbm(PD.x*.021+40,PD.z*.021+11,3)-.5)*1.5-.30},DOCK={x0:5,x1:7,z0:-53.6,z1:-46,y:POND.y+.40};
export const WOODS={glade:[-22,-104,12],stand:[-22,-89.5],sign:[-16.6,-80]};
const TRAIL=[[-3,-2,-2.9,-24,.75],[-2.9,-24,0,-40,.75],[0,-40,6,-45.2,.95],[0,-40,-15,-62,.6],[-15,-62,-19,-86,.55],[-19,-86,-22,-97,.5]];
const FLAT=[[10,-58,24],[-9,-15,9],[17,-13,8],[-22,6,4],[11,31,5],[22,3,5],[0,20,3]];let flat=FLAT;
export function height(x,z){let h=(fbm(x*.021+40,z*.021+11,3)-.5)*1.5+(vn(x*.11,z*.11)-.5)*.10;
 let k=1-ss(6,16,abs(z-ROAD))*1;h=lerp(h,-.05,k);for(const[a,b,r]of flat){const d=hypot(x-a,z-b),t=1-ss(r*.7,r*1.9,d);if(t>0)h=lerp(h,(fbm(a*.021+40,b*.021+11,3)-.5)*1.5,t)}
 if(flat===FLAT&&abs(x-PD.x)<20&&abs(z-PD.z)<16){const d=pondD(x,z);if(d<1.7)h=lerp(h,POND.y-1.7,ss(1.7,-5.2,d))}
 return h*(1-ss(150,400,hypot(x,z))*.8)}
const segd=(x,z,a,b,c,d)=>{const vx=c-a,vz=d-b,t=clamp(((x-a)*vx+(z-b)*vz)/(vx*vx+vz*vz));return hypot(x-a-vx*t,z-b-vz*t)};
// bare dirt: driveway, yard paths, hen run
export function dirt(x,z){const w=(vn(x*.7,z*.7)-.5)*.8+(vn(x*2.3,z*2.3)-.5)*.35;let d=99;
 for(const s of[[3,40,2.5,16,1.55],[2.5,16,-3,1,1.5],[-3,1,-6,-8,1.3],[2.5,16,14,3,1.1],[14,3,20,3,1.7],[-3,1,12,-6,.7],[-6,-8,-20,5,.38],[3,36,9,33.5,1.2],[2,33,-9,33,1.5],...TRAIL])d=min(d,segd(x,z,s[0],s[1],s[2],s[3])-s[4]);
 d=min(d,max(abs(x-17)-4.4,abs(z+8.2)-3.2));d=min(d,hypot(x+22,z-6)-1.9);
 return clamp(.5-(d+w)*1.3)}
export const GLSL=`
#include <packing>
uniform sampler2D uMap,uAux,uHt;uniform highp sampler3D tN;uniform vec3 uSun,uSunC,uZen,uHor,uCam,uFogC;uniform float uFill;uniform float uTime,uFogD;
uniform sampler2D uSh;uniform mat4 uShM;uniform float uShOn;
vec2 wuv(vec2 p){return p/${WORLD}.+.5;}
float edge(vec2 p){vec2 a=abs(p);return smoothstep(${WORLD/2-4}.,${WORLD/2-14}.,max(a.x,a.y));}
float hgt(vec2 p){return textureLod(uHt,wuv(p),0.).r;}
vec4 mapAt(vec2 p){return mix(vec4(1.,.5,.5,0.),textureLod(uMap,wuv(p),0.),edge(p));}
vec4 auxAt(vec2 p){return mix(vec4(0.,0.,1.,.25),textureLod(uAux,wuv(p),0.),edge(p));}
float shAt(vec3 w){vec4 s=uShM*vec4(w,1.);s.xyz/=s.w;if(uShOn<.5||s.x<.01||s.x>.99||s.y<.01||s.y>.99||s.z>1.)return 1.;return step(s.z-.0012,unpackRGBAToDepth(textureLod(uSh,s.xy,0.)));}
float shSoft(vec3 w,float r,vec2 fc){vec4 s=uShM*vec4(w,1.);if(uShOn<.5||s.x<.01||s.x>.99||s.y<.01||s.y>.99||s.z>1.)return 1.;float a=0.,q=fract(sin(dot(fc,vec2(12.98,78.23)))*43758.5)*6.28;
 for(int i=0;i<8;i++){float f=float(i),g=f*2.4+q,l=sqrt((f+.5)/8.)*r;a+=step(s.z-.0012,unpackRGBAToDepth(textureLod(uSh,s.xy+vec2(cos(g),sin(g))*l,0.)));}return a/8.;}
float cloudSh(vec2 p){return mix(.42,1.,smoothstep(.36,.56,textureLod(tN,vec3((p+uTime*vec2(4.,1.4))*.0016,.7),0.).r));}
vec3 grassCol(vec2 p,out float dry){float a=textureLod(tN,vec3(p*.0071,.15),0.).r,b=textureLod(tN,vec3(p*.041,.45),0.).r,c=textureLod(tN,vec3(p*.23,.8),0.).r;
 dry=clamp((a-.44)*2.6+(b-.5)*1.5,0.,1.);vec3 g=mix(vec3(.052,.104,.018),vec3(.138,.166,.038),dry);return g*(.72+.62*c);}
vec3 far(vec2 p,vec3 g){ // distant farmland: big fields, each its own crop
 vec2 q=p+vec2(37.,91.);q=mat2(.985,.174,-.174,.985)*q;vec2 c=floor(q/vec2(210.,160.));float r=fract(sin(dot(c,vec2(12.98,78.2)))*43758.5);
 vec3 f=r<.34?vec3(.095,.150,.025):r<.56?vec3(.215,.190,.055):r<.8?vec3(.060,.125,.022):vec3(.145,.170,.040);
 float rows=.93+.07*sin(q.x*(r>.5?1.6:.0)+q.y*(r>.5?0.:1.6));
 return mix(g,f*rows*(.8+.4*textureLod(tN,vec3(p*.013,.3),0.).r),smoothstep(120.,190.,length(p)));}
${LAMPK}vec3 fogIt(vec3 c,vec3 w){c*=lampK(w);vec3 v=w-uCam;float d=length(v),f=1.-exp(-d*uFogD);float s=pow(max(dot(v/d,uSun),0.),6.);return mix(c,uFogC+uSunC*s*.10,f);}
`;
export function makeLand(scene,q){
 const R=512,ht=new Float32Array(R*R),half=new Uint16Array(R*R);
 const heights=()=>{for(let j=0;j<R;j++)for(let i=0;i<R;i++){const h=height((i+.5)/R*WORLD-WORLD/2,(j+.5)/R*WORLD-WORLD/2);ht[j*R+i]=h;half[j*R+i]=THREE.DataUtils.toHalfFloat(h)}};heights();
 const hT=new THREE.DataTexture(half,R,R,THREE.RedFormat,THREE.HalfFloatType);hT.minFilter=hT.magFilter=THREE.LinearFilter;hT.needsUpdate=true;
 const ground=(x,z)=>{const u=clamp((x/WORLD+.5)*R-.5,0,R-1.001),v=clamp((z/WORLD+.5)*R-.5,0,R-1.001),i=floor(u),j=floor(v),a=u-i,b=v-j;return lerp(lerp(ht[j*R+i],ht[j*R+i+1],a),lerp(ht[(j+1)*R+i],ht[(j+1)*R+i+1],a),b)};
 // mow map. R grass height, G/B the way it was cut, A no grass at all
 const MW=1024,mow=new Uint8Array(MW*MW*4),aux=new Uint8Array(R*R*4);
 const FB=[[-13.2,-4.8,-18.4,-9.4],[14.4,19.6,-16.2,-11.6],[19.2,24.8,.4,5.6],[8.6,13.6,29.2,32.6]];let site=null;
 // site null is your farm. Any other site brings its own paths, buildings and lawn size.
 const fill=()=>{const bb=site?site.bare:FB,A=site?.area,pd=site?(x,z)=>abs(x)<70&&z>-50&&z<42?site.path(x,z):0:(x,z)=>x>-34&&x<34&&z>-102&&z<42?dirt(x,z):0,rf=rng(3);
 for(let j=0;j<MW;j++)for(let i=0;i<MW;i++){const x=(i+.5)/MW*WORLD-WORLD/2,z=(j+.5)/MW*WORLD-WORLD/2,k=(j*MW+i)*4;let v=255;if(site){const d=max(A[0]-x,x-A[1],A[2]-z,z-A[3]);v=d<0?255*site.tall:z>A[3]&&z<40&&x>A[0]-5&&x<A[1]+5?190:hypot(x,z)<118?58:255;if(d<0&&site.short)for(const[a,c,r]of site.short)if(hypot(x-a,z-c)<r)v=0}mow[k]=v;mow[k+1]=128;mow[k+2]=128;
  let b=pd(x,z);if(!site&&z<-34){if(abs(x-PD.x)<20&&abs(z-PD.z)<16)b=max(b,ss(.9,-.1,pondD(x,z)));if(z<-82){const w=ss(-83,-90,z+(vn(x*.13,z*.13)-.5)*7)*(1-.75*ss(3,-3,hypot(x-WOODS.glade[0],z-WOODS.glade[1])-10));b=max(b,w*(.18+.62*ss(.36,.60,fbm(x*.23+5,z*.23,2))));mow[k]=255*(1-.42*w)}}b=max(b,1-ss(3.5,4.6,abs(z-ROAD)+(vn(x*.9,z*.9)-.5)*.9));for(const[a,c,d,e]of bb)if(x>a&&x<c&&z>d&&z<e)b=1;mow[k+3]=255*b}
 for(let j=0;j<R;j++)for(let i=0;i<R;i++){const x=(i+.5)/R*WORLD-WORLD/2,z=(j+.5)/R*WORLD-WORLD/2,k=(j*R+i)*4;aux[k]=0;
  aux[k+1]=255*max(pd(x,z),!site&&abs(x-PD.x)<20&&abs(z-PD.z)<16?ss(.9,-.1,pondD(x,z)):0,1-ss(3.3,5,abs(z-ROAD)));let ao=1;for(const[a,c,d,e,lo]of bb){if(lo)continue;const dx=max(a-x,x-c,0),dz=max(d-z,z-e,0);ao=min(ao,.42+.58*ss(-.2,1.5,hypot(dx,dz)))}aux[k+2]=255*ao;
  aux[k+3]=255*clamp(ss(.52,.72,fbm(x*.045+7,z*.045+3,3))*(site?.35:.9)+(!site&&z<-31&&abs(x)<31?.55:0)+.06)}};fill();
 const tex=(d,n)=>{const t=new THREE.DataTexture(d,n,n);t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t};
 const mT=tex(mow,MW),aT=tex(aux,R);
 const U={...LAMP,uMap:{value:mT},uAux:{value:aT},uHt:{value:hT},tN:{value:noise3},uSun:{value:light.sun},uSunC:{value:light.sunC},uZen:{value:light.zen},uHor:{value:light.hor},uCam:{value:V()},uFogC:{value:light.fog},uFogD:{value:.00135},uTime:{value:0},uSh:{value:null},uShM:{value:new THREE.Matrix4()},uShOn:{value:0},uDen:{value:1},uMow:{value:new THREE.Vector4(0,999,1,0)},uArea:{value:new THREE.Vector4(1,0,1,0)},uHint:{value:0},uDeck:{value:new THREE.Vector4(0,999,1,0)},uFill:{value:1},uP1:{value:new THREE.Color().setRGB(.170,.122,.076)},uP2:{value:new THREE.Color().setRGB(.262,.200,.132)},uPeb:{value:1}};
 // ---------- ground ----------
 const gm=new THREE.ShaderMaterial({uniforms:U,vertexShader:GLSL+'varying vec3 vW;void main(){vec3 p=position;vec2 a=abs(p.xz);p.y=max(a.x,a.y)<127.?hgt(p.xz):0.;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
  fragmentShader:GLSL+`varying vec3 vW;uniform vec3 uP1,uP2;uniform float uPeb;
float ph(vec2 q){float a=texture(tN,vec3(q*1.7,.6)).g;vec4 b=texture(tN,vec3(q*5.3,.33));return smoothstep(.56,.84,a)*.020+smoothstep(.50,.80,b.g)*.010+b.b*.005;}
void main(){vec2 p=vW.xz;float d=distance(vW,uCam);vec4 m=mapAt(p),a=auxAt(p);float dry;vec3 g=grassCol(p,dry);
 vec3 v=normalize(vW-uCam);float cut=1.-m.r;vec2 s=(m.gb-.5)*2.;float str=dot(normalize(v.xz+1e-5),s)*smoothstep(.35,.75,cut);
 vec4 n1=texture(tN,vec3(p*.35,.2)),n2=texture(tN,vec3(p*1.7,.6)),n3=texture(tN,vec3(p*.09,.9));
 g=mix(g*vec3(1.22,1.14,1.1),g*1.05+vec3(.004,.030,.003),cut)*(1.+.50*str);
 float bl=smoothstep(q0,q1,d);vec3 soil=mix(vec3(.034,.030,.014),g*.62,.35+.55*cut);
 float st1=texture(tN,vec3(p.x*7.+p.y*2.,p.y*1.3,.1)).b,st2=texture(tN,vec3(p.x*1.5,p.y*8.-p.x*3.,.6)).b;soil=mix(soil*(.25+1.5*max(st1,st2)*max(st1,st2)),soil,smoothstep(6.,25.,d));soil=mix(soil,g*.85,smoothstep(.60,.72,max(st1,st2))*.55*(1.-smoothstep(6.,25.,d)));
 vec3 mt=mix(soil,g*(.55+.75*n2.b)*mix(.62+.5*n1.b,1.,smoothstep(20.,90.,d)),bl);
 mt=far(p,mt);
 float dm=max(m.a,a.g*.9);vec3 dc=mix(uP1,uP2,n1.r*.7+n3.r*.4);float peb=smoothstep(.62,.72,n2.g)*(1.-smoothstep(8.,30.,d));dc*=mix(.92+.16*n2.b,.74+.5*n2.b,uPeb);dc=mix(dc,vec3(.33,.30,.26)*(.6+.7*n1.b),peb*.65*uPeb);
 mt=mix(mt,dc,smoothstep(.35,.72,dm+(n2.b-.5)*.35*uPeb));
 float sh=shSoft(vW+vec3(0.,.03,0.),.0011,gl_FragCoord.xy)*cloudSh(p);vec3 n=normalize(vec3((n2.r-.5)*.25,1.,(n2.b-.5)*.25));
 float nl=max(dot(n,uSun),0.);float gl=mix(0.,1.,1.-dm);
 if(uPeb>.5&&dm>.3&&d<12.){float h0=ph(p),e=.006+d*.0012,k=(1.-smoothstep(6.,12.,d))*smoothstep(.3,.6,dm);vec3 nb=normalize(vec3(h0-ph(p+vec2(e,0.)),e*1.35,h0-ph(p+vec2(0.,e))));nl=mix(nl,max(dot(nb,uSun),0.),k);float gr=smoothstep(.52,.66,texture(tN,vec3(p*5.3,.33)).g);vec3 tint=mix(vec3(.30,.27,.235),vec3(.215,.155,.105),texture(tN,vec3(p*2.9,.8)).r*1.6-.3);mt=mix(mt,mix(mt*.82,tint*(.7+.6*n2.b),gr*.75),k*.8);}
 vec3 amb=(uZen*.82+uHor*.54)*a.b*uFill;float back=pow(max(dot(v,uSun),0.),3.)*gl;
 vec3 c=mt*(uSunC*sh*(mix(nl,.35+nl*.65,gl)+back*.55)*.62+amb);
 gl_FragColor=vec4(fogIt(c,vW),1.);}`.replace('q0','14.').replace('q1','62.')});
 const pg=new THREE.PlaneGeometry(256,256,200,200);pg.rotateX(-PI/2);const inner=new THREE.Mesh(pg,gm);inner.frustumCulled=false;
 const ring=new THREE.BufferGeometry(),rv=[],ri=[];[[128],[210],[420],[900],[2600]].forEach(([r],k)=>{for(const[x,z]of[[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]])rv.push(x*r,0,z*r);if(k)for(let i=0;i<8;i++){const a=(k-1)*8+i,b=(k-1)*8+(i+1)%8;ri.push(a,b,a+8,b,b+8,a+8)}});ring.setAttribute('position',new THREE.Float32BufferAttribute(rv,3));ring.setIndex(ri);
 const gm2=gm;gm2.side=THREE.DoubleSide;const outer=new THREE.Mesh(ring,gm2);outer.frustumCulled=false;scene.add(inner,outer);
 // ---------- grass ----------
 const T=5,N=round(T*T*q.blades),r0=rng(5),aP=new Float32Array(N*4),aR=new Float32Array(N*4);
 for(let i=0;i<N;i++){aP[i*4]=(r0()-.5)*T;aP[i*4+1]=(r0()-.5)*T;aP[i*4+2]=r0();aP[i*4+3]=(i+.5)/N;aR[i*4]=r0()*PI*2;aR[i*4+1]=r0();aR[i*4+2]=r0();aR[i*4+3]=r0()}
 const bP=new THREE.InstancedBufferAttribute(aP,4),bR=new THREE.InstancedBufferAttribute(aR,4);
 const blade=n=>{const p=[],ix=[];for(let i=0;i<n;i++)p.push(-1,i/n,0,1,i/n,0);p.push(0,1,0);for(let i=0;i<n;i++){const a=i*2;if(i<n-1)ix.push(a,a+1,a+2,a+1,a+3,a+2);else ix.push(a,a+1,a+2)}return[new THREE.Float32BufferAttribute(p,3),ix]};
 const shapes=[blade(4),blade(2),blade(1)],B=22,geos=shapes.map(([p,ix])=>Array.from({length:B},(_,b)=>{const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',p);g.setIndex(ix);g.setAttribute('aP',bP);g.setAttribute('aR',bR);g.instanceCount=Math.ceil(N*pow((b+1)/B,2));return g}));
 const DENS='float dens(float d){float k=3.6*uDen;return clamp(pow(k/max(d,k),1.55),.004,1.);}';
 const dens=d=>{const k=3.6*U.uDen.value;return clamp(pow(k/max(d,k),1.55),.004,1)};
 const grassM=new THREE.ShaderMaterial({uniforms:U,side:THREE.DoubleSide,vertexShader:GLSL+`uniform float uDen,uHint;uniform vec4 uMow,uArea,uDeck;attribute vec4 aP,aR;varying vec3 vC;varying vec2 vS;varying vec3 vW;${DENS}
void main(){vec3 w=(modelMatrix*vec4(aP.x,0.,aP.y,1.)).xyz;vec3 tc=w-uCam;float d=length(tc.xz);vec4 m=mapAt(w.xz),a=auxAt(w.xz);
 float dn=dens(d),keep=smoothstep(dn,dn*.82,aP.w)*(1.-smoothstep(${q.reach-14}.,${q.reach}.,d));
 float bare=smoothstep(.30,.62,m.a+(aP.z-.5)*.35);keep*=1.-bare;
 {vec2 q=w.xz-uMow.xy;q=vec2(q.x*uMow.z-q.y*uMow.w,q.x*uMow.w+q.y*uMow.z);keep*=smoothstep(0.,.12,max(abs(q.x)-.50,abs(q.y+.32)-1.0));}
 if(keep<.02){gl_Position=vec4(0.,0.,2.,1.);return;}
 float cut=1.-m.r,dry;vec3 col=grassCol(w.xz,dry);float clump=textureLod(tN,vec3(w.xz*.31,.35),0.).g,big=textureLod(tN,vec3(w.xz*.037,.55),0.).r;
 float tall=(.20+.42*big+.22*clump)*(.30+1.0*aR.y);float seed=step(.90,aR.w)*smoothstep(.5,.9,m.r);tall*=1.+seed*.55;
 float h=mix(.050+.016*aR.y,tall*mix(1.12,1.3,step(uArea.x,uArea.y)),max(m.r*.5,smoothstep(.30,.58,m.r)*max(m.r,.85)))*keep*(1.-.6*m.a);
 float t=position.y,wd=(.0036+.0040*aR.z)*mix(1.,1.25,cut)/pow(min(1.,dn*2.8),.93);wd*=mix(1.,.55,seed);
 vec2 st=(m.gb-.5)*2.;float yaw=aR.x;vec2 dir=vec2(cos(yaw),sin(yaw));dir=normalize(dir+st*cut*1.1+1e-4);
 vec2 wp=w.xz*.055-uTime*vec2(.20,.07);float gust=textureLod(tN,vec3(wp,.2),0.).r,fl=textureLod(tN,vec3(w.xz*.33-uTime*.42,.7),0.).r-.5;
 float lean=.22+.62*aR.z*aR.z+seed*.05;vec2 bend=dir*lean+vec2(.94,.33)*((gust-.38)*1.35+fl*.55)*mix(1.,.25,cut);
 {vec2 q=w.xz-uDeck.xy;q=vec2(q.x*uMow.z-q.y*uMow.w,-q.x*uMow.w-q.y*uMow.z);float e=length(vec2(max(abs(q.x)-uDeck.z,0.)*1.6,max(q.y,0.))),k=(1.-smoothstep(.1,.75,e))*step(-.3,q.y)*uDeck.w*(1.-cut);bend+=vec2(-uMow.w,-uMow.z)*k*(1.1+.6*sin(uTime*71.+aR.x*9.));}
 float bl=length(bend);bend*=min(1.,1.05/max(bl,1e-3));bl=min(bl,1.05);
 vec3 p=w;p.y=hgt(w.xz);p.xz+=bend*h*t*t;p.y+=h*(t-.42*bl*bl*t*t);
 vec3 side=vec3(-dir.y,0.,dir.x);vec3 cr=normalize(vec3(-tc.z,0.,tc.x)+1e-4);if(dot(side,cr)<0.)side=-side;side=normalize(mix(side,cr,smoothstep(3.,22.,d)*.85));
 float prof=mix(1.-t*t,.35+smoothstep(.62,.78,t)*2.2*(1.-t)*3.,seed);p+=side*position.x*wd*prof;
 vec3 up=normalize(vec3(bend.x*2.*t,1.,bend.y*2.*t));vec3 fn=normalize(cross(side,up));vec3 V0=normalize(uCam-p);if(dot(fn,V0)<0.)fn=-fn;
 vec3 n=normalize(mix(fn+side*position.x*.55,vec3(0.,1.,0.),mix(.55,.8,smoothstep(8.,40.,d))));
 float sh=shAt(vec3(w.x,p.y+.05,w.z))*cloudSh(w.xz);
 col*=.78+.5*aR.w;col=mix(col,vec3(.19,.165,.055),(dry*.35+.12)*t*t*step(.45,aR.z)*(1.-cut*.6));col=mix(col*vec3(1.06,.97,.9),col*1.08+vec3(.004,.034,.003),cut);
 col=mix(col,vec3(.30,.235,.10),seed*smoothstep(.55,.75,t));
 float str=dot(normalize(tc.xz+1e-4),st)*smoothstep(.35,.75,cut);col*=1.+.50*str;
 float ao=mix(mix(.16,1.,pow(t,.8)),mix(.55,1.05,t),max(cut,smoothstep(18.,60.,d)*.7));
 float nl=max(dot(n,uSun),0.);float tr=pow(max(dot(-V0,uSun),0.),3.);
 vec3 hv=normalize(V0+uSun);float sp=pow(max(dot(n,hv),0.),28.)*.10*t;
 vec3 lit=col*(uSunC*sh*(nl*.62+.16+tr*1.05*t)*ao+(uZen*.86+uHor*.58)*ao*a.b*uFill)+uSunC*sh*sp*(1.-.4*cut)*.5;
 lit+=col*vec3(1.25,1.05,.35)*uSunC*sh*tr*t*.55;
 lit+=vec3(.95,.62,.05)*uHint*step(.3,m.r)*step(uArea.x,w.x)*step(w.x,uArea.y)*step(uArea.z,w.z)*step(w.z,uArea.w)*(.3+.7*t);
 vC=lit;vS=vec2(position.x,t);vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader:GLSL+'varying vec3 vC,vW;varying vec2 vS;void main(){float r=1.-abs(vS.x);vec3 c=vC*(.90+.16*smoothstep(0.,.25,abs(vS.x)));gl_FragColor=vec4(fogIt(c,vW),1.);}'});
 // wildflowers
 const FN=round(T*T*q.flowers),fg=new THREE.InstancedBufferGeometry(),fp=new Float32Array(FN*4);for(let i=0;i<FN*4;i++)fp[i]=i%4<2?(r0()-.5)*T:r0();
 fg.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));fg.setIndex([0,1,2,0,2,3]);fg.setAttribute('aP',new THREE.InstancedBufferAttribute(fp,4));
 const flM=new THREE.ShaderMaterial({uniforms:U,side:THREE.DoubleSide,vertexShader:GLSL+`attribute vec4 aP;varying vec2 vQ;varying vec3 vL,vW;varying float vK;void main(){vec3 w=(modelMatrix*vec4(aP.x,0.,aP.y,1.)).xyz;vec4 m=mapAt(w.xz),a=auxAt(w.xz);float d=distance(w.xz,uCam.xz);
 float pt=textureLod(tN,vec3(w.xz*.05,.12),0.).a;float on=step(aP.z,a.a*.9)*smoothstep(.55,.8,m.r)*step(m.a,.2)*(1.-smoothstep(38.,46.,d));if(on<.05){gl_Position=vec4(0.,0.,2.,1.);return;}
 vK=pt<.44?0.:pt<.56?1.:2.;if(aP.w>.85)vK=mod(vK+1.,3.);float h=(.30+.34*fract(aP.w*7.3))*(.72+.4*textureLod(tN,vec3(w.xz*.037,.55),0.).r)*1.1;
 float gust=textureLod(tN,vec3(w.xz*.055-uTime*vec2(.20,.07),.2),0.).r-.4;vec3 c=vec3(w.x+gust*h*.9,hgt(w.xz)+h,w.z+gust*h*.3);
 vec3 V0=normalize(uCam-c),up=normalize(vec3(fract(aP.w*31.)-.5,.9,fract(aP.w*53.)-.5)+V0*.75);vec3 sx=normalize(cross(up,vec3(.31,.2,.93))),sy=cross(sx,up);float s=(vK<.5?.026:vK<1.5?.017:.019)*(.8+.5*fract(aP.w*19.))*(1.+d*.035)*on;
 c+=(sx*position.x+sy*position.y)*s;vQ=position.xy;vW=c;float sh=shAt(c)*cloudSh(w.xz);vL=uSunC*sh*(.34+.35*max(dot(up,uSun),0.)+.35*pow(max(dot(-V0,uSun),0.),3.))+uZen*.6+uHor*.4;gl_Position=projectionMatrix*viewMatrix*vec4(c,1.);}`,
  fragmentShader:GLSL+`varying vec2 vQ;varying vec3 vL,vW;varying float vK;void main(){float r=length(vQ),a=atan(vQ.y,vQ.x);float pn=vK<.5?13.:vK<1.5?5.:9.;float e=vK<.5?.72+.28*abs(cos(a*pn*.5)):.82+.18*cos(a*pn);if(r>e)discard;
 vec3 c=vK<.5?mix(vec3(.80,.78,.70),vec3(.62,.40,.03),1.-smoothstep(.24,.32,r)):vK<1.5?mix(vec3(.80,.52,.02),vec3(.45,.25,.01),1.-smoothstep(.2,.35,r)):mix(vec3(.40,.17,.52),vec3(.62,.42,.66),r);gl_FragColor=vec4(fogIt(c*vL*(.7+.35*r),vW),1.);}`});
 fg.instanceCount=FN;
 // tiles follow the camera
 const RT=Math.ceil(q.reach/T),tiles=[],grp=new THREE.Group();scene.add(grp);
 for(let j=-RT;j<=RT;j++)for(let i=-RT;i<=RT;i++){if(hypot(i,j)>RT+.5)continue;const m=new THREE.Mesh(geos[2][0],grassM);m.frustumCulled=false;m.matrixAutoUpdate=false;tiles.push({m,i,j});grp.add(m);if(hypot(i,j)<9){const f=new THREE.Mesh(fg,flM);f.frustumCulled=false;f.matrixAutoUpdate=false;tiles.at(-1).f=f;grp.add(f)}}
 const fr=new THREE.Frustum(),pm=new THREE.Matrix4(),sp=new THREE.Sphere(V(),T*.75+.4);
 function update(cam,dt){U.uTime.value+=dt;U.uCam.value.copy(cam.position);pm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);fr.setFromProjectionMatrix(pm);const cx=floor(cam.position.x/T),cz=floor(cam.position.z/T);
  for(const t of tiles){const X=cx+t.i,Z=cz+t.j,x=(X+.5)*T,z=(Z+.5)*T;sp.center.set(x,.3,z);const vis=fr.intersectsSphere(sp);t.m.visible=vis;if(t.f)t.f.visible=vis;if(!vis)continue;
   const dx=max(abs(x-cam.position.x)-T/2,0),dz=max(abs(z-cam.position.z)-T/2,0),d=hypot(dx,dz),k=((X*7+Z*13)%4+4)%4,c=[1,0,-1,0][k],s=[0,1,0,-1][k];
   t.m.matrix.set(c,0,s,x,0,1,0,0,-s,0,c,z,0,0,0,1);t.m.matrixWorld.copy(t.m.matrix);if(t.f){t.f.matrix.copy(t.m.matrix);t.f.matrixWorld.copy(t.m.matrix)}
   t.m.geometry=geos[d<6?0:d<26?1:2][min(B-1,Math.ceil(sqrt(dens(d))*B)-1)]}}
 const at=(x,z)=>{const i=floor((x/WORLD+.5)*MW),j=floor((z/WORLD+.5)*MW);return i<0||j<0||i>=MW||j>=MW?-1:(j*MW+i)*4};
 return{U,ground,mow,
  setSite(d){site=d;flat=d?d.flat:FLAT;heights();hT.needsUpdate=true;fill();mT.needsUpdate=aT.needsUpdate=true;const c=d?.pc||[[.170,.122,.076],[.262,.200,.132],1];U.uP1.value.setRGB(...c[0]);U.uP2.value.setRGB(...c[1]);U.uPeb.value=c[2];U.uArea.value.set(...(d?d.area:[1,0,1,0]));U.uHint.value=0},
  // how much of a job is cut, and how straight the lines are
  progress(){const[a,b,c,e]=site.area,s=WORLD/MW,i0=floor((a+WORLD/2)/s),i1=floor((b+WORLD/2)/s),j0=floor((c+WORLD/2)/s),j1=floor((e+WORLD/2)/s);let all=0,cut=0,x=0,y=0;for(let j=j0;j<j1;j+=2)for(let i=i0+(j>>1&1);i<i1;i+=2){const k=(j*MW+i)*4;if(mow[k+3]>100||mow[k]<70&&mow[k+1]===128&&mow[k+2]===128)continue;all++;if(mow[k]<70){cut++;const p=(mow[k+1]-128)/127,q=(mow[k+2]-128)/127;x+=p*p-q*q;y+=2*p*q}}return{done:cut/max(1,all),line:hypot(x,y)/max(1,cut),m2:all*s*s*4}},mT,MW,at,update,grp,aux,aT,grassM,
  bare(x,z){const k=at(x,z);return k<0?0:mow[k+3]/255},tall(x,z){const k=at(x,z);return k<0?1:mow[k]/255},
  // cut a disc of grass, returns the square metres of tall grass removed
  cut(gl,props,x,z,r,hx,hz,bar){const s=WORLD/MW,i0=floor((x-r-.13+WORLD/2)/s),i1=floor((x+r+.13+WORLD/2)/s),j0=floor((z-r-.13+WORLD/2)/s),j1=floor((z+r+.13+WORLD/2)/s);let got=0,ch=false;
   for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){if(i<0||j<0||i>=MW||j>=MW)continue;const X=(i+.5)*s-WORLD/2,Z=(j+.5)*s-WORLD/2;const u=X-x,v0=Z-z,e=(bar?max(abs(u*hz-v0*hx)-r,abs(u*hx+v0*hz)-bar):hypot(u,v0)-r)/s+.5;if(e>=1)continue;const k=(j*MW+i)*4,o=mow[k],v=min(o,e<=0?0:floor(e*255));if(mow[k+3]<120&&o>40)got+=(o-v)/255*s*s;if(e>0){if(v===o)continue;mow[k]=v;ch=true;if(v<70){mow[k+1]=128+hx*127;mow[k+2]=128+hz*127}continue}if(o>0||abs(mow[k+1]-128-hx*127)>9||abs(mow[k+2]-128-hz*127)>9){mow[k]=0;mow[k+1]=128+hx*127;mow[k+2]=128+hz*127;ch=true}}
   if(ch){const w=min(MW-1,i1)-max(0,i0)+1,h=min(MW-1,j1)-max(0,j0)+1,buf=new Uint8Array(w*h*4);for(let j=0;j<h;j++)buf.set(mow.subarray(((j+max(0,j0))*MW+max(0,i0))*4,((j+max(0,j0))*MW+max(0,i0)+w)*4),j*w*4);const t=props.get(mT).__webglTexture;if(t)return{got,put(st){st.activeTexture(gl.TEXTURE0);st.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.texSubImage2D(gl.TEXTURE_2D,0,max(0,i0),max(0,j0),w,h,gl.RGBA,gl.UNSIGNED_BYTE,buf)}}}return{got}},
  till(x0,x1,z0,z1){for(let j=0;j<MW;j++)for(let i=0;i<MW;i++){const x=(i+.5)/MW*WORLD-WORLD/2,z=(j+.5)/MW*WORLD-WORLD/2;if(x>x0&&x<x1&&z>z0&&z<z1){const k=(j*MW+i)*4;mow[k+3]=255*(.5+.5*Math.min(1,Math.max(0,.5+.9*sin(z*PI*2/2.2))))}}mT.needsUpdate=true},
  // ploughed ground: f gives how bare each spot is, 0 to 255, or -1 to leave it alone
  soil(x0,x1,z0,z1,f,gl,props){const s=WORLD/MW,i0=round((x0+WORLD/2)/s),i1=round((x1+WORLD/2)/s),j0=round((z0+WORLD/2)/s),j1=round((z1+WORLD/2)/s),w=i1-i0,h=j1-j0;for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++){const v=f((i+.5)*s-WORLD/2,(j+.5)*s-WORLD/2);if(v<0)continue;const k=(j*MW+i)*4;mow[k+3]=v;mow[k]=0}
   const t=gl&&props.get(mT).__webglTexture;if(!t){mT.needsUpdate=true;return}const buf=new Uint8Array(w*h*4);for(let j=0;j<h;j++)buf.set(mow.subarray(((j+j0)*MW+i0)*4,((j+j0)*MW+i1)*4),j*w*4);return st=>{st.activeTexture(gl.TEXTURE0);st.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.texSubImage2D(gl.TEXTURE_2D,0,i0,j0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buf)}},
  pave(x0,x1,z0,z1){for(let j=0;j<MW;j++)for(let i=0;i<MW;i++){const x=(i+.5)/MW*WORLD-WORLD/2,z=(j+.5)/MW*WORLD-WORLD/2;if(x>x0&&x<x1&&z>z0&&z<z1)mow[(j*MW+i)*4+3]=255}mT.needsUpdate=true},
  grow(f){for(let k=0;k<mow.length;k+=4)mow[k]=min(255,mow[k]+255*f);mT.needsUpdate=true},
  share(lot){const l=LOTS[lot];let a=0,b=0;for(let z=l.z0+.5;z<l.z1;z+=1)for(let x=l.x0+.5;x<l.x1;x+=1){const k=at(x,z);if(mow[k+3]>90)continue;a++;if(mow[k]<110)b++}return b/max(1,a)},
  // the last scraps cut themselves, spreading out from where you are
  sweep(x,z,r0,r1,w,hit){const s=WORLD/MW,[i0,i1,j0,j1]=this.box();let n=0;for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=(j*MW+i)*4;if(mow[k]<1||mow[k+3]>120)continue;const X=(i+.5)*s-WORLD/2,Z=(j+.5)*s-WORLD/2,d=hypot(X-x,Z-z);if(d>=r1)continue;if(mow[k]>69&&n++%3===0)hit(X,Z);if(mow[k]>69||mow[k+1]===128&&mow[k+2]===128){mow[k+1]=128;mow[k+2]=floor(X/w)&1?255:1}mow[k]=0}mT.needsUpdate=true;return n},
  box(){const[a,b,c,e]=site.area,s=WORLD/MW,f=v=>floor((v+WORLD/2)/s);return[f(a),f(b),f(c),f(e)]},
  saveSite(){const[i0,i1,j0,j1]=this.box();let o='',p=-1,n=0;const f=()=>{if(p>=0)o+=String.fromCharCode(65+p)+(n>1?n.toString(36)+'.':'')};for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=(j*MW+i)*4,c=mow[k]<70&&(mow[k+1]!==128||mow[k+2]!==128),v=c?1+round(((Math.atan2(mow[k+2]-128,mow[k+1]-128)/PI/2+1)%1)*16)%16:0;if(v===p)n++;else{f();p=v;n=1}}f();return o},
  loadSite(s){const[i0,i1,j0,j1]=this.box(),w=i1-i0+1;let q=0;for(const m of s.matchAll(/([A-Q])(?:([0-9a-z]+)\.)?/g)){let n=m[2]?parseInt(m[2],36):1;const c=m[1].charCodeAt(0)-66,a=c/16*PI*2;for(;n--;q++)if(c>=0&&q<w*(j1-j0+1)){const k=((j0+floor(q/w))*MW+i0+q%w)*4;mow[k]=0;mow[k+1]=128+cos(a)*127;mow[k+2]=128+sin(a)*127}}mT.needsUpdate=true},
  save(){let o='',p=-1,n=0;const f=()=>{if(p>=0)o+=String.fromCharCode(65+p)+(n>1?n.toString(36)+'.':'')};for(let j=2;j<MW;j+=4)for(let i=2;i<MW;i+=4){const k=(j*MW+i)*4,h=round(mow[k]/85),a=h>2?0:round(((Math.atan2(mow[k+2]-128,mow[k+1]-128)/PI/2+1)%1)*8)%8,v=h*8+a;if(v===p)n++;else{f();p=v;n=1}}f();return o},
  load(s){try{const v=[];for(const m of s.matchAll(/([A-Y])(?:([0-9a-z]+)\.)?/g)){let n=m[2]?parseInt(m[2],36):1;const c=m[1].charCodeAt(0)-65;while(n--)v.push(c)}const n=MW/4;if(v.length!==n*n)return false;for(let j=0;j<MW;j++)for(let i=0;i<MW;i++){const c=v[(j>>2)*n+(i>>2)],h=c>>3,a=(c&7)/8*PI*2,k=(j*MW+i)*4;mow[k]=h*85;if(h<3){mow[k+1]=128+cos(a)*127;mow[k+2]=128+sin(a)*127}}mT.needsUpdate=true;return true}catch{return false}}}}

// ---------- trees ----------
// Real branches and leaf sprays up close. Farther away each tree becomes a picture of itself that still takes the sun.
function leafTexture(kind){const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d'),r=rng(kind*91+3);g.scale(2,2);
 const leaf=(x,y,a,s)=>{g.save();g.translate(x,y);g.rotate(a);const v=.34+Math.pow(r(),.8)*.66;const hu=r(),R1=v*(228+hu*27)|0,B1=v*(150+(1-hu)*105)|0;g.fillStyle=`rgb(${R1},${v*255|0},${B1})`;g.beginPath();if(kind===2)g.rect(0,-1.7,s*1.0,3.4);else if(kind===0){g.moveTo(0,0);const W=[.10,.24,.15,.33,.20,.30,.13],n=W.length;for(const q of[1,-1]){const o=q>0?W.map((w,i)=>[(i+1)/(n+.6),w]):W.map((w,i)=>[(i+1)/(n+.6),w]).reverse();if(q<0)g.quadraticCurveTo(s*1.02,0,s*o[0][0],-s*o[0][1]);for(const[a,w]of o)g.lineTo(s*a,q*s*w);if(q>0)g.quadraticCurveTo(s*.99,s*.06,s,0)}g.closePath();g.lineJoin='round';g.lineWidth=s*.07;g.strokeStyle=g.fillStyle;g.stroke()}else{g.moveTo(0,0);g.bezierCurveTo(s*.16,-s*.50,s*.62,-s*.36,s,0);g.bezierCurveTo(s*.62,s*.36,s*.16,s*.50,0,0)}g.fill();if(kind!==2){g.save();g.clip();g.fillStyle='rgba(0,0,0,.17)';g.fillRect(0,0,s,s*.5);g.strokeStyle='rgba(255,255,240,.20)';g.lineWidth=.55;for(let q=1;q<6;q++)for(const w of[-1,1]){g.beginPath();g.moveTo(s*q*.15,0);g.lineTo(s*(q*.15+.17),w*s*.30);g.stroke()}g.restore()}if(kind!==2){g.strokeStyle='rgba(255,255,235,.38)';g.lineWidth=.8;g.beginPath();g.moveTo(0,0);g.lineTo(s*.9,0);g.stroke()}g.restore()};
 if(kind===2){for(let b=0;b<11;b++){const y=128+(b-5)*3,a=(b-5)*.17,L=112-abs(b-5)*7;g.strokeStyle='#8a7a66';g.lineWidth=2;g.beginPath();g.moveTo(8,128);const ex=8+cos(a)*L*2,ey=128+sin(a)*L*1.25;g.lineTo(ex,ey);g.stroke();for(let i=0;i<44;i++){const t=i/44,x=lerp(8,ex,t),Y=lerp(128,ey,t);leaf(x,Y,a+(i%2?.8:-.8)+(r()-.5)*.3,17-t*6)}}}
 else for(let i=0;i<330;i++){const a=r()*PI*2,d=sqrt(r())*(84+30*sin(a*3+1)*sin(a*2));leaf(128+cos(a)*d,128+sin(a)*d,a+(r()-.5)*2.2,12+r()*9)}
 const d=g.getImageData(0,0,512,512),m=d.data;for(let i=0;i<m.length;i+=4)if(m[i+3]<8){m[i]=m[i+1]=m[i+2]=190}const t=new THREE.DataTexture(new Uint8Array(m.buffer.slice(0)),512,512);t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t}
function treeGeo(kind,seed){const r=rng(seed),P=[],N=[],C=[],T=[],leaves=[];// T: u,v,isLeaf,sway
 const bark=kind===2?[.13,.085,.055]:kind===1?[.24,.21,.17]:[.15,.115,.08];
 const tube=(pts,rs,seg)=>{const rings=pts.map((p,i)=>{const d=(pts[min(i+1,pts.length-1)].clone().sub(pts[max(i-1,0)])).normalize(),a=abs(d.y)<.9?V(0,1,0):V(1,0,0),x=V().crossVectors(d,a).normalize(),y=V().crossVectors(x,d);return Array.from({length:seg+1},(_,k)=>{const t=k/seg*PI*2,n=x.clone().multiplyScalar(cos(t)).addScaledVector(y,sin(t)),w=1+(i<2?.16*sin(t*3+seed)+.10*sin(t*5):0);return[p.clone().addScaledVector(n,rs[i]*w),n]})});
  for(let i=0;i<rings.length-1;i++)for(let k=0;k<seg;k++)for(const[a,b]of[[i,k],[i+1,k],[i,k+1],[i,k+1],[i+1,k],[i+1,k+1]]){const[p,n]=rings[a][b];P.push(p.x,p.y,p.z);N.push(n.x,n.y,n.z);const v=.75+r()*.3;C.push(bark[0]*v,bark[1]*v,bark[2]*v);T.push(b/seg,p.y*.4,0,p.y*.01)}};
 const H=kind===2?13:kind===1?12.5:10;
 const grow=(p,d,L,R,lv)=>{const n=lv?4:7,pts=[p.clone()],rs=[R];let q=p.clone(),e=d.clone();for(let i=1;i<=n;i++){e.add(V((r()-.5)*(lv?.38:.16),lv?.07:.04,(r()-.5)*(lv?.38:.16))).normalize();q=q.clone().addScaledVector(e,L/n);pts.push(q);rs.push(R*(1-i/n*(lv>1?.75:.62)))}tube(pts,rs,lv?lv>1?4:5:9);
  const kids=lv===0?kind===1?11:9:lv===1?5:0;for(let i=0;i<kids;i++){const t=lv?.35+.65*(i+r()*.7)/kids:(kind===1?.26:.3)+.7*(i+r()*.5)/kids,k=min(n-1,floor(t*n)),b=pts[k].clone().lerp(pts[k+1],t*n-k),a=i*2.4+r()*.8,up=kind===1?.85:.42+t*.5,nd=V(cos(a),up,sin(a)).normalize().lerp(e,lv?.35:.1).normalize();grow(b,nd,L*(lv?.62:kind===1?.34:.52)*(1.15-t*.5),R*(1-t*.6)*(lv?.55:.42),lv+1)}
  if(lv>=1)for(let i=lv>1?0:2;i<=n;i++)leaves.push(pts[i].clone())};
 if(kind===2){const pts=[V(0,-.2,0),V(0,3,0),V(.05,7,0),V(0,H,0)];tube(pts,[.24,.18,.11,.02],8);for(let y=1.4;y<H-.2;y+=.42){const k=1-(y-1.2)/(H-1),L=.45+pow(k,.85)*2.9,m=y>H-2?5:8;for(let i=0;i<m;i++){const a=i/m*PI*2+y*1.9+r()*.35;leaves.push({p:V(0,y+(r()-.5)*.25,0),a,L:L*(.8+r()*.35),dr:.10+.30*k})}}}
 else grow(V(0,-.25,0),V((r()-.5)*.1,1,(r()-.5)*.1).normalize(),kind===1?H*.82:H*.62,kind===1?.24:.33,0);
 let c=V(0,0,0);if(kind!==2){leaves.forEach(l=>c.add(l));c.multiplyScalar(1/leaves.length)}const rad=kind===2?1:max(...leaves.map(l=>l.distanceTo(c)));
 const card=(p,x,y,s1,s2,n,ao,hue,anchor)=>{const g=kind===2?[.030,.062,.028]:kind===1?[.080,.130,.028]:[.056,.105,.022],k=.84+r()*.3;const col=[g[0]*k*(1+hue*.28),g[1]*k*(1+hue*.12),g[2]*k];const q=[[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]];for(const[u,v]of q){const f=p.clone().addScaledVector(x,(u-(anchor?0:.5))*s1).addScaledVector(y,(v-.5)*s2);P.push(f.x,f.y,f.z);const m=n?n:f.clone().sub(c).normalize();N.push(m.x,m.y,m.z);C.push(...col);T.push(u,v,ao,.35+u*.5)}};
 if(kind===2)for(const l of leaves){const d=V(cos(l.a),-l.dr,sin(l.a)).normalize(),s=V(-sin(l.a),(r()-.5)*.5,cos(l.a)).normalize(),k=clamp(l.L/3.2);card(l.p,d,s,l.L,l.L*.72,V(cos(l.a)*.8,.65,sin(l.a)*.8).normalize(),.45+.55*r(),r()-.5,true)}
 else{ // leafy clumps gathered at the ends of the branches, each with its own light side and dark side
  const cl=[],want=kind===1?40:46,R0=kind===1?.95:1.3;for(let i=0;i<4000&&cl.length<want;i++){const l=leaves[floor(r()*leaves.length)];if(cl.every(k=>k.p.distanceTo(l)>R0*.92))cl.push({p:l.clone(),R:R0*(.7+r()*.6),h:r()-.5})}
  const per=round((kind===1?760:1080)/cl.length),d=V();for(const k of cl)for(let i=0;i<per;i++){d.set(r()*2-1,r()*2-1,r()*2-1);if(d.lengthSq()>1){i--;continue}d.normalize();const e=pow(r(),.45),p=k.p.clone().addScaledVector(V(d.x,d.y*.62,d.z),k.R*e),out=p.clone().sub(c),of=clamp(out.length()/rad);
   const x=V(r()-.5,(r()-.5)*.6,r()-.5).normalize(),y=V().crossVectors(x,V(r()-.5,r()-.5,r()-.5).normalize()).normalize(),s=(kind===1?.62:.80)*(.75+r()*.6),n=d.clone().multiplyScalar(.75).addScaledVector(out.normalize(),.55).normalize();
   card(p,x,y,s,s,n,clamp(.05+.42*e*(.55+.45*d.y)+.30*of+.28*clamp(d.y*.6+.4)),k.h*.8+(r()-.5)*.4)}}
 const g=new THREE.BufferGeometry();for(const[k,a,n]of[['position',P,3],['normal',N,3],['color',C,3],['tex',T,4]])g.setAttribute(k,new THREE.Float32BufferAttribute(a,n));g.computeBoundingSphere();return g}

const TV=`attribute vec4 tex;attribute vec3 color;varying vec3 vN,vC,vW;varying vec4 vT;varying float vF;uniform float uTime;`;
const LIT=`vec3 leafLit(vec3 alb,vec3 n,vec3 w,float ao,float leaf,float sh){vec3 v=normalize(uCam-w);float nl=dot(n,uSun);float d=mix(max(nl,0.),clamp(nl*.62+.38,0.,1.)*.8,leaf);float tr=pow(max(dot(-v,uSun),0.),3.)*leaf;
 vec3 sky=mix(uHor*.34+vec3(.02,.03,.008),uZen*.72+uHor*.44,n.y*.5+.5)*uFill;sh*=cloudSh(w.xz);
 return alb*(uSunC*sh*(d*.80+tr*.42)*mix(.34,1.,ao)+sky*(.30+.70*ao*ao))+alb*vec3(1.2,1.1,.35)*uSunC*sh*tr*ao*.30+uSunC*sh*ao*leaf*pow(max(dot(n,normalize(v+uSun)),0.),18.)*.022;}
float dith(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}`;
const NEAR=30;
export function makeTrees(scene,renderer,land,q){
 const U=land.U,NR=U.uNr={value:NEAR},kinds=[0,1,2],geo=kinds.map(k=>treeGeo(k,11+k*7)),tx=kinds.map(leafTexture),SZ=[[13,12.5],[10.5,14.5],[8,14]];
 // pictures: 4 sides of each kind, colour then surface direction
 const cw=q.fast?128:512,A=()=>new THREE.WebGLRenderTarget(cw*4,cw*3,{generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter}),rtC=A(),rtN=A();
 const bm=kinds.map(k=>new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{tL:{value:tx[k]},uM:{value:0}},vertexShader:TV+'void main(){vN=normal;vC=color;vT=tex;vW=position;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}',
  fragmentShader:'uniform sampler2D tL;uniform float uM;varying vec3 vN,vC,vW;varying vec4 vT;void main(){float l=step(.01,vT.z);vec4 t=texture2D(tL,vT.xy);if(l>.5&&t.a<.4)discard;vec3 c=vC*mix(vec3(1.),t.rgb*t.rgb*2.0+.10,l);gl_FragColor=uM<.5?vec4(sqrt(c*3.),1.):vec4(normalize(vN)*.5+.5,mix(.6,vT.z,l));}'}));
 const bs=new THREE.Scene(),bc=new THREE.OrthographicCamera();
 for(const[rt,mode]of[[rtC,0],[rtN,1]]){renderer.setRenderTarget(rt);renderer.setClearColor(0,0);renderer.clear();for(const k of kinds){const m=new THREE.Mesh(geo[k],bm[k]);bm[k].uniforms.uM.value=mode;bs.add(m);const[w,h]=SZ[k];for(let s=0;s<4;s++){const a=s*PI/2;bc.left=-w/2;bc.right=w/2;bc.bottom=-.3;bc.top=h;bc.near=.1;bc.far=80;bc.position.set(sin(a)*40,0,cos(a)*40);bc.lookAt(0,0,0);bc.updateProjectionMatrix();rt.viewport.set(s*cw,k*cw,cw,cw);rt.scissorTest=true;rt.scissor.set(s*cw,k*cw,cw,cw);renderer.autoClear=false;renderer.setRenderTarget(rt);renderer.render(bs,bc)}bs.remove(m)}}
 renderer.setRenderTarget(null);renderer.autoClear=true;renderer.setClearColor(0,1);
 // where the trees stand
 const r=rng(77),list=[],add=(x,z,k,s)=>list.push({x,z,k,s,a:r()*PI*2,y:hypot(x,z)<125?land.ground(x,z):0});
 [[-24,-4,0,1.18],[25,22,0,1.05],[-24,27,1,1],[9,-26,0,.95],[-27,-24,2,1.1],[-20,-27,2,.85],[27,-27,1,1.05]].forEach(t=>{add(...t);list.at(-1).solid=.5});
 const free=(x,z)=>abs(z-ROAD)>8&&!(abs(x)<87&&z>-87&&z<40&&!(abs(x)>33&&z<-33));
 // groves around the farm with long views left open between them
 let tries=0;while(list.length<(q.fast?430:640)&&tries++<9000){const a=r()*PI*2,d=66+pow(r(),.8)*110,x=cos(a)*d,z=sin(a)*d+(-10);if(!free(x,z)||hypot(x,z)<60)continue;if(fbm(x*.017+3,z*.017+8,2)<.50+(z>50?.03:0))continue;if(list.some(t=>hypot(t.x-x,t.z-z)<2.6))continue;const p=fbm(x*.03+50,z*.03,2);add(x,z,p>.54?2:r()<.6?0:1,.75+r()*.55)}
 // trees standing on land you can buy
 for(const[lot,n]of[['west',9],['north',8],['east',7]]){const l=LOTS[lot];for(let i=0;i<n;i++){const x=lerp(l.x0+5,l.x1-5,r()),z=lerp(l.z0+5,l.z1-8,r());add(x,z,r()<.5?0:1,.6+r()*.5);list.at(-1).lot=lot}}
 for(let i=0;i<8;i++){add(-41-(i%4)*10,-8+floor(i/4)*17,0,.40);Object.assign(list.at(-1),{need:'west',apple:i,solid:.35})}
 {const wr=rng(414),wf=(x,z)=>hypot(x-WOODS.glade[0],z-WOODS.glade[1])>WOODS.glade[2]&&!(abs(x-WOODS.stand[0])<3.2&&z>-96&&z<-83)&&TRAIL.every(t=>segd(x,z,t[0],t[1],t[2],t[3])>2.3);for(let i=list.length;i--;)if(list[i].z<-76&&list[i].z>-122&&abs(list[i].x)<60&&!wf(list[i].x,list[i].z))list.splice(i,1);
  let n=0;for(let i=0;i<9000&&n<(q.fast?120:250);i++){const x=(wr()*2-1)*112,z=-87-pow(wr(),.9)*37;if(!wf(x,z)||list.some(t=>hypot(t.x-x,t.z-z)<4))continue;const p=fbm(x*.05+5,z*.05,2);list.push({x,z,k:p>.55?2:wr()<.55?0:1,s:.72+wr()*.5,a:wr()*PI*2,y:hypot(x,z)<160?land.ground(clamp(x,-126,126),clamp(z,-126,126)):0,woods:1,solid:.5});n++}}
 // hedgerows and woodlots running out to the horizon
 const row=(x0,z0,x1,z1,n,j,s=1)=>{for(let i=0;i<n;i++){const t=(i+r())/n,x=lerp(x0,x1,t)+(r()-.5)*j,z=lerp(z0,z1,t)+(r()-.5)*j;if(abs(z-ROAD)>9)add(x,z,r()<.55?0:r()<.5?1:2,(.7+r()*.6)*s)}};
 const hr=rng(9);for(let i=0;i<34;i++){const a=i/34*PI*2+hr()*.1,d=230+hr()*520,L=60+hr()*150,x=cos(a)*d,z=sin(a)*d,h=hr()<.5?.17:1.74;row(x,z,x+cos(h)*L,z+sin(h)*L,round(L/5),7)}
 for(let i=0;i<9;i++){const a=hr()*PI*2,d=330+hr()*560,x=cos(a)*d,z=sin(a)*d;for(let k=0;k<26;k++)row(x,z,x+(hr()-.5)*70,z+(hr()-.5)*50,1,16)}
 // far pictures
 const ig=new THREE.InstancedBufferGeometry();ig.setAttribute('position',new THREE.Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0],3));ig.setIndex([0,1,2,0,2,3]);
 const iA=new THREE.InstancedBufferAttribute(new Float32Array((list.length+90)*4),4),iB=new THREE.InstancedBufferAttribute(new Float32Array((list.length+90)*4),4);ig.setAttribute('iA',iA);ig.setAttribute('iB',iB);
 const IV=GLSL+`uniform float uNr;attribute vec4 iA,iB;uniform vec3 uFace;varying vec2 vQ;varying vec3 vW,vX,vZ;varying float vF,vR;void main(){vec2 sz=iB.x<.5?vec2(13.,12.8):iB.x<1.5?vec2(10.5,14.8):vec2(8.,14.3);
#ifdef SHD
 vec3 f=normalize(vec3(uSun.x,0.,uSun.z));
#else
 vec3 f=normalize(vec3(uCam.x-iA.x,0.,uCam.z-iA.z));
#endif
 vec3 x=vec3(f.z,0.,-f.x);float a=atan(f.x,f.z)-iB.y,s=mod(floor(a/1.5708+.5),4.);vec3 p=iA.xyz+x*position.x*sz.x*iA.w+vec3(0.,(position.y*sz.y-.3)*iA.w,0.);
 vQ=vec2((position.x+.5+s)/4.,(position.y+iB.x)/3.);vW=p;float t=s*1.5708+iB.y;vX=vec3(cos(iB.y),0.,-sin(iB.y));vZ=vec3(sin(iB.y),0.,cos(iB.y));vF=smoothstep(uNr*.8,uNr,distance(uCam.xz,iA.xz));vR=iB.z;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
 const iu={...U,tC:{value:rtC.texture},tNr:{value:rtN.texture}};
 const im=new THREE.ShaderMaterial({uniforms:iu,vertexShader:IV,fragmentShader:GLSL+LIT+`uniform sampler2D tC,tNr;varying vec2 vQ;varying vec3 vW,vX,vZ;varying float vF,vR;void main(){vec4 c=texture(tC,vQ);if(c.a<.42||dith()>vF)discard;vec4 n=texture(tNr,vQ);c.rgb/=c.a;vec3 m=n.xyz/c.a*2.-1.;m=normalize(vX*m.x+vec3(0.,m.y,0.)+vZ*m.z);
 vec3 a=c.rgb*c.rgb/3.;a*=mix(vec3(.86,.92,.9),vec3(1.22,1.1,.95),vR);gl_FragColor=vec4(fogIt(leafLit(a,m,vW,n.a,.9,1.),vW),1.);}`});
 const pack='#include <packing>\n';
 const imp=new THREE.Mesh(ig,im);imp.frustumCulled=false;imp.castShadow=true;imp.customDepthMaterial=new THREE.ShaderMaterial({uniforms:iu,defines:{SHD:1},side:THREE.DoubleSide,vertexShader:IV,fragmentShader:pack+'uniform sampler2D tC;varying vec2 vQ;void main(){if(texture2D(tC,vQ).a<.45)discard;gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}'});scene.add(imp);
 // close trees
 const MAX=q.fast?5:9,meshes=kinds.map(k=>{const v=GLSL+TV+`uniform float uNr;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);float s=tex.w*step(.01,tex.z);float g=textureLod(tN,vec3(w.xz*.02-uTime*vec2(.09,.03),.2),0.).r-.4;w.xyz+=vec3(.9,-.2,.35)*g*.35*s+(textureLod(tN,vec3(w.xy*.3+uTime*.23,w.z*.3),0.).rgb-.5)*.16*s;
 vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);vC=color;vT=tex;vW=w.xyz;vec3 o=instanceMatrix[3].xyz;vF=smoothstep(uNr*.8,uNr,distance(uCam.xz,o.xz));gl_Position=projectionMatrix*viewMatrix*w;}`;
  const u={...U,tL:{value:tx[k]}};const m=new THREE.ShaderMaterial({uniforms:u,side:THREE.DoubleSide,vertexShader:v.replace('uniform float uTime;`','`').replace(TV,TV.replace('uniform float uTime;','')),fragmentShader:GLSL+LIT+`uniform sampler2D tL;varying vec3 vN,vC,vW;varying vec4 vT;varying float vF;void main(){float l=step(.01,vT.z);vec4 t=texture(tL,vT.xy);if((l>.5&&t.a<.4)||dith()<=vF||l>.5&&dith()>smoothstep(1.,3.2,distance(vW,uCam)))discard;float br=.55+.9*texture(tN,vec3(vT.x*3.,vT.y*.35,.3)).b;vec3 c=vC*mix(vec3(br),t.rgb*t.rgb*2.0+.10,l);
  gl_FragColor=vec4(fogIt(leafLit(c,normalize(vN),vW,mix(.75,vT.z,l),l,shAt(vW+normalize(uCam-vW)*.12)*.75+.25*l),vW),1.);}`});
  const e=new THREE.InstancedMesh(geo[k],m,MAX);e.frustumCulled=false;e.castShadow=false;e.count=0;scene.add(e);return e});
 const mx=new THREE.Matrix4();let shown=[];
 const api={list,meshes,imp,
  get shown(){return shown},
  refresh(owned,site){if(site){const A=site.area,ca=cos(site.turn),sa=sin(site.turn),near=(x,z)=>x>A[0]-7&&x<A[1]+7&&z>A[2]-9&&z<74||site.keep?.some(k=>hypot(x-k[0],z-k[1])<k[2]);shown=[];for(const t of list){if(t.lot||t.need||t.woods||hypot(t.x,t.z)<62)continue;const x=t.x*ca-t.z*sa,z=t.x*sa+t.z*ca;if(abs(z-ROAD)<9||near(x,z))continue;shown.push({...t,x,z,solid:0})}for(const[x,z,k,s]of site.trees)shown.push({x,z,k,s,a:x*3+z,solid:.5});for(const t of shown)t.y=hypot(t.x,t.z)<125?land.ground(t.x,t.z):0;api.put();return}
   shown=list.filter(t=>(!t.lot||!owned.includes(t.lot))&&(!t.need||owned.includes(t.need)));api.put()},
  put(){shown.forEach((t,i)=>{iA.setXYZW(i,t.x,t.y,t.z,t.s);iB.setXYZW(i,t.k,t.a,r(),0)});ig.instanceCount=shown.length;iA.needsUpdate=iB.needsUpdate=true},
  update(cam){const n=[[],[],[]];for(const t of shown){const d=hypot(t.x-cam.position.x,t.z-cam.position.z);if(d<NEAR+1)n[t.k].push([d,t])}let lim=NEAR;const top=q.phone&&cam.position.z<-72?6:MAX;for(const l of n){l.sort((a,b)=>a[0]-b[0]);if(l.length>top)lim=min(lim,l[top][0])}NR.value=min(lim,NR.value+.25);n.forEach((l,k)=>{const m=meshes[k];m.count=min(top,l.length);for(let i=0;i<m.count;i++){const t=l[i][1];mx.makeRotationY(t.a).scale(V(t.s,t.s,t.s)).setPosition(t.x,t.y,t.z);m.setMatrixAt(i,mx)}m.instanceMatrix.needsUpdate=true})}};
 return api}
