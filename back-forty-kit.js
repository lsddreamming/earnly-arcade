// Golden Acres: shared tools. Shapes, solid textures and noise are all made in code, so there are no downloads.
import * as THREE from './arcade-three.module.min.js';
export {THREE};
export const {sin,cos,abs,min,max,floor,sqrt,PI,hypot,atan2,pow,exp,round,sign,random}=Math;
export const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),clamp=(v,a=0,b=1)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
export const rng=s=>()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const hash=(x,y,z=0)=>{let n=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul(z|0,1440662683)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296};
export function vn(x,y){const i=floor(x),j=floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return lerp(lerp(hash(i,j),hash(i+1,j),u),lerp(hash(i,j+1),hash(i+1,j+1),u),v)}
export const fbm=(x,y,o=4)=>{let a=0,w=.5,s=0;for(;o--;){a+=vn(x,y)*w;s+=w;x=x*2.03+17.1;y=y*2.03+9.7;w*=.5}return a/s};

// A tiling block of 3D noise. R soft clouds, G round cells, B fine detail, A coarse blotches.
export const noise3=(()=>{
 const N=64,d=new Uint8Array(N*N*N*4),P=(x,y,z,p,s)=>{const i=floor(x),j=floor(y),k=floor(z),f=x-i,g=y-j,h=z-k,u=f*f*(3-2*f),v=g*g*(3-2*g),w=h*h*(3-2*h),m=(a,b,c)=>hash((a%p)+s*131,(b%p)+s*17,c%p);
  return lerp(lerp(lerp(m(i,j,k),m(i+1,j,k),u),lerp(m(i,j+1,k),m(i+1,j+1,k),u),v),lerp(lerp(m(i,j,k+1),m(i+1,j,k+1),u),lerp(m(i,j+1,k+1),m(i+1,j+1,k+1),u),v),w)};
 const cells=(p,s)=>{const pts=new Float32Array(p*p*p*3);for(let i=0;i<p*p*p;i++)for(let c=0;c<3;c++)pts[i*3+c]=hash(i,c,s);
  return(x,y,z)=>{const i=floor(x),j=floor(y),k=floor(z);let b=9;for(let a=-1;a<2;a++)for(let e=-1;e<2;e++)for(let g=-1;g<2;g++){const I=(i+a+p)%p,J=(j+e+p)%p,K=(k+g+p)%p,q=(K*p*p+J*p+I)*3,X=i+a+pts[q]-x,Y=j+e+pts[q+1]-y,Z=k+g+pts[q+2]-z,r=X*X+Y*Y+Z*Z;if(r<b)b=r}return 1-min(1,sqrt(b))}};
 const w1=cells(5,3),w2=cells(11,5);let o=0;
 for(let k=0;k<N;k++)for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=i/N,y=j/N,z=k/N;
  d[o++]=255*(P(x*4,y*4,z*4,4,1)*.55+P(x*9,y*9,z*9,9,2)*.28+P(x*19,y*19,z*19,19,3)*.17);
  d[o++]=255*clamp(w1(x*5,y*5,z*5)*.66+w2(x*11,y*11,z*11)*.34);
  d[o++]=255*(P(x*16,y*16,z*16,16,4)*.55+P(x*32,y*32,z*32,32,5)*.45);
  d[o++]=255*P(x*5,y*5,z*5,5,6)}
 const t=new THREE.Data3DTexture(d,N,N,N);t.format=THREE.RGBAFormat;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.wrapS=t.wrapT=t.wrapR=THREE.RepeatWrapping;t.generateMipmaps=true;t.unpackAlignment=1;t.needsUpdate=true;return t})();

// Warm lamps that brighten whatever is near them after dark. Shared by the grass, the ground, trees and buildings.
export const LAMP={uLamp:{value:Array.from({length:10},()=>new THREE.Vector4(0,0,0,0))},uLampC:{value:Array.from({length:10},()=>V(1,1,1))},uNight:{value:0},uRoom:{value:0},uRL:{value:Array.from({length:8},()=>new THREE.Vector4(0,0,0,0))},uRC:{value:Array.from({length:8},()=>V())},uRB:{value:[V(),V()]}};
export const LAMPK=`uniform vec4 uLamp[10];uniform vec3 uLampC[10];uniform float uNight;
vec3 lampK(vec3 w){vec3 o=vec3(1.);if(uNight<.01)return o;for(int i=0;i<10;i++){if(uLamp[i].w<=0.)continue;vec3 d=w-uLamp[i].xyz;float q=dot(d,d);o+=uLampC[i]*(uLamp[i].w*uNight/(1.+q*.13)*smoothstep(190.,10.,q));}return o;}
`;
// Inside the house: soft light from the windows, lamps and fire, with darker corners.
const ROOMK=`uniform float uRoom;uniform vec4 uRL[8];uniform vec3 uRC[8];uniform vec3 uRB[2];
vec3 litK(vec3 o,vec3 alb,vec3 w,vec3 n){if(uRoom<.5||any(lessThan(w,uRB[0]))||any(greaterThan(w,uRB[1])))return o*lampK(w);
 vec3 a=w-uRB[0],b=uRB[1]-w,p=max(n,0.),q=max(-n,0.);vec3 k=(1.-.42*exp(-a*4.2)*(1.-p))*(1.-.42*exp(-b*4.2)*(1.-q));float ao=k.x*k.y*k.z;vec3 s=vec3(0.);
 for(int i=0;i<8;i++){if(uRL[i].w<=0.)continue;vec3 d=uRL[i].xyz-w;float r=dot(d,d);s+=uRC[i]*uRL[i].w*clamp(dot(n,d)/sqrt(r+.0001)*.72+.28,0.,1.)/(1.+r*.28);}
 return o*ao+alb*s*ao;}
`;
const LITK='outgoingLight=litK(outgoingLight,diffuseColor.rgb,vLw,inverseTransformDirection(normal,viewMatrix));\n#include <opaque_fragment>';
export const roomPatch=m=>{m.onBeforeCompile=s=>{Object.assign(s.uniforms,LAMP);s.vertexShader='varying vec3 vLw;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLw=(modelMatrix*vec4(transformed,1.)).xyz;');s.fragmentShader='varying vec3 vLw;\n'+s.fragmentShader.replace('void main() {',LAMPK+ROOMK+'void main() {').replace('#include <opaque_fragment>',LITK)};m.customProgramCacheKey=()=>'room'};
// Solid material: colour, wear and bumps come from 3D noise at each vertex's `nc` coordinate, so nothing needs unwrapping.
export function mat({color=0xffffff,rough=.8,metal=0,vary=.35,wear=0,wearColor=0x6b6258,bump=.4,wearRough=.9,emissive=0,side,ei=1}={}){
 const m=new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal,vertexColors:true,emissive,emissiveIntensity:ei,side:side??THREE.FrontSide});
 m.u={uWear:{value:wear}};const wc=new THREE.Color(wearColor);
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,LAMP,m.u,{tN:{value:noise3},uWC:{value:wc}});
  s.vertexShader='attribute vec3 nc;varying vec3 vNc;varying vec3 vLw;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvNc=nc;vLw=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader='precision highp sampler3D;uniform sampler3D tN;uniform float uWear;uniform vec3 uWC;varying vec3 vNc;varying vec3 vLw;float gW;vec4 gN;\n'+LAMPK+ROOMK+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
gN=texture(tN,vNc);vec4 g2=texture(tN,vNc*.31+.37);
gW=smoothstep(1.-uWear,1.12-uWear,g2.r*.55+gN.b*.3+g2.a*.25);
diffuseColor.rgb*=1.+${vary.toFixed(3)}*(gN.r+g2.r+gN.b-1.5);
diffuseColor.rgb=mix(diffuseColor.rgb,uWC*(.55+.9*gN.r),gW);`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=mix(clamp(roughnessFactor+(gN.r-.5)*.25,.04,1.),${wearRough.toFixed(2)},gW);`)
   .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor*=1.-gW;')
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{float hB=(gN.b*.6+gN.r-gW*.7)*${(bump*.004).toFixed(5)};vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);
vec2 dh=clamp(vec2(dFdx(hB),dFdy(hB)),-.004,.004);normal=normalize(abs(dt)*normal+sign(dt)*(dh.x*r1+dh.y*r2));}`)
   .replace('#include <opaque_fragment>',LITK)};
 m.customProgramCacheKey=()=>['kit',vary,bump,wearRough].join();return m}

// Every geometry gets the same attributes: position, normal, color, nc.
const _c=new THREE.Color();
export function prep(g,color=0xffffff,ns=1,grain=false,seed=random()*50){
 if(g.index)g=g.toNonIndexed();const p=g.attributes.position,n=p.count,nc=new Float32Array(n*3),col=g.attributes.color?g.attributes.color.array:new Float32Array(n*3);
 let sx=ns,sy=ns,sz=ns;if(grain){g.computeBoundingBox();const s=g.boundingBox.getSize(V()),m=max(s.x,s.y,s.z);sx=sy=sz=ns*5;if(m===s.x)sx=ns*.35;else if(m===s.y)sy=ns*.35;else sz=ns*.35}
 _c.set(color);for(let i=0;i<n;i++){nc[i*3]=p.getX(i)*sx+seed;nc[i*3+1]=p.getY(i)*sy+seed*1.7;nc[i*3+2]=p.getZ(i)*sz+seed*.6;if(!g.attributes.color){col[i*3]=_c.r;col[i*3+1]=_c.g;col[i*3+2]=_c.b}}
 const o=new THREE.BufferGeometry();o.setAttribute('position',p);o.setAttribute('normal',g.attributes.normal);o.setAttribute('color',new THREE.BufferAttribute(col,3));o.setAttribute('nc',new THREE.BufferAttribute(nc,3));return o}
export const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d),cyl=(a,b,h,n=14)=>new THREE.CylinderGeometry(a,b,h,n),ball=(r,a=18,b=12)=>new THREE.SphereGeometry(r,a,b),tor=(r,t,a=10,b=32,arc=PI*2)=>new THREE.TorusGeometry(r,t,a,b,arc);
export const M4=(x=0,y=0,z=0,rx=0,ry=0,rz=0,s=1)=>new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),typeof s==='number'?V(s,s,s):s);

// Collects parts by material and merges them, so a whole building is only a few draws.
export class Batch{
 constructor(){this.by=new Map()}
 add(m,g,mx,color=0xffffff,ns=1,grain=false){g=prep(g,color,ns,grain);if(mx)g.applyMatrix4(mx);if(!this.by.has(m))this.by.set(m,[]);this.by.get(m).push(g);return this}
 board(m,x,y,z,w,h,d,color,rx=0,ry=0,rz=0,ns=1){return this.add(m,box(w,h,d),M4(x,y,z,rx,ry,rz),color,ns,true)}
 // a round bar between two points
 rod(m,a,b,r,color,r2=r,ns=1){a=V(...a);b=V(...b);const d=b.clone().sub(a),l=d.length(),q=new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize());return this.add(m,cyl(r2,r,l,12),new THREE.Matrix4().compose(a.add(b).multiplyScalar(.5),q,V(1,1,1)),color,ns,true)}
 build(shadow=true){const g=new THREE.Group();for(const[m,l]of this.by){let n=0;for(const x of l)n+=x.attributes.position.count;const o=new THREE.BufferGeometry();
   for(const k of['position','normal','color','nc']){const a=new Float32Array(n*3);let i=0;for(const x of l){a.set(x.attributes[k].array,i);i+=x.attributes[k].array.length}o.setAttribute(k,new THREE.BufferAttribute(a,3))}
   const e=new THREE.Mesh(o,m);e.castShadow=shadow;e.receiveShadow=true;g.add(e)}return g}}

// ---------- sculpting: describe a soft shape as a distance function and skin it ----------
export const smin=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k*.25};
export const cap=(x,y,z,a,b,r,r2=r)=>{const bx=b[0]-a[0],by=b[1]-a[1],bz=b[2]-a[2],px=x-a[0],py=y-a[1],pz=z-a[2],t=clamp((px*bx+py*by+pz*bz)/(bx*bx+by*by+bz*bz||1));return hypot(px-bx*t,py-by*t,pz-bz*t)-lerp(r,r2,t)};
export const rbox=(x,y,z,cx,cy,cz,w,h,d,r)=>{const a=abs(x-cx)-w+r,b=abs(y-cy)-h+r,c=abs(z-cz)-d+r;return hypot(max(a,0),max(b,0),max(c,0))+min(max(a,b,c),0)-r};
export const ell=(x,y,z,cx,cy,cz,a,b,c)=>{const X=(x-cx)/a,Y=(y-cy)/b,Z=(z-cz)/c,k=hypot(X,Y,Z);return(k-1)*min(a,b,c)};
export function sculpt(f,lo,hi,s,color){
 const nx=Math.ceil((hi[0]-lo[0])/s)+1,ny=Math.ceil((hi[1]-lo[1])/s)+1,nz=Math.ceil((hi[2]-lo[2])/s)+1,D=new Float32Array(nx*ny*nz),id=(i,j,k)=>i+nx*(j+ny*k);
 for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)D[id(i,j,k)]=f(lo[0]+i*s,lo[1]+j*s,lo[2]+k*s);
 const vid=new Int32Array(nx*ny*nz).fill(-1),pos=[];
 for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){let c=0,X=0,Y=0,Z=0,m=0;
  for(let q=0;q<8;q++)if(D[id(i+(q&1),j+(q>>1&1),k+(q>>2))]<0)m|=1<<q;if(!m||m===255)continue;
  for(let a=0;a<8;a++)for(const b of[1,2,4]){if(a&b)continue;const e=a|b;if((m>>a&1)===(m>>e&1))continue;const da=D[id(i+(a&1),j+(a>>1&1),k+(a>>2))],db=D[id(i+(e&1),j+(e>>1&1),k+(e>>2))],t=da/(da-db);X+=(a&1)+(b===1?t:0);Y+=(a>>1&1)+(b===2?t:0);Z+=(a>>2)+(b===4?t:0);c++}
  vid[id(i,j,k)]=pos.length/3;pos.push(lo[0]+(i+X/c)*s,lo[1]+(j+Y/c)*s,lo[2]+(k+Z/c)*s)}
 const ix=[],quad=(a,b,c,d,fl)=>fl?ix.push(a,c,b,a,d,c):ix.push(a,b,c,a,c,d);
 for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const o=D[id(i,j,k)]<0;
  if(o!==D[id(i+1,j,k)]<0)quad(vid[id(i,j-1,k-1)],vid[id(i,j,k-1)],vid[id(i,j,k)],vid[id(i,j-1,k)],!o);
  if(o!==D[id(i,j+1,k)]<0)quad(vid[id(i-1,j,k-1)],vid[id(i-1,j,k)],vid[id(i,j,k)],vid[id(i,j,k-1)],!o);
  if(o!==D[id(i,j,k+1)]<0)quad(vid[id(i-1,j-1,k)],vid[id(i,j-1,k)],vid[id(i,j,k)],vid[id(i-1,j,k)],!o)}
 const n=pos.length/3,P=new Float32Array(ix.length*3),N=new Float32Array(ix.length*3),C=color&&new Float32Array(ix.length*3),nr=new Float32Array(n*3),cc=new Float32Array(n*3),e=s*.5;
 for(let i=0;i<n;i++){const x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2],a=f(x+e,y,z)-f(x-e,y,z),b=f(x,y+e,z)-f(x,y-e,z),c=f(x,y,z+e)-f(x,y,z-e),l=hypot(a,b,c)||1;nr[i*3]=a/l;nr[i*3+1]=b/l;nr[i*3+2]=c/l;if(C){_c.set(color(x,y,z,b/l));cc[i*3]=_c.r;cc[i*3+1]=_c.g;cc[i*3+2]=_c.b}}
 ix.forEach((v,i)=>{for(let q=0;q<3;q++){P[i*3+q]=pos[v*3+q];N[i*3+q]=nr[v*3+q];if(C)C[i*3+q]=cc[v*3+q]}});
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));if(C)g.setAttribute('color',new THREE.BufferAttribute(C,3));return g}
// mix two hex colours
const _a=new THREE.Color(),_b=new THREE.Color();
export const mixc=(a,b,t)=>'#'+_a.set(a).lerp(_b.set(b),clamp(t)).getHexString();
