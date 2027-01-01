// Golden Acres: sky, sun and clouds. Clouds are marched through 3D noise into a picture of the whole sky a piece at a time,
// then two pictures are blended, so detailed clouds that drift and change light cost almost nothing per frame.
import {THREE,V,noise3,lerp,clamp,sin,cos,PI} from './back-forty-kit.js';
const KEY=[ // sun height in degrees: zenith, horizon, sunlight
 [-12,[.014,.030,.085],[.050,.075,.135],[.34,.46,.70]],
 [-5,[.018,.036,.105],[.10,.095,.165],[.10,.14,.22]],
 [-3,[.032,.056,.155],[.36,.21,.22],[0,0,0]],
 [1,[.075,.14,.34],[1.02,.44,.20],[1.9,.74,.27]],
 [8,[.10,.22,.50],[1.08,.68,.38],[4.3,2.4,1.0]],
 [15,[.095,.25,.58],[.88,.76,.64],[5.0,3.3,1.75]],
 [22,[.085,.25,.62],[.70,.76,.80],[5.5,4.3,2.9]],
 [60,[.065,.22,.62],[.50,.70,.92],[5.9,5.2,4.3]]];
export const light={sun:V(0,1,0),sunC:V(),zen:V(),hor:V(),amb:V(),fog:new THREE.Color(),day:1,rain:0};
const _r=V();
export function setTime(h){
 const a=PI*(h-6)/14.6,e=clamp(56*sin(a),-12,60),er=e*PI/180;light.sun.set(cos(a)*cos(er)*.94,sin(er),(.34+.5*sin(a))*cos(er)).normalize(); light.elev=e;if(e<-3)light.sun.set(-.42,.50,.66).normalize();else light.sun.y=Math.max(light.sun.y,.025);
 let i=0;while(i<KEY.length-2&&e>KEY[i+1][0])i++;const A=KEY[i],B=KEY[i+1],t=clamp((e-A[0])/(B[0]-A[0]));
 ['zen','hor','sunC'].forEach((k,j)=>light[k].set(...A[j+1].map((v,c)=>lerp(v,B[j+1][c],t))));
 if(light.rain>0){const k=light.rain,d=clamp((e+3)/12);light.sunC.multiplyScalar(1-.80*k);light.zen.lerp(_r.set(.26,.31,.37).multiplyScalar(.12+.88*d),.85*k);light.hor.lerp(_r.set(.42,.47,.50).multiplyScalar(.12+.88*d),.85*k)}
 light.amb.copy(light.zen).lerp(light.hor,.42);light.day=clamp((e+3)/12);
 light.fog.setRGB(light.hor.x*.80+light.zen.x*.1,light.hor.y*.84+light.zen.y*.1,light.hor.z*.88+light.zen.z*.1)}
const SKY=`uniform vec3 uSun,uSunC,uZen,uHor;
vec3 skyCol(vec3 d){float h=max(d.y,0.),m=max(dot(d,uSun),0.),low=1.-smoothstep(.05,.42,uSun.y);
 vec3 c=mix(uZen,uHor,pow(1.-h,4.6));float a=.5+.5*dot(normalize(d.xz+1e-4),normalize(uSun.xz));
 c=mix(c,c*vec3(.72,.86,1.12),low*(1.-a)*.75);
 c+=uSunC*(pow(m,5.)*.035*(1.+low*1.6)+pow(m,40.)*.10+pow(m,400.)*.35);return c;}`;
const VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
export function makeSky(renderer,q){
 const W=q.sky,H=W/4,TX=q.fast?4:16,TY=q.fast?2:q.phone?8:4,U={uSun:{value:V()},uSunC:{value:V()},uZen:{value:V()},uHor:{value:V()},tN:{value:noise3},uOff:{value:0},uWet:{value:0}};
 const rt=()=>{const t=new THREE.WebGLRenderTarget(W,H,{depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});t.texture.wrapS=THREE.RepeatWrapping;return t};
 let A=rt(),B=rt(),tile=-1,wait=0,mixT=1;
 const bake=new THREE.ShaderMaterial({uniforms:U,depthTest:false,depthWrite:false,vertexShader:VS,fragmentShader:`precision highp sampler3D;uniform sampler3D tN;uniform float uOff,uWet;varying vec2 vUv;${SKY}
const float LO=1300.,HI=4300.;
float shape(vec3 p,int lod){float hf=(p.y-LO)/(HI-LO);if(hf<0.||hf>1.)return 0.;vec2 w=p.xz+vec2(uOff,uOff*.35);
 vec4 wp=textureLod(tN,vec3(w*.00013,.77),0.);w+=(wp.ra-.5)*1900.;
 float big=textureLod(tN,vec3(w*.000060,.21),0.).a*.60+textureLod(tN,vec3(w*.00017,.63),0.).a*.40;
 float cov=smoothstep(.545-.23*uWet,.80-.22*uWet,big-.16*(1.-smoothstep(1500.,5200.,length(p.xz))));if(cov<=0.)return 0.;
 float top=.10+.95*cov,prof=smoothstep(0.,.03,hf)*(1.-smoothstep(top*.45,top,hf));
 vec3 q=vec3(w.x,p.y,w.y);float puff=textureLod(tN,q*.00026,0.).g;
 float d=min(1.,cov*2.4)*prof-(1.-puff)*1.25+.10;if(d<=-.45)return 0.;if(lod==0)return d>-.35?.01:0.;if(lod==1)return clamp(d*4.,0.,1.);
 float det=textureLod(tN,q*.00095+.3,0.).g*.58+textureLod(tN,q*.0031,0.).g*.42;
 return clamp((d-(.72-det)*1.15)*6.,0.,1.);}
float hg(float m,float g){return (1.-g*g)/pow(1.+g*g-2.*g*m,1.5)*.0796;}
void main(){float az=vUv.x*6.2831853,el=pow(vUv.y,1.6)*1.5707963;vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));
 vec3 sky=skyCol(d),col=vec3(0.);float T=1.,dy=max(d.y,.012);
 float wis=texture(tN,vec3(d.xz/(dy+.25)*vec2(.22,.9)+uOff*.00002,.4)).r*.6+texture(tN,vec3(d.xz/(dy+.25)*vec2(.8,3.4),.8)).r*.4;
 sky=mix(sky,uHor*.72+uSunC*.055,smoothstep(.54,.78,wis)*.30*smoothstep(.04,.3,d.y));
 float t0=LO/dy,t1=min(HI/dy,46000.);
 if(t0<42000.){float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float mu=dot(d,uSun);
  float ph=mix(hg(mu,.62),hg(mu,-.18),.55)*3.1+.42,far=0.,fw=0.,t=t0+j*clamp(t0*.012,18.,200.);
  for(int i=0;i<150;i++){if(T<.02||t>t1)break;vec3 p=d*t;float st=clamp(t*.0085,18.,200.);
   if(shape(p,0)<=0.){t+=st*3.;continue;}float s=shape(p,2);
   if(s>.004){float od=0.,l=55.;for(int k=0;k<5;k++){od+=shape(p+uSun*l,k<3?2:1)*l*.9;l*=1.95;}
    float hf=(p.y-LO)/(HI-LO),b=exp(-od*.0050)+.34*exp(-od*.0010),pw=1.-.5*exp(-s*4.);
    vec3 L=uSunC*b*ph*pw*.44+mix(uHor*.30+uZen*.15,uZen*.40+uHor*.52,clamp(hf*2.2,0.,1.));
    float a=1.-exp(-s*st*.016);col+=T*a*L;far+=T*a*t;fw+=T*a;T*=1.-a;}
   t+=st;}
  if(fw>0.){float fd=far/fw,hz=1.-exp(-fd*.000036);col=mix(col,sky*fw,hz);}
  float e=smoothstep(.012,.05,d.y);col*=e;T=mix(1.,T,e);}
 vec3 o=sky*T+col;gl_FragColor=vec4(sqrt(clamp(o/8.,0.,1.)),T);}`});
 const qs=new THREE.Scene(),qc=new THREE.OrthographicCamera(-1,1,1,-1,0,1),quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),bake);quad.frustumCulled=false;qs.add(quad);
 const snap=()=>{U.uWet.value=light.rain;U.uSun.value.copy(light.sun);U.uSunC.value.copy(light.sunC);U.uZen.value.copy(light.zen);U.uHor.value.copy(light.hor)};
 const step=()=>{const x=tile%TX,y=tile/TX|0;B.scissorTest=true;B.scissor.set(x*W/TX,y*H/TY,W/TX,H/TY);const old=renderer.getRenderTarget(),au=renderer.shadowMap.autoUpdate,ac=renderer.autoClear;renderer.shadowMap.autoUpdate=false;renderer.autoClear=false;renderer.setRenderTarget(B);renderer.render(qs,qc);renderer.setRenderTarget(old);renderer.shadowMap.autoUpdate=au;renderer.autoClear=ac;if(++tile>=TX*TY){tile=-1;[A,B]=[B,A];D.tA.value=A.texture;D.tB.value=B.texture;mixT=0;return true}return false};
 const D={tA:{value:null},tB:{value:null},uMix:{value:1},uSun:{value:light.sun},uSunC:{value:light.sunC},uZen:{value:light.zen},uHor:{value:light.hor},uGround:{value:V(.10,.12,.05)},uStar:{value:0}};
 const dome=new THREE.Mesh(new THREE.SphereGeometry(900,48,32),new THREE.ShaderMaterial({uniforms:D,side:THREE.BackSide,depthWrite:false,vertexShader:'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader:`uniform sampler2D tA,tB;uniform float uMix,uStar;uniform vec3 uGround;varying vec3 vD;${SKY}
void main(){vec3 d=normalize(vD);vec2 u=vec2(atan(d.z,d.x)/6.2831853,pow(asin(clamp(d.y,.0001,1.))/1.5707963,.625));
 vec4 a=textureLod(tA,u,0.),b=textureLod(tB,u,0.);vec4 c=mix(b,a,uMix);vec3 o=c.rgb*c.rgb*8.;float m=dot(d,uSun);
 o+=uSunC*c.a*c.a*smoothstep(.99965,.9998,m)*14.;
 if(uStar>0.&&d.y>0.){vec3 q=d*130.,i=floor(q),h=fract(sin(vec3(dot(i,vec3(12.99,78.23,37.72)),dot(i,vec3(39.35,11.14,83.15)),dot(i,vec3(73.16,52.24,9.15))))*43758.55);float z=fract(h.x*17.3+h.y*9.1);o+=mix(vec3(.75,.85,1.1),vec3(1.1,.95,.75),h.z)*smoothstep(.22,.03,length(fract(q)-.25-h*.5))*step(.955,z)*(.25+6.*pow((z-.955)/.045,5.))*uStar*c.a*c.a*smoothstep(0.,.25,d.y)*1.9;}
 if(d.y<0.)o=mix(o,uGround*(uZen*.8+uSunC*.35*max(uSun.y,0.)),smoothstep(0.,-.12,d.y));gl_FragColor=vec4(o,1.);}`}));
 dome.frustumCulled=false;dome.renderOrder=5;
 const envS=new THREE.Scene(),pm=new THREE.PMREMGenerator(renderer);let env=null;
 const sky={dome,off:0,
  all(){D.uStar.value=clamp((-1-light.elev)/5);snap();U.uOff.value=sky.off;tile=0;while(!step());mixT=1;D.uMix.value=1;D.tB.value=A.texture},
  env(scene){const old=dome.parent;envS.add(dome);const e=pm.fromScene(envS,0,1,1000);old?.add(dome);scene.environment=e.texture;env?.dispose();env=e},
  update(dt,scene){sky.off+=dt*9;mixT=Math.min(1,mixT+dt/5);D.uMix.value=mixT*mixT*(3-2*mixT);D.uStar.value=clamp((-1-light.elev)/5);
   if(tile>=0){if(step())sky.env(scene)}else if(mixT>=1&&(wait-=dt)<0){wait=3;snap();U.uOff.value=sky.off;tile=0}}};
 return sky}
