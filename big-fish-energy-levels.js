// The whole campaign: 10 oceans, 10 levels each, a boss every 10th. No drawing code in here.
// food and hunters: [model, size next to you, how common, speed, unused, has guns]
export const OCEANS=[
 {name:'Coral Garden',far:'turtle',moss:'#5f8f4a',moss2:'#d97aa0',sub:'Eat the little ones',m:.12,low:'#06406e',mid:'#0f8fc2',high:'#8df0ea',den:.034,sun:2.5,amb:1.15,sand:'#f2c98a',ca:1,dec:0,root:196,
  food:[['shrimp',.45,2,1],['tangB',.62,6,1.7],['tangY',.78,5,1.9],['puffer',.95,2,1.2],['tangP',1.2,3,2.2]],hunt:[['grouper',1.75,3,4.6],['reefshark',2.3,2,5]],
  boss:{k:'grouper',name:'Old Grumpjaw',s:4.2,hp:5,ai:'beast'}},
 {name:'Sunken Forest',far:'ray',moss:'#3f7a2a',moss2:'#c98a4a',sub:'Mind the spiky ones',m:.6,low:'#06444a',mid:'#1f9a82',high:'#d2f79a',den:.033,sun:2.9,amb:1.25,sand:'#d6c48a',ca:.8,dec:1,root:174.6,haz:'urchin',shafts:1.25,
  food:[['tangY',.4,2,2.4],['mackerel',.55,6,3],['grouper',.75,3,2.6],['turtle',.95,2,1.8],['ray',1.2,3,2.6]],hunt:[['barracuda',1.6,3,5.6],['tiger',2.35,3,5.5]],
  boss:{k:'tiger',name:'Stripes',s:5.2,hp:6,ai:'beast'}},
 {name:'The Deep',far:'whale',moss:'#24506a',moss2:'#4affd8',sub:'Something down here is glowing',m:2.5,low:'#040b2b',mid:'#12307a',high:'#3f7fdc',den:.036,sun:1.15,amb:.95,sand:'#3a3f6b',ca:.12,dec:2,lamp:1,dust:1.1,shafts:.35,root:130.8,haz:'urchin',
  food:[['lantern',.4,5,3],['jelly',.7,4,1],['squid',.85,4,3.4],['ray',1,2,2.8],['angler',1.25,2,2.6]],hunt:[['angler',1.9,3,5.5],['deepshark',2.5,3,6]],
  boss:{k:'angler',name:'Lanternmaw',s:5.4,hp:7,ai:'beast'}},
 {name:'Sunset Bay',sub:'Break the surface. Eat the boats.',m:9,surf:1,low:'#0a3d5c',mid:'#ff9a5c',high:'#2b6fc4',den:.0105,sun:4.2,amb:1.3,sea:'#01476b',seab:'#12b3a6',sunc:'#ffa552',sunY:.2,isle:'isle',root:164.8,haz:'mine',
  food:[['buoy',.42,2,0],['rowboat',.55,5,1.2],['speedboat',.7,4,3.4],['sail',.95,4,2],['trawler',1.25,3,2],['yacht',1.5,2,2.6]],hunt:[['megashark',2.3,3,6.2],['patrol',2.1,2,3.6,0,1]],
  boss:{k:'patrol',name:'Captain Crunch-Hull',s:6,hp:7,ai:'gun'}},
 {name:'Volcano Reef',far:'shark',moss:'#6a2a1a',moss2:'#ff8a3a',sub:'Watch the floor. It erupts.',m:25,low:'#1c0710',mid:'#7a2418',high:'#ff9a4a',den:.036,sun:1.9,amb:1,sand:'#5a3a34',ca:.25,dec:3,lamp:.75,dust:1,shafts:.5,root:138.6,haz:'urchin',strike:'lava',
  food:[['cinder',.48,6,2.2],['ember',.66,5,3],['puffer',.92,2,1.4],['squid',1,3,3],['ray',1.2,2,2.8]],hunt:[['barracuda',1.6,3,5.8],['magma',2.35,3,6]],
  boss:{k:'magma',name:'Cinderfang',s:5.8,hp:8,ai:'beast',strike:1}},
 {name:'Frozen Sea',sub:'Penguins ahead. So are orcas.',m:60,surf:1,low:'#0f4a6b',mid:'#a4cfe8',high:'#2f74b8',den:.0135,sun:3,amb:1.2,sea:'#063c5c',seab:'#3fb9cf',sunc:'#ffe2b4',sunY:.26,isle:'berg',root:207.7,haz:'ice',
  food:[['penguin',.46,6,2.6],['rowboat',.62,3,1.4],['sub',.85,3,2.6],['trawler',1.15,3,2],['whale',1.35,2,2.4]],hunt:[['orca',1.8,4,6.2],['patrol',2.2,2,3.8,0,1]],
  boss:{k:'orca',name:'Snowfang',s:6,hp:8,ai:'beast'}},
 {name:'Lost City',far:'ray',moss:'#3f8f6a',moss2:'#e0c05a',sub:'Nobody has eaten here in ages',m:130,low:'#062a3a',mid:'#1b7f86',high:'#ffe08a',den:.031,sun:2.6,amb:1.15,sand:'#c9b06e',ca:.7,dec:4,shafts:1.5,root:146.8,haz:'urchin',
  food:[['royal',.46,6,2.4],['mackerel',.62,4,3.4],['squid',.85,3,3.4],['turtle',1,2,2],['tiger',1.3,2,3]],hunt:[['reefshark',1.75,3,6.2],['tiger',2.4,3,6.4]],
  boss:{k:'turtle',name:'The Shell King',s:6.2,hp:9,ai:'beast',volley:1}},
 {name:'Storm Sea',sub:'They sent the navy',m:300,surf:1,low:'#1a1420',mid:'#8d5a58',high:'#232c4a',den:.016,sun:2.6,amb:1.05,sea:'#10283c',seab:'#3d7488',sunc:'#ff8a4a',sunY:.13,storm:1,root:123.5,haz:'mine',strike:'bolt',
  food:[['tug',.5,5,2],['sub',.85,3,3],['ferry',1.1,4,2],['whale',1.15,3,2.6],['cargo',1.6,3,1.8]],hunt:[['megashark',2,3,6.8],['destroyer',2.45,3,3.4,0,1]],
  boss:{k:'boss',name:'The Iron Tide',s:7.5,hp:10,ai:'gun'}},
 {name:'Harbor City',sub:'Dinner with a view',m:600,surf:1,low:'#070b1c',mid:'#4a3a78',high:'#0b1230',den:.0125,sun:1.9,amb:1.15,sea:'#0a1a3a',seab:'#2a4fa8',sunc:'#bcd2ff',sunY:.3,isle:'city',root:155.6,haz:'mine',
  food:[['jetski',.48,5,4],['speedboat',.64,4,4],['tug',.8,3,2],['yacht',1.05,3,2.8],['ferry',1.25,3,2],['cargo',1.6,2,1.8]],hunt:[['patrol',1.85,2,4.2,0,1],['megashark',2.2,3,7],['destroyer',2.5,2,3.6,0,1]],
  boss:{k:'megashark',name:'King Meg',s:7,hp:11,ai:'beast'}},
 {name:'Kraken Trench',far:'kraken',moss:'#3a2a7a',moss2:'#d06bff',sub:'It knows you are here',m:1200,low:'#0a0418',mid:'#33145c',high:'#a24dff',den:.036,sun:1.2,amb:1,sand:'#33284f',ca:.15,dec:5,lamp:1,dust:1.2,shafts:.4,root:110,haz:'urchin',
  food:[['lantern',.42,5,3.4],['jelly',.7,3,1.2],['squid',.9,4,3.8],['angler',1.15,3,3],['deepshark',1.4,2,3.4]],hunt:[['deepshark',1.9,3,7],['megashark',2.45,3,7]],
  boss:{k:'kraken',name:'The Kraken',s:8,hp:18,ai:'beast',volley:1}}];
export const SIZES=[...OCEANS.map(o=>o.m),2500];
export const COUNT=100;
const PLAN=[['grow','eat','grow','gold','streak','rush','eat','hunt','live'],['grow','eat','gold','hunt','rush','streak','live','eat','hunt'],['eat','grow','live','gold','hunt','streak','rush','eat','live'],['grow','eat','rush','hunt','gold','live','streak','eat','rush'],['live','eat','gold','grow','hunt','rush','streak','live','eat']];
const TITLE={grow:'Feeding Time',eat:'Picky Eater',gold:'Gold Rush',rush:'Beat the Clock',hunt:'Payback',streak:'Nonstop Munch',live:'Hunted'};
const PL={shrimp:'shrimp',tangB:'blue tangs',tangY:'yellow tangs',puffer:'pufferfish',mackerel:'mackerel',grouper:'groupers',turtle:'turtles',ray:'stingrays',lantern:'lanternfish',jelly:'jellyfish',squid:'squid',buoy:'buoys',rowboat:'rowboats',speedboat:'speedboats',sail:'sailboats',cinder:'cinder fish',ember:'emberfins',penguin:'penguins',sub:'submarines',royal:'royal tangs',tug:'tugboats',ferry:'ferries',whale:'whales',jetski:'jet skis',yacht:'yachts',angler:'anglerfish',trawler:'trawlers'};
const R=Math.round;
// how mean the water is, 0 at level 1 to 1 at level 100, and a little beyond in Endless
const mean=d=>({d,hunters:Math.min(8,d<.012?0:1.2+d*5.8),pack:d<.06?1:d<.25?2:d<.5?3:d<.78?4:5,chase:.94+d*.42,wind:Math.max(.3,.78-d*.46),range:9+d*8,rest:Math.max(.55,4.4-d*3.7),flee:.42+d*.34,aim:.5+d*.6,haz:d<.1?0:1.5+d*9,strike:Math.max(.9,4.2-d*3.1),grow:.0215-.0095*Math.min(d,1),feed:R(6-d*2),fury:1-.5*Math.min(d,1)});
export function level(L){const w=Math.floor((L-1)/10),i=(L-1)%10,o=OCEANS[w],d=(L-1)/99,plan=PLAN[w%5],t=i===9?'boss':plan[i],g={t,got:0};
 if(t==='eat'){const k=o.food[[1,2,0][(w+Math.floor(i/3))%3]][0];g.k=k;g.n=R((o.surf?28:28)+d*(o.surf?40:42)+i*.6);g.text='Eat '+g.n+' '+(PL[k]||k);}
 if(t==='gold'){g.n=R(3+d*7+i*.15);g.text='Catch '+g.n+' golden fish';}
 if(t==='hunt'){g.n=R(1.6+d*9+(i>6?1:0));g.text=g.n===1?'Eat a hunter':'Eat '+g.n+' hunters';}
 if(t==='streak'){g.n=R((o.surf?32:32)+d*(o.surf?46:58));g.text='Get a x'+g.n+' streak';}
 if(t==='live'){g.n=R(32+d*43);g.text='Survive '+g.n+' seconds';}
 if(t==='grow'){g.n=1;g.text='Fill your belly';}
 if(t==='rush'){g.n=1;g.limit=R(60+d*6);g.text='Fill up in '+g.limit+' seconds';}
 if(t==='boss'){g.n=R(o.boss.hp*(1.7+d*.9));g.text='Defeat '+o.boss.name;}
 const par={grow:48+d*10,rush:40+d*8,eat:32+d*12,gold:36+d*16,hunt:34+d*10,streak:30+d*45,boss:32+d*58}[t];
 const q=mean(Math.pow(d,.86));if(o.surf)q.grow*=1.45;q.grow*=1+.4*Math.max(0,1-(L-1)/9);if(L<6)q.hunters=Math.min(q.hunters,.9);return{L,w,i,...q,goal:g,title:t==='boss'?o.boss.name:TITLE[t],par:par?R(par):0,parEat:t==='live'?R((o.surf?22:45)+d*20):0,pay:R(24+L*1.9+(t==='boss'?60+L:0))};}
// Endless: a new ocean every wave, harder each time, a boss every 5th
export function wave(k){const w=(k-1)%10,d=Math.min(1.35,.05+k*.045),boss=k%5===0,o=OCEANS[w];const q=mean(d);if(o.surf)q.grow*=1.45;q.grow*=1+.35*Math.max(0,1-(k-1)/5);return{L:0,k,w,i:0,...q,goal:boss?{t:'boss',got:0,n:o.boss.hp+Math.floor(k/10)*2,text:'Defeat '+o.boss.name}:{t:'grow',got:0,n:1,text:'Fill your belly'},title:'Wave '+k,par:0,pay:12+k*4};}
export const sizeAt=(w,i,p)=>SIZES[w]*Math.pow(SIZES[w+1]/SIZES[w],(i+p)/10);
export const UPS=[
 ['jaws','Steel jaws','Eat bigger things','<path d="M8 20c8-9 34-9 42 0M8 38c8 9 34 9 42 0M14 18l4 9 5-11 6 11 6-11 5 11 4-9M16 41l5-8 5 9 5-9 5 9 5-8"/>'],
 ['speed','Turbo tail','Swim faster','<path d="M8 29c8-12 22-14 32-4l12-11-4 15 4 15-12-11c-10 10-24 8-32-4zM4 16h12M2 43h12"/>'],
 ['hide','Thick hide','One more heart','<path d="M29 50C14 38 8 30 8 21c0-7 5-12 11-12 4 0 8 2 10 6 2-4 6-6 10-6 6 0 11 5 11 12 0 9-6 17-21 29zM29 21v16M21 29h16"/>'],
 ['tank','Big lungs','Dash for longer','<path d="M6 20h26a7 7 0 1 0-7-7M6 30h38a7 7 0 1 1-7 7M6 40h18a6 6 0 1 1-6 6"/>'],
 ['suck','Whirlpool','Pull food toward you','<path d="M29 29c3-4 9 0 7 5-3 7-15 6-17-3-2-11 10-18 20-13 12 6 12 23 0 30"/>'],
 ['rage','Blood in the water','Longer, faster frenzy','<path d="M30 6c3 11 15 14 15 29a16 16 0 0 1-32 0c0-7 4-11 7-15 1 5 3 7 6 8 3-7 1-14 4-22z"/>'],
 ['belly','Bottomless belly','Grow more per bite','<circle cx="29" cy="31" r="18"/><path d="M29 22v18M20 31h18"/>'],
 ['shock','Shockwave','Dashes stun hunters','<path d="M32 5L14 33h12l-4 20 20-29H29z"/>']];
export const MAXUP=k=>k==='hide'?3:5;
export const COST=[50,170,360,700,1300];
export const SKINS=[['Reef Original',0,null],['Koi',25,['#f4f1ea','#ffffff','#ffffff','#e8402a','#ff8a5c','#e8402a']],['Toxic',60,['#143d1a','#49c42e','#e6ff8a','#0c2a12','#b6ff3a','#d8ff2e']],['Arctic',100,['#2c6fa8','#8fd6ff','#ffffff','#1b4a80','#dff6ff','#ffffff']],['Shadow',150,['#0b0b14','#2b2740','#6a5aa8','#0b0b14','#a04dff','#c07dff']],['Solid Gold',210,['#c98500','#ffc822','#fff3b0','#a86400','#ffe36a','#fff6c9']],['Leviathan',270,['#05212a','#0c6b6e','#7dffe0','#031318','#2effd0','#2effd0']]];

/* ---------- daily challenge: one a day, the same for everybody ---------- */
// [id, name, what it does, points multiplier]
export const TWISTS=[['gold','Golden Tide','Golden fish everywhere. Each one is worth a pile.',1],['turbo','Turbo Day','You swim fast and DASH never runs out.',1],['heart','One Heart','One hit and it’s over. Double points.',2],['fury','Frenzy Day','The frenzy bar fills three times faster.',1],['mines','Spike Field','Don’t touch the spiky ones. Extra points.',1.5],['giant','Giant Day','You start huge. Go hunt the hunters.',1],['dark','Lights Out','You can barely see. Extra points.',1.5],['shark','Shark Week','Way too many hunters. Eating one pays big.',1]];
// the day changes at midnight US Central for everybody, the same as the world ranking
const central=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'});
export const dayNo=(t=new Date())=>Math.round(Date.parse(central.format(t))/864e5);
// what a strong player scores, by ocean and twist; medals are set from it
export const PAR=[[11200,24400,31300,24200,15000,25900,35000,19300],[8600,14500,12300,14700,11000,18900,19900,12900],[10100,14900,15200,17300,12000,19900,21500,13800],[7800,14800,18600,17200,15200,21600,27300,12800],[6500,11400,9600,12100,9200,17300,17600,11000],[9100,18900,15800,18100,10400,22500,20400,16500],[8100,19200,13700,15200,10300,19300,21300,12100],[8600,13100,8300,14500,9800,18200,20500,12200],[10400,19800,17800,18800,14600,22600,26400,12100],[7700,16700,14300,14500,7500,16000,20800,11900]];
export function daily(n){const w=(n*7+3)%10,tw=(n*3+Math.floor(n/40))%8,T=TWISTS[tw],o=OCEANS[w],q=mean(.36);if(o.surf)q.grow*=1.45;q.grow*=1.5;q.mul=T[3];q.feed=7;
 if(T[0]==='gold')q.golds=4;if(T[0]==='fury')q.fury=3;if(T[0]==='mines')q.haz=15;if(T[0]==='shark'){q.hunters=8;q.pack=4;q.rest=1.6;}if(T[0]==='giant'){q.hunters=6;q.pack=2;}if(T[0]==='heart')q.hunters=2.5;
 const p=PAR?PAR[w][tw]:5000,nice=v=>Math.max(100,R(v/100)*100),med=[nice(p*.35),nice(p*.7),nice(p*1.2)];return{L:0,day:n,w,i:0,tw:T[0],twist:T,...q,med,goal:{t:'score',got:0,n:med[2],limit:90,text:T[2]},title:T[1],par:0,pay:0};}
