// Every sound is made live from shaped noise and simple tones: no audio files.
// Chain: layers -> bus -> compressor -> soft ceiling -> speakers, so it can get loud but never clips.
const {min,max,sin,cos,abs,PI,random,exp,pow,tanh}=Math,cl=(v,a=0,b=1)=>max(a,min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
export function buildSound(ac){
 const SR=ac.sampleRate,now=()=>ac.currentTime;
 // ----- source material (loops are cross-faded so there is no seam) -----
 const loop=(sec,ch,fill)=>{const n=sec*SR|0,f=SR*.25|0,b=ac.createBuffer(ch,n,SR);for(let c=0;c<ch;c++){const t=new Float32Array(n+f);fill(t,c);const d=b.getChannelData(c);for(let i=0;i<n;i++)d[i]=t[i];for(let i=0;i<f;i++){const k=i/f;d[i]=t[i]*Math.sqrt(k)+t[n+i]*Math.sqrt(1-k)}}return b};
 const norm=(t,p)=>{let m=0;for(const v of t)m=max(m,abs(v));for(let i=0;i<t.length;i++)t[i]*=p/m};
 const white=loop(3,2,t=>{for(let i=0;i<t.length;i++)t[i]=random()*1.6-.8});
 const pink=loop(5,2,t=>{let a=0,b=0,c=0;for(let i=0;i<t.length;i++){const w=random()*2-1;a=.99765*a+w*.099046;b=.963*b+w*.2965164;c=.57*c+w*1.0526913;t[i]=a+b+c+w*.1848}norm(t,.8)});
 const brown=loop(7,2,t=>{let a=0;for(let i=0;i<t.length;i++){a=(a+.02*(random()*2-1))/1.0015;t[i]=a}norm(t,.8)});
 // Snow is dry. It is thousands of separate crystals breaking, never a smooth hiss (that reads as water) and never a
 // ringing tone (that reads as bubbles). Each grain is a tiny burst of raw noise with a hard start, and they come in uneven clumps.
 const grains=(t,per,lo,hi,clump,bright)=>{let c=1,next=0;for(let k=0,i=0;;k++){if(i>=next){c=random()<.32?.12+random()*.3:.7+random()*1.6;next=i+SR*(clump*(.4+random()*1.3))}i+=-Math.log(1-random()*.999)*SR/(per*c);if(i>=t.length)break;const a=(.22+pow(random(),3)*.8)*Math.sqrt(c),d=SR*(lo+pow(random(),2)*(hi-lo));let q=0;for(let j=0;j<d*3.5&&(i|0)+j<t.length;j++){const w=random()*2-1,y=w-q*bright;q=w;t[(i|0)+j]+=a*exp(-j/d)*y}}norm(t,2.2);for(let i=0;i<t.length;i++)t[i]=.95*tanh(t[i])};
 const crunch=loop(4,2,t=>grains(t,300,.0006,.0034,.045,.75)); // fine, crisp top layer
 const chew=loop(4,2,t=>{grains(t,85,.004,.014,.075,0);let a=0,b=0;for(let i=0;i<t.length;i++){a+=(t[i]-a)*.16;b+=(a-b)*.16;t[i]=b}norm(t,1.9);for(let i=0;i<t.length;i++)t[i]=.95*tanh(t[i])}); // the packed snow squashing underneath
 // grit: irregular stick and slip, used to roughen the ice scrape
 const grit=loop(4,1,t=>{let v=0,g=0,n=0;for(let i=0;i<t.length;i++){if(n--<=0){n=SR/(26+random()*70);g=.25+random()*.75}v+=(g-v)*.004;t[i]=v*(.8+.2*random())}});
 // board chatter: quick uneven knocks, 16 a second at normal rate
 const chat=loop(2,1,t=>{for(let k=0;k<t.length/SR*16;k++){const i=(k+random()*.28)/16*SR|0,a=.45+random()*.55,f=.021+random()*.006;for(let j=0;j<SR*.045&&i+j<t.length;j++)t[i+j]+=a*(exp(-j/(SR*.007))*sin(j*f)+.35*exp(-j/(SR*.0022))*(random()*2-1))}norm(t,.8)});
 // ----- mixer -----
 const G=(v=0,to)=>{const g=ac.createGain();g.gain.value=v;if(to)g.connect(to);return g},F=(type,f,q,to)=>{const n=ac.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;if(to)n.connect(to);return n},P=(p,to)=>{const n=ac.createStereoPanner?ac.createStereoPanner():G(1);if(n.pan)n.pan.value=p;n.connect(to);return n};
 const out=G(1,ac.destination),lim=ac.createWaveShaper(),cv=new Float32Array(2049);for(let i=0;i<2049;i++){const x=i/1024-1;cv[i]=abs(x)<.6?x:Math.sign(x)*(.6+.34*tanh((abs(x)-.6)/.34))}lim.curve=cv;lim.connect(out);
 const comp=ac.createDynamicsCompressor();comp.threshold.value=-12;comp.knee.value=10;comp.ratio.value=4;comp.attack.value=.009;comp.release.value=.18;comp.connect(lim);
 const bus=G(.95,comp),world=G(1,bus),fx=G(1,bus);
 // the echo of a wide valley
 const ir=ac.createBuffer(2,SR*2.8|0,SR);for(let c=0;c<2;c++){const d=ir.getChannelData(c);let l=0;for(let i=0;i<d.length;i++){const t=i/SR,k=mix(.30,.05,cl(t/2));l+=((random()*2-1)-l)*k;let e=exp(-t*1.9)*cl((t-.09)/.12);for(const[q,a]of[[.34+c*.05,1.5],[.78-c*.07,1.0],[1.35+c*.09,.7]])e+=a*exp(-pow((t-q)/.05,2))*.6;d[i]=l*e}}
 const conv=ac.createConvolver();conv.buffer=ir;const echo=G(.0,conv);echo.gain.value=1;conv.connect(G(.34,bus));
 const src=(b,to,r=1)=>{const s=ac.createBufferSource();s.buffer=b;s.loop=true;s.playbackRate.value=r;s.connect(to);s.start(0,random()*b.duration*.9);return s};
 const set=(p,v,t=.08)=>p.setTargetAtTime(v,now(),t);
 // ----- 1. under the board -----
 const ground=G(0,world),pan=P(0,ground);
 const powG=G(0,pan),powL=F('lowpass',1200,.4,powG),powB=F('highpass',240,.5,powL);const powS=src(chew,powB);
 const cruG=G(0,pan),cruL=F('lowpass',3000,.5,cruG),cruH=F('highpass',900,.6,cruL),cruS=src(crunch,cruH);
 const iceG=G(0,pan),iceA=G(.25,iceG),iceB=F('bandpass',2600,1.1,iceA),iceC=G(.5,iceA),iceD=G(.32,iceA);const r1=F('bandpass',3900,9,iceC),r2=F('bandpass',5700,12,iceD);const iw=F('highpass',900,.6,iceB);iw.connect(r1);iw.connect(r2);src(white,G(.16,iw));src(crunch,G(1.5,iw),1.75);src(crunch,G(1.1,iw),1.31);const gr=src(grit,iceA.gain);
 const chG=G(0,pan),chF=F('bandpass',420,.7,chG),chS=src(chat,chF);
 const railG=G(0,world),rA=F('bandpass',780,7,railG),rB=F('bandpass',1730,11,railG),rC=F('bandpass',3150,9,railG),rM=G(.3);rM.connect(rA);rM.connect(rB);rM.connect(rC);src(white,rM);src(grit,rM.gain);
 // ----- 2. wind -----
 const wLo=G(0,world),wLf=F('bandpass',210,1.3,wLo);src(pink,wLf,.8);
 const wMi=G(0,world),gu=G(.55,wMi),wMf=F('bandpass',500,2.2,gu);src(pink,wMf);const gN=loop(9,1,t=>{let v=0,g=0,n=0;for(let i=0;i<t.length;i++){if(n--<=0){n=SR*(.12+random()*.7);g=random()*2-1}v+=(g-v)*.00022;t[i]=v}});src(gN,G(.55,gu.gain));src(gN,G(190,wMf.frequency),.7);
 const wHi=G(0,world),wH1=F('bandpass',1900,8,wHi),wH2=F('bandpass',2750,11,wHi);src(pink,wH1,1.13);src(pink,wH2,.93);
 const lfo=(f,a,p)=>{const o=ac.createOscillator(),g=G(a);o.frequency.value=f;o.connect(g);for(const x of p)g.connect(x);o.start()};lfo(.23,170,[wH1.frequency]);lfo(.31,-240,[wH2.frequency]);lfo(.17,60,[wMf.frequency]);
 const swG=G(0,world),swF=F('bandpass',900,1.1,swG);src(white,swF);
 // ----- avalanche chasing behind -----
 const avG=G(0,world),avF=F('lowpass',90,.7,avG);src(brown,avF,.8);const avC=G(0,world),avH=F('bandpass',420,.5,avC);src(chew,avH,.55);src(crunch,avH,.5);
 // ----- 4. the mountain itself -----
 const amb=G(0,bus),aL=P(-.9,amb),aR=P(.9,amb),a1=G(.5,aL),a2=G(.5,aR),f1=F('bandpass',300,.6,a1),f2=F('bandpass',400,.6,a2);src(brown,f1);src(brown,f2,.87);lfo(.053,.26,[a1.gain]);lfo(.071,.26,[a2.gain]);
 const howl=G(0,echo),hF=F('bandpass',430,10,howl);src(pink,hF,.7);lfo(.087,120,[hF.frequency]);
 // ----- one-shots -----
 const hit=(b,{type='bandpass',f=1000,f2=0,q=1,v=.3,a=.002,d=.2,p=0,to=fx,rate=1,at=0,send=0})=>{const t=now()+at,s=ac.createBufferSource(),fl=F(type,f,q),g=G(0);s.buffer=b;s.playbackRate.value=rate;fl.frequency.setValueAtTime(f,t);if(f2)fl.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0004,t+a+d);g.gain.linearRampToValueAtTime(0,t+a+d+.02);s.connect(fl);fl.connect(g);const o=p?P(p,to):to;g.connect(o);if(send){const e=G(send,echo);g.connect(e)}s.start(t,random()*(b.duration-1));s.stop(t+a+d+.05)};
 const ping=(f,{f2=0,type='sine',v=.2,a=.002,d=.2,to=fx,at=0,p=0,send=0})=>{const t=now()+at,o=ac.createOscillator(),g=G(0);o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0004,t+a+d);g.gain.linearRampToValueAtTime(0,t+a+d+.02);o.connect(g);g.connect(p?P(p,to):to);if(send)g.connect(G(send,echo));o.start(t);o.stop(t+a+d+.05)};
 let crk=0,rus=2,shd=0,wasAir=false;
 const rustle=(p,v,d)=>{hit(crunch,{type:'highpass',f:2600,q:.4,v:v*.75,a:d*.35,d,p,rate:.62})};
 return{ac,out,
  // s: {on, v (m/s), lean 0-1, side -1..1, brake, ice 0-1, bump 0-1, air, rail, log, spin (rad/s), ang, near 0-1, menu}
  update(s,dt){const k=cl((s.v-6)/32),k2=k*k,on=s.on?1:0,gnd=on&&!s.air&&!s.rail?1:0,ed=cl(s.lean*s.lean*.85+s.brake*.9),mv=cl(s.v/16),i=cl(s.ice);
   if(s.air!==wasAir){wasAir=s.air}
   // leaves the snow: silent in about 25 ms. Touches down: back just as fast
   set(ground.gain,gnd,gnd?.02:.008);if(pan.pan)set(pan.pan,cl(s.side*.35,-.5,.5),.1);
   const pw=Math.sqrt(1-i),ic=Math.sqrt(i);
   set(powG.gain,pw*mv*(.24+.62*ed),.05);set(powL.frequency,700+500*k+1500*ed,.07);set(powS.playbackRate,.72+.45*k+.18*ed,.1);set(cruG.gain,pw*mv*(.13+.62*ed),.04);set(cruL.frequency,2600+6800*ed,.07);set(cruS.playbackRate,.78+.32*k+.20*ed,.1);
   set(iceG.gain,ic*mv*(.26+.66*ed),.05);set(iceB.frequency,1700+1900*ed+600*k,.07);set(r1.frequency,2900+1000*ed,.07);set(r2.frequency,4300+1300*ed,.07);set(gr.playbackRate,.6+.9*k,.1);
   set(chG.gain,cl(max(s.bump,i*.55)*k*1.5)*.42,.07);set(chS.playbackRate,.62+.95*k,.1);set(chF.frequency,330+260*k+260*i,.1);
   set(railG.gain,on&&s.rail?(s.log?.20:.62)*mv:0,s.rail?.02:.012);set(rA.frequency,s.log?260:640+260*k,.05);set(rB.frequency,s.log?520:1500+420*k,.05);
   const up=s.air?1.25:1;set(wLo.gain,(on?.10+.12*k:.09)*up,.25);set(wLf.frequency,190+150*k,.25);set(wMi.gain,on*(.10+.42*k2)*up,.2);set(wMf.frequency,360+760*k,.2);set(wHi.gain,on*pow(k,5)*1.1*up,.25);set(wH1.frequency,1500+1500*k,.25);set(wH2.frequency,2200+1900*k,.25);
   const sp=cl(abs(s.spin)/9);set(swG.gain,on&&s.air?sp*sp*(.10+.20*(.5+.5*cos(s.ang*2))):0,.03);set(swF.frequency,650+1300*sp*(.6+.4*cos(s.ang*2)),.03);
   set(avG.gain,on*pow(s.near,1.4)*.42,.2);set(avF.frequency,70+150*s.near,.3);set(avC.gain,on*pow(s.near,1.6)*.55,.2);
   set(amb.gain,s.on?.20:.50,.6);set(howl.gain,.42*cl(sin(now()*.19)*1.6-.55),.8);
   if((rus-=dt)<0){rus=5+random()*8;rustle(random()*1.6-.8,s.on?.055:.075,1.1+random()*1.2)}
   // boots and bindings flexing in a hard turn
   if(gnd&&s.lean>.72&&(crk-=dt)<0){crk=.55+random()*1.1;const n=5+random()*6|0;let t=0,st=.011+random()*.007;const f=620+random()*500;for(let j=0;j<n;j++){hit(white,{f:f*(1+j*.03),q:9,v:.16*(.5+random()*.5),a:.0008,d:.012,at:t});t+=st*=(.9+random()*.32)}}
  },
  pop(big){hit(white,{f:2300,q:1.3,v:.42,a:.0006,d:.016});hit(white,{f:900,q:4,v:.5,a:.0008,d:.03});ping(330,{f2:150,v:.26,a:.001,d:.07});hit(crunch,{f:2600,q:.5,v:big?.5:.32,a:.002,d:.08})},
  land(k,ice,bump){const v=.30+.70*k,T=now();world.gain.cancelScheduledValues(T);world.gain.setTargetAtTime(1-.55*k,T,.006);world.gain.setTargetAtTime(1,T+.10+.12*k,.16); // the rest dips for a moment so the hit lands
   ping(205,{f2:88,type:'triangle',v:.55*v,a:.002,d:.10+.08*k,send:.2});ping(112,{f2:46,v:.60*v,a:.002,d:.13+.13*k,send:.12});ping(62,{f2:38,v:.45*k,a:.004,d:.24});hit(chew,{type:'lowpass',f:300,q:.6,v:1.5*v,a:.002,d:.11+.08*k,rate:.4,send:.15*k});
   if(ice<.75){const w=1-ice;hit(chew,{type:'lowpass',f:1150,q:.5,v:1.5*v*w,a:.0015,d:.10+.09*k,rate:.8});hit(chew,{f:520,q:.7,v:1.4*v*w,a:.001,d:.07,rate:.55});hit(crunch,{type:'highpass',f:1500,q:.4,v:1.2*v*w,a:.001,d:.06+.06*k});hit(crunch,{type:'highpass',f:2400,q:.4,v:.5*v*w,a:.03,d:.22+.38*k,at:.05,rate:.8,p:-.5});hit(crunch,{type:'highpass',f:2400,q:.4,v:.5*v*w,a:.05,d:.20+.36*k,at:.07,rate:.72,p:.5})}
   if(ice>.25){hit(white,{f:2100,q:2.6,v:1.5*v*ice,a:.0005,d:.035,send:.5});for(const[f,a,d]of[[1240,.17,.07],[1873,.13,.055],[2690,.09,.04]])ping(f,{v:a*v*ice,a:.0006,d,send:.4});for(let j=0;j<7;j++)ping(3000+random()*4200,{v:.035*v*ice,a:.0008,d:.05+random()*.07,at:.03+random()*.32,p:random()*1.4-.7})}},
  rail(log){if(log){hit(white,{f:480,q:3,v:.7,a:.001,d:.06,send:.2});ping(190,{f2:120,v:.3,a:.001,d:.1});return}for(const[f,a,d]of[[523,.10,.30],[1187,.09,.24],[2041,.06,.17],[3120,.04,.11]])ping(f*(1+random()*.02),{v:a,a:.0008,d,send:.35});hit(white,{f:2600,q:1.4,v:.35,a:.0005,d:.02})},
  crash(){ping(96,{f2:34,v:.7,a:.003,d:.4,send:.4});for(let j=0;j<5;j++){const at=j*.13+random()*.03,v=pow(.72,j);hit(chew,{type:'lowpass',f:1000,q:.5,v:1.2*v,a:.002,d:.11,at,rate:.6+random()*.3,p:random()-.5});hit(crunch,{type:'highpass',f:1300,q:.4,v:.85*v,a:.002,d:.16,at,p:random()-.5})}},
  whoosh(p,v){hit(pink,{f:620,q:1.6,v:.55*v,a:.06,d:.13,p:cl(p,-.9,.9)});rustle(cl(p,-.9,.9),.12*v,.45)},
  ring(n){const f=[1568,1760,1976,2349,2637][n%5];ping(f,{v:.055,a:.0008,d:.16});ping(f*2.76,{v:.022,a:.0006,d:.06});hit(white,{f:5200,q:2,v:.05,a:.0005,d:.008})},
  win(m){const b=196*pow(2,min(m,5)*2/12);for(const[q,v]of[[1,.10],[1.5,.07],[2,.055],[2.52,.04]])ping(b*q,{type:'triangle',v,a:.004,d:.26});hit(white,{f:1800,q:1.2,v:.12,a:.0008,d:.02})},
  tick(hi){ping(hi?880:523,{v:.11,a:.004,d:hi?.3:.1})},
  near(){hit(pink,{f:1500,f2:700,q:.8,v:.26,a:.03,d:.16})},
  spin(){hit(white,{f:700,f2:1700,q:1,v:.11,a:.05,d:.16})},
  bury(){hit(brown,{type:'lowpass',f:420,f2:70,q:.6,v:1.5,a:.05,d:1.6,send:.4});hit(chew,{type:'lowpass',f:900,q:.5,v:2.0,a:.08,d:1.3,rate:.5,send:.15});hit(crunch,{type:'highpass',f:1200,q:.4,v:.9,a:.05,d:1.1,rate:.6})},
  mute(m){out.gain.setTargetAtTime(m?0:1,now(),.03)}}}

// iPhones mute web sound when the ring switch is on silent. This asks for normal media playback, like a video or music app.
let hush;
export function openSound(){
 try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
 try{if(!hush){const n=4000,b=new Uint8Array(44+n),v=new DataView(b.buffer),w=(o,s)=>[...s].forEach((c,i)=>b[o+i]=c.charCodeAt(0));w(0,'RIFF');v.setUint32(4,36+n,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,8000,true);v.setUint16(32,1,true);v.setUint16(34,8,true);w(36,'data');v.setUint32(40,n,true);b.fill(128,44);let s='';for(const c of b)s+=String.fromCharCode(c);hush=new Audio('data:audio/wav;base64,'+btoa(s));hush.loop=true;hush.setAttribute('playsinline','')}hush.play().catch(()=>{})}catch{}
}
export const closeSound=()=>{try{hush?.pause()}catch{}};
