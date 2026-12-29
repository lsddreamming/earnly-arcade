/* Earnly Realms · Night loft. All props and character art are local SVG.
   A single scene graph supplies the live view and the still portrait. */
(() => {
  'use strict';
  const palettes = {
    skin: {
      peach: ['#fff0d9', '#ffceb2', '#ee9e83', '#b55754', '#803c4e'],
      honey: ['#ffe0b5', '#f6b381', '#db795a', '#9f4450', '#672c43'],
      umber: ['#d59977', '#ab6250', '#86443d', '#592b38', '#351c2d']
    },
    hair: {
      espresso: ['#171328', '#36263e', '#593d51', '#95646b', '#231728'],
      copper: ['#45132a', '#913342', '#ce5937', '#ffac60', '#653036'],
      silver: ['#494465', '#8982a7', '#d1cbea', '#fff1ed', '#5a4058']
    },
    outfit: {
      midnight: ['#131730', '#222a50', '#3d4b7e', '#7089ce', '#a2f4ff'],
      rose: ['#632a51', '#a34366', '#df6a7c', '#ffacaa', '#fff4c4'],
      mint: ['#143046', '#186572', '#46b5af', '#94e3ce', '#f3ffdf']
    }
  };
  const defaults = {gender:'woman', skin:'honey', hair:'espresso', outfit:'midnight', decor:[], pet:'', speaking:false};
  let look = {...defaults};
  const mounts = new Map();
  let serial = 0;
  const times = (count, fn) => Array.from({length:count}, (_,i)=>fn(i)).join('');
  const path = (d, fill, attr='') => `<path d="${d}" fill="${fill}" ${attr}/>`;
  const line = (d, color, width=1, opacity=1) =>
    path(d, 'none', `stroke="${color}" stroke-width="${width}" opacity="${opacity}" stroke-linecap="round"`);
  const oval = (x,y,rx,ry,fill,extra='') =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
  const dot = (x,y,r,color,extra) => oval(x,y,r,r,color,extra);
  const box = (x,y,w,h,fill,r=0) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
  const group = (transform, content, attr='') => `<g transform="${transform}" ${attr}>${content}</g>`;
  const pair = (art) => art + group('scale(-1 1)',art);
  const paint = name => `url(#rr-${name})`;
  function gradient(name, stops, axis='y', focal='') {
    const radial = axis === 'r', tag = radial ? 'radialGradient' : 'linearGradient';
    const direction = radial ? focal : axis==='x' ? 'x2="100%" y2="0%"' : 'x2="0%" y2="100%"';
    return `<${tag} id="rr-${name}" ${direction}>${stops.map((stop,i)=>{
      const [color,alpha=1]=stop.split('/');
      return `<stop offset="${i/(stops.length-1)}" stop-color="${color}" stop-opacity="${alpha}"/>`;
    }).join('')}</${tag}>`;
  }
  const glow = (name,color) => gradient(name,[color,color+'/0.32',color+'/0'],'r');
  function sparkle(x,y,r,fill) {
    return group(`translate(${x} ${y}) scale(${r})`,
      path('M0-1Q.08-.1.75 0Q.08.1 0 1Q-.08.1-.75 0Q-.08-.1 0-1',fill));
  }

  // Fixed seed keeps the skyline and constellations still when changing clothes.
  function sky() {
    let seed = 232;
    const random = () => ((seed = seed * 16807 % 2147483647) / 2147483647);
    const stars = times(62,i=>{
      const x = Math.round(random()*342-171), y = Math.round(random()*300+102);
      return i%8 ? dot(x,y,(random()+.5).toFixed(1),'#c6ecff') : sparkle(x,y,5,'#ffffda');
    });
    const towers = times(16, i => {
      const w = 20 + Math.floor(random()*12), h = 55+Math.floor(random()*105);
      return group(`translate(${i*23-188} ${536-h})`,
        box(0,0,w,h,['#706eaf','#565997','#393f79'][i%3]) +
        (i%3===0 ? line('M5 0v-19','#5d5c94',2) + dot(5,-19,1.6,'#ffb679') : '') +
        times(8, j=>times(3,k=>random()>.68 ?
          box(4+k*6,6+j*9,3,4,random()>.5?'#ffd197':'#a6c3ff',.8) : '')));
    });
    return box(-180,85,360,460,paint('sky')) +
      group('translate(0 0)',stars,'class="loft-stars"') +
      oval(-110,216,79,79,paint('moonGlow')) +
      path('M-97 195a27 27 0 1 0 15 41A26 26 0 0 1-97 195','#fff9da') +
      path('M-174 347q78-5 152-38l-81 32 37-4-108 19M174 304l-80 21 80-12M174 340l-50 12 50-7','#ffcdda','opacity=".38"') +
      path('M-177 430l63-26 31 10 70-28 70 11 32-17 30 4 61-34v170h-357Z','#9285c2') +
      towers +
      line('M-160 332H160M-160 340H160','#27214b',6) +
      line('M-160 344H160','#ffd4a4',1.5,.55) +
      pair(line('M145 140V525','#27214b',7)+line('M149 140V525','#8e8cd5',2));
  }

  function livingRoom() {
    const has = item => look.decor.includes(item);
    const arch = 'M-170 510V259A170 170 0 0 1 170 259V510Z';
    const stringLights = times(10, i=>{
      const x = i*42-189, y = 135-Math.pow(x/194,2)*54;
      return dot(x,y+9,20,paint('warm')) + line(`M${x} ${y}v7`,'#371b39',2) + dot(x,y+9,3.4,'#fff5c8');
    });
    const inset = box(-290,479,580,60,'#151739') +
      box(-286,471,572,20,paint('wood'),4) +
      box(-286,469,572,3,'#e6ab92',1) +
      pair(box(206,324,102,132,'#131731',3)+box(212,330,90,120,paint('sky'),2)+
        path('M212 407l27-34 15 16 31-11 17 30v42h-90Z','#2f3668') + dot(274,357,12,'#ffdd9e')) +
      pair(times(4,i=>box(106+10*i,431-i*5,9,38+i*5,['#4c607d','#eb9b7c','#575d91','#382e55'][i],2)+
        box(107+10*i,438-i*5,7,2,'#ffc899')));
    const base = box(-2000,0,4000,1024,paint('wall')) +
      pair(path('M335 0L293 574l545 364V0Z','#1a1936')) +
      path('M-2000 603H2000V1024H-2000Z',paint('floor')) +
      times(13,i=>line(`M${(i-6)*55} 603l${(i-6)*140} 421`,'#19122b',2,.4)) +
      times(6,i=>line(`M-1900 ${614+i*i*13}h3800`,'#704565',2,.4)) +
      oval(0,792,340,118,'#262044') +
      oval(0,792,320,108,'#46325c','stroke="#a46977" stroke-width="3"') +
      oval(0,792,288,96,'#342853','stroke="#a46977" stroke-width="1.5"') +
      oval(0,230,338,372,paint('moonGlow'),'opacity=".36"') +
      pair(box(289,0,12,600,paint('wood'))) +
      line(arch,'#151329',37) + line(arch,'#73639b',20) + line(arch,'#34305c',16) +
      line(arch,'#1d1e42',8) +
      `<clipPath id="rr-window">${path(arch,'white')}</clipPath><g clip-path="${paint('window')}">${sky()}</g>` +
      line('M-242 51Q0 214 242 51','#2b2044',2) + stringLights +
      inset + oval(178,530,200,209,paint('warm'),'opacity=".55"');
    const poster = box(-237,268,105,147,'#16152a',5)+box(-234,265,105,147,'#d39573',4)+
      box(-230,269,97,139,'#ffecce')+box(-223,276,83,116,paint('print'))+
      dot(-181,317,23,'#fff0ab')+path('M-223 344l27-19 11 4 14 15 17-20 14-6v74h-83Z','#b84469')+
      path('M-223 328q12-3 26 13t57 14v37h-83Z','#462e64')+
      path('M-223 350q30 26 49 22t34-13v33h-83Z','#262349')+
      sparkle(-155,291,8,'#fffab3')+line('M-203 401h42','#a66568',2);
    const lamp = oval(184,615,53,11,'#16122c') + oval(184,608,39,9,'#d48d67')+
      box(180,361,8,245,paint('gold')) +
      dot(184,387,153,paint('warm'))+dot(184,394,95,paint('warm'))+
      path('M154 354q26-7 60 0l18 58h-96Z',paint('fabric'))+
      times(9,i=>line(`M${156+7*i} 354l${(i-4)*4} 60`,'#ffecbf',1,.45))+
      oval(184,412,48,6,'#ffd793')+oval(184,413,42,4,'#ffffcb')+
      line('M221 415v25','#ffd38b',1.5)+dot(221,441,3.5,'#fff4ae');
    const sofa = box(-221,547,35,145,'#20182a',8)+box(190,547,35,145,'#20182a',8)+
      box(-233,498,466,143,paint('seat'),32)+
      pair(box(4,489,210,105,paint('seat'),22)+
        group('rotate(15 163 540)',box(128,505,73,75,paint('fabric'),12)+
        sparkle(165,543,23,'#ec8f73')))+
      box(-230,575,460,77,'#3a244c',17)+box(-217,573,435,37,paint('seat'),14)+
      pair(box(196,535,49,114,paint('seat'),19)+line('M201 583V560q1-20 24-19','#ffccc2',2,.48));
    const plant = oval(-177,641,59,13,'#16172b')+
      times(9,i=>group(`translate(-176 543) rotate(${(i-4)*14}) scale(${.8+.16*(i%3)})`,
        line('M0 19Q-4 -32 8-88','#344d5b',4)+
        path('M-3-41Q-37-81 1-140Q32-99 18-68Q14-51-3-41',i%2?'#267674':'#154f5c')+
        path('M-3-41Q10-76 1-140Q30-97 16-68Q14-51-3-41',i%2?'#49a682':'#21846f')+
        line('M-3-41Q8-97 1-140','#72c999',1.8,.6)))+
      path('M-224 545h96l-12 83q-38 17-73 0Z',paint('pot'))+
      box(-229,536,105,18,paint('pot'),5)+
      line('M-216 574q40 13 80 0M-214 586q38 13 76 0','#ffd2a3',2,.7);
    return base + (has('poster')?poster:'') + (has('lamp')?lamp:'') +
      (has('sofa')?sofa:'') + (has('plant')?group(has('sofa')?'translate(-16 65)':'translate(0 0)',plant):'');
  }

  function eye(man,brow) {
    // Origin at the iris. The outer corner is on the left.
    return path('M-23-2Q-20-17-5-18T18-6Q3-15-23-2',paint('socket')) +
      path(man ? 'M-27-20Q-19-31-9-30L17-25Q22-23 17-17Q-8-27-27-20' :
        'M-25-22Q-12-34 11-26Q21-23 17-20Q-7-29-25-22',brow) +
      line('M-20-8Q-9-21 10-11',brow,1.4,.58)+
      `<g class="loft-blink">`+
      path('M-19-3Q-9-13 4-8Q12-6 17 3Q1 17-14 6Z',paint('eye'))+
      `<g class="loft-gaze">`+
      dot(0,0,9.7,'#261a30') + dot(0,.25,8.6,paint('iris'))+
      path('M-7 4Q-1 8 6 4Q0 12-7 4','#92ece3')+
      dot(0,-.5,5.5,'#17132b')+dot(-3,-4,2.7,'white')+dot(4,2,1,'#defff9')+
      '</g>'+
      path(man ? 'M-22-6Q-17-5-14-8Q6-18 18 4Q3-14-18-1Z' :
        'M-26-10Q-21-5-14-9Q6-20 18 4Q2-14-17-1Q-22-3-26-10','#241629')+
      (man?'':path('M-24-6Q-18-4-14-7L-18-1Q-21-1-24-6M-19-13Q-16-8-11-9L-16-6Z','#241629'))+
      line('M-17 1Q-13 8-5 9',brow,1.2,.8)+
      line('M6 10Q11 8 14 6','#fff5d4',1.2,.56)+'</g>';
  }
  function expression(skin,brow,man) {
    const [light,,mid,shade,dark] = skin;
    const eyeGroup = group(`translate(-29 289) scale(1 ${man ? .81 : 1})`,eye(man,brow));
    return pair(eyeGroup) +
      pair(oval(44,312,28,18,paint('blush'))+
        path('M18 305Q31 311 46 302Q39 314 18 305',light,'opacity=".3"')+
        (man?'':dot(36,311,1.3,shade,'opacity=".58"')+dot(44,308,.9,shade,'opacity=".58"')+
          dot(42,313,1.1,shade,'opacity=".58"')+dot(27,310,.85,shade,'opacity=".58"'))) +
      path('M4 285Q4 303 9 312Q14 317 7 319L0 322Q-5 320-9 318Q2 315 4 285',paint('nose'))+
      oval(-1.5,313,4,2.3,light,'opacity=".69"')+
      pair(line('M-8 317q2-.4 4 1',shade,1.7))+
      oval(1,355,14,5,paint('socket'),'opacity=".35"')+
      (man ? path('M-61 313Q-50 334-30 343L-25 334Q-11 328 0 328Q17 326 27 334L30 341Q53 333 62 310L59 344Q48 363 15 376H-15Q-48 367-57 345Z',
        brow,'opacity=".21"') : '')+
      `<g class="loft-lips">`+
      path('M-24 334Q-18 338-7 334Q-4 333 0 335Q5 332 10 334Q17 336 24 333Q12 349 0 349Q-13 350-24 334',
        man?mid:paint('lip'))+
      path('M-23 334Q2 341 24 333Q5 346-12 340Z',man?dark:'#70253d')+
      path('M-17 337Q0 340 17 336Q2 353-17 337','#4e1d35','class="loft-mouth" opacity="0"')+
      path('M-15 338Q1 341 16 337Q2 344-15 338','#fff9ec','class="loft-teeth"')+
      line('M-24 334Q-11 339 0 338Q12 338 24 333',dark,1.4,.88)+
      line('M-7 345Q0 347 6 345',light,2,.52)+'</g>'+
      pair(line('M-25 333q-2 1-2 4',shade,1.4,.42));
  }

  function hairBack(man,short) {
    if(man) return path('M-70 309Q-92 212-50 194C20 156 87 197 72 293L60 328H-52Z',paint('hair'));
    const waves = pair(path('M6 195C-83 141-103 243-97 291C-91 363-155 382-125 451Q-105 484-132 516C-86 528-72 505-60 484Q-34 530 8 488Z',
      paint('hair')) + line('M-44 198C-117 235-73 295-113 353S-91 454-128 485',paint('sheen'),5) +
      line('M-35 189C-133 200-76 287-125 360Q-166 406-135 447',paint('sheen'),2));
    return short ? group('translate(0 57) scale(.88 .72)',waves) : waves;
  }
  function fringe(man,short,hair) {
    const [base,low,mid,shine] = hair;
    if(man) return path('M-68 297Q-76 278-79 244L-90 246L-78 228L-86 222L-68 210Q-68 187-33 187L-45 178Q-15 165 0 179Q38 154 56 180L51 188L81 184L73 195Q97 203 77 226Q83 251 69 291Q64 277 62 257Q59 235 46 229Q4 255-29 247Q-12 245-5 237Q-28 247-57 240Q-64 260-62 276Z',paint('hairTop'))+
      path('M-50 204Q-6 191 8 184Q53 171 68 201Q32 184-8 202T-50 204',paint('sheen'))+
      line('M-55 218Q14 215 38 185M-43 225Q-18 229 9 219',mid,2)+
      line('M59 217Q80 222 70 260',shine,2,.54)+
      line('M-56 191Q-12 186 1 171Q27 157 50 177','#94ceff',3,.75);
    if(short) return path('M-65 306Q-104 286-91 258Q-117 227-89 210Q-84 176-49 182Q-37 151-6 173Q27 152 40 175Q79 165 80 199Q110 210 88 238Q99 270 68 299Q72 257 53 257Q54 247 58 236Q37 255 14 239Q-16 266-39 243Q-47 268-65 260Z',paint('hairTop'))+
      path('M-82 228Q-86 195-56 209C-38 168-19 206 9 183Q40 176 36 206Q9 184-1 210Q-24 202-39 220Q-61 205-82 228',paint('sheen'))+
      line('M-90 231Q-92 212-76 214M-54 198Q-47 180-26 193M-25 216Q-3 193 8 216M46 201Q67 185 72 214',shine,3,.64)+
      line('M-92 210Q-84 174-49 182Q-37 151-6 173','#9cdcff',3,.58);
    return path('M17 207Q-5 242-38 249Q-72 261-71 297Q-95 268-85 228C-79 179-20 149 13 178Q53 164 79 210Q97 242 69 285Q68 245 48 241Q25 235 17 207',paint('hairTop'))+
      path('M11 193Q-22 177-48 196Q-81 213-81 260Q-53 210-16 207Q3 207 11 193M24 194Q53 174 75 220Q63 204 49 207T24 194',paint('sheen'))+
      line('M-99 280Q-113 232-77 197Q-29 150 13 178M-78 251Q-59 202-19 195','#a0d3ff',2,.65)+
      line('M-73 252Q-62 226-35 219Q-2 209 7 195M-56 242Q-8 229 10 200M28 188Q61 169 79 220',shine,1.8,.6)+
      line('M-59 273Q-53 265-33 257Q7 241 17 207',low,1.8,.84)+
      path('M-60 260Q-76 284-64 320C-42 375-109 385-75 452Q-102 440-94 399Q-111 418-107 435Q-118 407-92 375Q-69 349-77 310T-60 260M65 259Q56 281 69 310Q92 368 65 384Q96 377 88 333Q120 369 98 413Q136 386 102 336Q85 315 79 287Q75 258 65 259',paint('hair'))+
      line('M-72 338Q-65 348-84 379Q-109 418-85 443M69 305Q96 353 78 374',mid,3,.94)+
      line('M31 212Q32 228 58 239Q78 256 81 290',base,1.8,.88);
  }

  function head(man, short, skin, hair) {
    const edge = man ?
      'M-69 271Q-67 213-27 209H27Q70 209 69 269L62 312L59 341Q58 351 22 373Q0 383-22 373Q-57 351-59 341Z' :
      'M-70 280Q-77 206-9 202Q73 189 69 277Q69 328 40 352L15 371Q0 379-15 371L-39 352Q-65 331-70 280';
    return pair(oval(-67,304,14,22,paint('complexion')) +
      path('M-67 293Q-77 286-76 299Q-70 302-72 309Q-64 316-67 293',skin[3],'opacity=".68"')) +
      path(edge,paint('complexion')) +
      path(edge,paint('rim')) +
      path('M-66 288Q-58 267-40 260Q10 246 17 211Q24 242 52 249Q66 255 66 287L68 216L-66 205',skin[3],'opacity=".38"')+
      expression(skin,hair[4],man) + fringe(man,short,hair) +
      pair(dot(-68,321,4.5,paint('gold'))+
        (man?'':line('M-68 324v9','#ffce8e',1.4)+
          sparkle(-68,339,11,'#fff5ad')+dot(-68,339,2.5,'white')));
  }


  function jacket(man, outfit) {
    const [dark, low, mid, high, trim] = outfit;
    const width = man ? 1.13 : 1;
    const shirt = path('M-91 410Q-46 383 0 406Q45 383 94 410L68 676H-70Z',paint('shirt'))+
      times(13,i=>line(`M${(i-6)*8} 439l${6-i} 232`,'#ad796f',1,.17));
    const neck = path('M-33 335H33L37 389Q38 400 60 408Q11 474-59 406Q-34 396-34 383Z',paint('neck'))+
      path('M-34 338L33 342L37 380Q8 398-33 394Z','#722442','opacity=".31"')+
      line('M-50 408Q0 461 50 408','#fff9ef',8)+
      line('M-53 411Q0 466 53 411','#cfb8be',1.5)+
      line('M-38 394Q-19 427 0 439Q18 427 38 394','#885955',3,.54)+
      line('M-38 393Q-19 426 0 438Q18 426 38 393','#ffde91',2)+
      dot(0,445,9,'#d58a51')+dot(0,444,8,paint('gold'))+sparkle(0,444,7,'#fff8cf');
    const halfJacket = path('M-71 390Q-146 407-144 449L-130 557L-120 634L-124 691Q-74 707-36 693Q-29 642-32 569L-36 460Z',paint('coat'))+
      path('M-92 458Q-78 514-107 599L-110 686H-124L-116 573Z',dark,'opacity=".57"')+
      path('M-110 438Q-86 496-101 510L-84 497L-109 568L-125 630L-151 575L-138 457Z',mid,'opacity=".48"')+
      path('M-68 383Q-121 341-113 400L-124 411Q-61 422-39 486L-28 616L-31 699L-21 700Q-22 565-26 481L-44 410Z',paint('fold'))+
      path('M-58 405Q-96 348-113 402Q-63 387-32 480Z',low)+
      line('M-114 402Q-66 387-36 463Q-25 495-26 694',high,2.6)+
      line('M-41 439Q-17 454-20 699',trim,1.5,.8)+
      line('M-37 448Q-16 467-23 694',high,3,.67)+
      line('M-100 610Q-87 652-38 660',dark,4,.8)+
      line('M-98 608Q-85 649-39 657',high,2,.75)+
      line('M-99 602Q-68 611-54 610',dark,3,.27)+
      path('M-108 552Q-70 566-41 558Q-55 574-88 573L-71 580Q-98 581-108 552',low,'opacity=".62"')+
      box(-114,675,91,28,low,5)+
      times(12,i=>line(`M${-106+i*7} 679v20`,high,1.5,.36))+
      dot(-58,424,5,dark)+dot(-58,424,3,trim)+
      line('M-58 424Q-62 450-53 475Q-50 490-54 515',dark,5)+
      line('M-58 424Q-63 450-55 475Q-52 490-56 515',trim,2.7)+
      line('M-56 509v11','#ffdc94',4);
    const sleeve = path('M-117 407Q-157 417-153 479Q-155 500-165 546Q-178 584-158 619L-128 680Q-98 689-83 659L-109 598Q-92 571-100 549Q-94 512-104 478L-101 434Z',paint('sleeve'))+
      path('M-108 459Q-101 531-127 564Q-119 564-112 561Q-136 578-146 591Q-112 579-107 589Q-93 562-100 548Q-90 476-108 459Z',dark,'opacity=".46"')+
      path('M-165 549L-151 568L-165 561Q-152 580-139 585L-165 576Q-159 621-129 662L-158 621Q-175 593-165 549',high,'opacity=".58"')+
      path('M-146 465Q-131 451-104 462L-102 471Q-129 463-149 475Z',trim,'opacity=".88"')+
      line('M-149 480Q-123 467-102 478',trim,2.5,.84)+
      path('M-129 664Q-108 669-91 647L-77 671Q-93 700-114 695Z',low)+
      line('M-127 668Q-104 669-90 651',high,1.75)+
      line('M-125 415Q-152 427-152 473Q-151 511-165 545',trim,3,.73)+
      line('M-105 448Q-86 522-106 594',mid,2,.72);
    return group(`scale(${width} 1)`,shirt + neck + pair(halfJacket)+
      group('translate(78 472)',dot(0,0,14,dark)+dot(0,0,12,mid)+sparkle(0,0,12,trim)+dot(6,-5,2,trim))+
      pair(sleeve));
  }

  function companion(skin,hair,outfit) {
    const man=look.gender==='man', short=look.gender==='nonbinary';
    const jeans = pair(path('M0 651Q-62 644-110 657Q-151 728-115 865L-99 1027H-32L-2 783H0Z',paint('denim'))+
      line('M-119 692Q-88 736-49 716M-121 701Q-90 744-51 723','#9dbfdd',1.8,.44) +
      line('M-14 689V744Q-8 761 0 758','#9dbfdd',1.8,.29)+
      path('M-5 755Q-57 768-89 741L-49 773L-75 776Q-43 786-14 774Z','#1d243c','opacity=".38"'));
    return `<g class="loft-avatar">${jeans}<g class="loft-breathe">${hairBack(man,short)}${jacket(man,outfit)}
      <g class="loft-nod">${head(man,short,skin,hair)}</g></g></g>`;
  }
  function pet(still) {
    const stand = oval(0,144,69,12,'#17102d') + box(-44,76,88,69,paint('wood'),9)+
      box(-62,66,124,20,paint('wood'),9) + oval(0,66,62,12,paint('fabric'));
    const body = oval(0,63,47,8,'#17102d','opacity=".68"')+
      path('M17 45Q43 57 49 37C60 12 26 2 47-29','#0000','class="loft-tail" stroke="#eb9260" stroke-width="13" stroke-linecap="round"')+
      oval(0,32,31,33,paint('fur'))+
      oval(0,37,22,22,'#fff5d8')+
      pair(oval(13,57,13,8,'#fff5d8')+oval(13,43,11,16,paint('fur')))+
      path('M-36 0Q-41-26-32-48L-12-31H12L32-48Q40-25 36 0Z',paint('fur'))+
      pair(path('M-31-37L-20-27L-33-16Z','#ee846d'))+
      oval(0,-3,37,31,paint('fur'))+
      pair(path('M-4-32L-8-18L-14-30M-15-29L-21-18L-24-26','#b55647')+
        oval(-9,9,13,9,'#fff1cc')+dot(-15,-4,6.5,'#3c2335')+dot(-17,-6,2.2,'white')+
        line('M-21 6l-18-2M-22 10l-16 5','#864853',1.6)+
        line('M-7 12Q-3 14 0 9','#864853',1.6))+
      path('M-4 5Q0 3 4 5Q0 12-4 5','#c46060')+
      line('M-21 22Q0 31 21 22','#3abeb0',5)+dot(0,27,6,paint('gold'));
    return still ? group('translate(125 522) rotate(8)',body) :
      group('translate(187 548) scale(.93)',stand+body);
  }


  function colors(s,h,o) {
    return gradient('wall',['#111530','#4e3d68','#6b4760','#281b35']) +
      gradient('sky',['#101f59','#3d5ea2','#b281c7','#ff9897','#ffc095']) +
      gradient('wood',['#b16968','#693955','#351f43']) +
      gradient('floor',['#5b3d57','#241f46']) +
      glow('warm','#ff9c58') + glow('moonGlow','#a0d3ff') +
      gradient('seat',['#e3838e','#94516e','#57325d']) +
      gradient('print',['#5b417b','#ef7b76','#ffb86c']) +
      gradient('fabric',['#e38864','#ffdc8c','#fff4c6','#ffd184','#f3875c'],'x') +
      gradient('gold',['#a65042','#ffd890','#fff6bd','#af5540','#ffd16b'],'x') +
      gradient('pot',['#b05858','#fb9b6d','#c85a52','#88384d'],'x') +
      gradient('fur',['#ffde9a','#ffbe70','#dc7657'],'r')+
      gradient('complexion',[s[0],s[1],s[1],s[2],s[3]],'r','cx="44%" cy="53%" r="60%"')+
      gradient('rim',['#9acaef/0.6','#9acaef/0','#9acaef/0','#ffd293/0','#ffd293/0.36'],'x')+
      gradient('neck',[s[3],s[2],s[1],s[1]])+
      gradient('nose',[s[3]+'/0',s[3]+'/0.14',s[3]+'/0.64'])+
      gradient('socket',[s[4]+'/0.55',s[3]+'/0.1'])+
      gradient('blush',['#ec465e/0.36','#f14156/0'],'r')+
      gradient('eye',['#b9aabb','#fff4f1','#fffef9'])+
      gradient('iris',['#241d39','#18545c','#6de5db'])+
      gradient('lip',['#b03451','#d74c60','#ff8c7f'])+
      gradient('hair',[h[1],h[0],h[2],h[1],h[0]],'x')+
      gradient('hairTop',[h[2],h[1],h[0],h[1]])+
      gradient('sheen',[h[3]+'/0',h[3]+'/0.73',h[3]+'/0'],'x')+
      gradient('shirt',['#cfb5b7','#fff5df','#e8d1c5','#b89fa8'])+
      gradient('coat',[o[0],o[1],o[2],o[1]],'x')+
      gradient('sleeve',[o[3],o[2],o[1],o[0]],'x')+
      gradient('fold',[o[3],o[2],o[1],o[0]])+
      gradient('denim',['#354168','#516389','#344264','#202340'],'x');
  }

  function scene(still=false) {
    const skin=palettes.skin[look.skin], hair=palettes.hair[look.hair], outfit=palettes.outfit[look.outfit];
    const frame = still ? 'width="864" height="1080" viewBox="-186 108 372 465"' :
      'width="1024" height="1024" viewBox="-512 0 1024 1024"';
    const content = `<svg class="loft-scene" xmlns="http://www.w3.org/2000/svg" ${frame} aria-hidden="true">
      <defs>${colors(skin,hair,outfit)}</defs>${livingRoom()}${companion(skin,hair,outfit)}
      ${look.pet === 'cat' ? pet(still) : ''}</svg>`;
    // Unique gradients and window clips for simultaneous room and editor previews.
    return content.replace(/rr-/g,'rr-'+(++serial)+'-');
  }

  function render(container, redraw) {
    // No profile strings are interpolated into the SVG. Only fixed artwork and
    // whitelisted palettes above can supply markup, even after a storage edit.
    if(redraw) container.innerHTML=scene();
    container.classList.toggle('loft-speaking',look.speaking);
  }
  function mount(container) {
    if(mounts.has(container)) return mounts.get(container);
    const dispose = () => {
      if (mounts.get(container)!==dispose) return;
      mounts.delete(container);
      container.replaceChildren();
      container.classList.remove('loft-view','loft-speaking');
    };
    mounts.set(container,dispose);
    container.classList.add('loft-view');
    render(container,true);
    return dispose;
  }
  function update(changes={}) {
    const next = {...look};
    for(const [key,choices] of Object.entries(palettes)) {
      if(typeof changes[key]==='string' && Object.hasOwn(choices,changes[key])) next[key]=changes[key];
    }
    if(['woman','man','nonbinary'].includes(changes.gender)) next.gender=changes.gender;
    if(['','cat'].includes(changes.pet)) next.pet=changes.pet;
    if(Array.isArray(changes.decor)) next.decor=['lamp','poster','plant','sofa'].filter(key=>changes.decor.includes(key));
    if(typeof changes.speaking==='boolean') next.speaking=changes.speaking;
    const redraw = Object.keys(next).some(key=>key!=='speaking' && String(next[key])!==String(look[key]));
    look=next;
    mounts.forEach((_,container)=>render(container,redraw));
  }
  async function selfie() {
    const url=URL.createObjectURL(new Blob([scene(true)],{type:'image/svg+xml;charset=utf-8'}));
    try {
      const image=new Image();
      image.src=url;
      await image.decode();
      const canvas=document.createElement('canvas');
      canvas.width=image.naturalWidth;
      canvas.height=image.naturalHeight;
      const ctx=canvas.getContext('2d');
      if(!ctx) throw new Error('Drawing is unavailable.');
      ctx.drawImage(image,0,0);
      return await new Promise((resolve,reject)=>canvas.toBlob(blob=>{
        if(blob) resolve(blob);
        else reject(new Error('Could not make this portrait.'));
      },'image/jpeg',.93));
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  window.RealmsRoom=Object.freeze({mount,update,selfie});
})();
