// Golden Acres: every sound is made live. No audio files.
const {random,sin,PI,min,max}=Math;
export function makeSound(){let ac,out,nz,eng,wind,buzz,car,muted=false;const now=()=>ac.currentTime;
 const g=(v,to)=>{const n=ac.createGain();n.gain.value=v;n.connect(to||out);return n},flt=(t,f,q,to)=>{const n=ac.createBiquadFilter();n.type=t;n.frequency.value=f;n.Q.value=q;n.connect(to);return n};
 const loop=(to)=>{const s=ac.createBufferSource();s.buffer=nz;s.loop=true;s.connect(to);s.start(0,random()*3);return s};
 const tone=(f0,f1,t,d,v,type='sine',to=out)=>{const o=ac.createOscillator(),a=ac.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(max(20,f1),t+d);a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(v,t+min(.012,d*.3));a.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(a);a.connect(to);o.start(t);o.stop(t+d+.02)};
 const puff=(t,d,f,q,v,type='bandpass')=>{const s=ac.createBufferSource(),a=ac.createGain();s.buffer=nz;const b=flt(type,f,q,a);s.connect(b);a.connect(out);a.gain.setValueAtTime(v,t);a.gain.exponentialRampToValueAtTime(.0001,t+d);s.start(t,random()*3,d+.02)};
 let nb=0,nh=0,ncr=0;
 const S={
  start(){if(ac){ac.resume();return}const C=window.AudioContext||window.webkitAudioContext;if(!C)return;ac=new C();const cp=ac.createDynamicsCompressor();cp.threshold.value=-11;cp.ratio.value=5;cp.attack.value=.004;cp.release.value=.16;cp.connect(ac.destination);out=ac.createGain();out.gain.value=muted?0:1.3;out.connect(cp);
   nz=ac.createBuffer(1,ac.sampleRate*4,ac.sampleRate);const d=nz.getChannelData(0);let a=0;for(let i=0;i<d.length;i++){const w=random()*2-1;a=.97*a+.03*w;d[i]=w*.35+a*3}
   wind=g(0);loop(flt('lowpass',420,.4,wind));
   // one-cylinder mower engine: a train of soft thumps with rattle on top
   const n=2048,b=ac.createBuffer(1,n*4,ac.sampleRate),e=b.getChannelData(0);for(let k=0;k<4;k++){const v=.8+random()*.35;for(let i=0;i<n;i++){const x=i/n;e[k*n+i]=v*(sin(x*PI*2*3.2)*Math.exp(-x*7)+.45*sin(x*PI*2*9.3)*Math.exp(-x*11)+(random()*2-1)*.32*Math.exp(-x*9)+.10*sin(x*PI*2))}}
   const eg=g(0),hp=flt('highpass',95,.6,eg),lp=flt('lowpass',900,.7,hp),s=ac.createBufferSource();s.buffer=b;s.loop=true;s.connect(lp);s.start();const bg=g(0),bf=flt('bandpass',1500,.8,bg);loop(bf);const rg=g(0),rm=ac.createGain();rm.gain.value=.55;rm.connect(rg);loop(flt('highpass',2300,.6,rm));const lo=ac.createOscillator(),ld=ac.createGain();lo.type='triangle';lo.frequency.value=12;ld.gain.value=.45;lo.connect(ld);ld.connect(rm.gain);lo.start();eng={g:eg,s,lp,bg,rg,lo,base:ac.sampleRate/n};
   const zg=g(0);buzz={g:zg,o:[118,121,239].map(f=>{const o=ac.createOscillator();o.type='sawtooth';o.frequency.value=f;o.connect(flt('bandpass',420,1.1,zg));o.start();return o})};const cg=g(0);car={g:cg,f:flt('lowpass',500,.3,cg)};loop(car.f)},
  set muted(m){muted=m;if(ac)out.gain.setTargetAtTime(m?0:1.3,now(),.05)},get muted(){return muted},
  hide(h){if(ac)h?ac.suspend():ac.resume()},
  engine(on,v,cut){if(!eng)return;const t=now();eng.g.gain.setTargetAtTime(on?.17+v*.05-cut*.05:0,t,.12);eng.rg.gain.setTargetAtTime(on?cut*.50:0,t,.045);eng.lo.frequency.setTargetAtTime(7+v*8,t,.1);const hz=on?17+v*13-cut*1.6:9;eng.s.playbackRate.setTargetAtTime(hz/eng.base,t,.18);eng.lp.frequency.setTargetAtTime(620+v*900,t,.2);eng.bg.gain.setTargetAtTime(on?.010+cut*.26:0,t,.05)},
  world(dt,o){if(!ac)return;const t=now();wind.gain.setTargetAtTime(.05+.05*sin(t*.23)+.03*sin(t*.71),t,.4);buzz.g.gain.setTargetAtTime(.05*max(0,1-o.hive/5),t,.2);car.g.gain.setTargetAtTime(.22*max(0,1-o.car/38)**2*o.carV,t,.1);
   const q=o.riding?.35:1;
   if((nb-=dt)<0&&o.day>.25){nb=.6+random()*3.2;const v=(.010+random()*.03)*q,k=random(),f=2300+random()*2300;let u=t+.02;if(k<.35)for(let i=0;i<3+random()*5;i++){tone(f,f*1.3,u,.07,v);u+=.10}else if(k<.65){tone(f,f*.72,u,.28,v);tone(f*.8,f*.86,u+.36,.32,v)}else if(k<.85)for(let i=0;i<9;i++){tone(f*1.1,f*.92,u,.035,v*.7);u+=.048}else{tone(620,560,u,.32,v*1.3);tone(590,520,u+.5,.5,v*1.3)}}
   if(o.day<.5&&(ncr-=dt)<0){ncr=.55+random()*.3;for(let i=0;i<4;i++)tone(4300,4250,t+i*.045,.03,.008*(1-o.day))}
   if((nh-=dt)<0){nh=.8+random()*2.6;const v=.12*max(0,1-o.hen/16)*q;if(v>.004){let u=t;const n=1+random()*4|0;for(let i=0;i<n;i++){tone(520+random()*160,340,u,.09,v,'triangle');u+=.17+random()*.1}if(random()<.22)tone(480,950,u,.34,v*.8,'sawtooth',flt('bandpass',900,1.6,out))}}},
  step(){if(ac){puff(now(),.13,900+random()*700,.6,.10);puff(now()+.03,.08,240,.8,.10)}},
  cash(){if(ac){const t=now();puff(t,.05,3200,1,.12);tone(1568,1568,t+.03,.5,.10);tone(2093,2093,t+.10,.8,.11);tone(3136,3136,t+.10,.5,.03)}},
  pop(k=1){if(ac)tone(420*k,760*k,now(),.09,.12)},
  grain(){if(ac)for(let i=0;i<9;i++)puff(now()+i*.045+random()*.02,.03,3600+random()*1500,2,.05)},
  smoke(){if(ac)puff(now(),.34,1100,.5,.12)},
  // crisp snips that thicken with the grass
  snip(k){if(ac){const t=now();puff(t+random()*.03,.035+random()*.03,3400+random()*3800,1.6,.16+.26*k);if(random()<.5)puff(t+random()*.05,.06,1500+random()*900,1.2,.20*k)}},
  note(i,v=1){if(ac){const s=[0,2,4,7,9],f=392*2**((s[i%5]+12*(i/5|0))/12),t=now();tone(f,f,t,.55,.060*v);tone(f*2,f*2,t,.30,.022*v);tone(f*4,f*4,t,.07,.012*v,'triangle')}},
  flourish(){if(ac)for(let i=0;i<12;i++){const s=[0,2,4,7,9],f=392*2**((s[i%5]+12*(i/5|0))/12),t=now()+i*.075;tone(f,f,t,.9,.055);tone(f*2,f*2,t,.5,.018)}},
  crunch(){if(ac)for(let i=0;i<5;i++)puff(now()+i*.028,.05,700+random()*1600,2.2,.26)},
  air(k){if(!ac||!eng)return;if(!eng.ag){eng.ag=g(0);loop(flt('bandpass',1150,.45,eng.ag))}eng.ag.gain.setTargetAtTime(k*.75,now(),.07)},
  quack(v=.4){if(ac&&v>.02){let t=now();const n=1+random()*3|0;for(let i=0;i<n;i++){const f=430+random()*70;tone(f,f*.66,t,.15,.20*v,'sawtooth',flt('bandpass',1150,2.2,out));t+=.19+random()*.05}}},
  bark(v=.5){if(ac){let t=now();for(let i=0;i<2;i++){tone(430,210,t,.13,.42*v,'sawtooth',flt('bandpass',760,1.2,out));puff(t,.09,1000,1,.35*v);t+=.24}}},
  snort(){if(ac){const t=now();puff(t,.22,1500,.7,.30);puff(t+.3,.14,1300,.8,.16)}},
  shot(){if(ac){const t=now();puff(t,.10,1800,.4,2.2);puff(t,.45,170,.5,2.4,'lowpass');tone(120,36,t,.32,.8);for(const[d,v]of[[.28,.5],[.55,.28],[.95,.16],[1.5,.08]])puff(t+d,.7+d*.4,420-d*130,.5,v,'lowpass')}},
  splash(v=.5){if(ac){const t=now();puff(t,.28,900,.5,.9*v);puff(t+.03,.42,2600,.6,.45*v);for(let i=0;i<4;i++)tone(380+random()*500,900+random()*500,t+.08+random()*.3,.05,.06*v)}},
  plop(v=1){if(ac)tone(260,720,now(),.10,.22*v)},
  click(v=.5){if(ac)puff(now(),.018,3200,3,.34*v)},
  whip(){if(ac){const t=now();puff(t,.24,2600,.9,.34);for(let i=0;i<8;i++)puff(t+.12+i*.05,.02,3600,3,.07)}},
  thud(v=.4){if(ac)tone(150,70,now(),.10,.5*v,'triangle')},
  rustle(){if(ac)for(let i=0;i<8;i++)puff(now()+i*.07+random()*.03,.12,2400+random()*2400,.7,.20)},
  rain(k){if(!ac||!eng)return;if(!eng.rn){if(k<.01)return;eng.rn=g(0);loop(flt('highpass',900,.3,eng.rn));eng.rl=g(0);loop(flt('bandpass',480,.5,eng.rl))}eng.rn.gain.setTargetAtTime(k*.085,now(),.5);eng.rl.gain.setTargetAtTime(k*.16,now(),.5)},
  moo(v=.6){if(ac){const t=now(),d=1.1+random()*.5,f=104+random()*26;for(const k of[1,1.01,2.02])tone(f*k,f*k*.74,t,d,.16*v/k,'sawtooth',flt('lowpass',620,2.2,out))}},
  squirt(){if(ac)puff(now(),.13,2500+random()*900,1.6,.22)},
  crack(){if(ac){const t=now();for(let i=0;i<7;i++)puff(t+i*i*.035+random()*.03,.05,900+random()*1700,2,.3+.05*i);tone(150,60,t+.5,.5,.12,'sawtooth',flt('lowpass',400,1,out))}},
  crash(){if(ac){const t=now();puff(t,.5,140,.5,1.2,'lowpass');puff(t+.02,.35,1400,.5,.5);tone(95,34,t,.4,.5);for(let i=0;i<5;i++)puff(t+.08+i*.06,.06,800+random()*1500,2,.22)}},
  coin(){if(ac){const t=now();tone(1568,1568,t,.09,.035);tone(2093,2093,t+.055,.22,.04)}},
  clank(){if(ac){const t=now();puff(t,.09,2600,3,.5);tone(880,310,t,.16,.16,'square');puff(t+.07,.12,1200,2,.3)}},
  hammer(){if(ac)for(let i=0;i<5;i++){const t=now()+i*.24;puff(t,.05,1900,2.5,.35);tone(210,120,t,.08,.3,'triangle')}},
  done(){if(ac)[523,659,784,1047].forEach((f,i)=>tone(f,f,now()+i*.09,.5,.07,'triangle'))},
  horn(){if(ac)for(const f of[392,494]){tone(f,f,now(),.13,.05,'square');tone(f,f,now()+.19,.2,.05,'square')}},
  no(){if(ac)tone(200,150,now(),.16,.12,'triangle')}};
 return S}
