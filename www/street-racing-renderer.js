import {cinematicFragment} from './street-racing-cinematic.js';
import {sculpt} from './street-racing-sculpt.js'
import {paintStyle,neonStyle} from './street-racing-livery.js'
import {streetFxFragment} from './street-racing-streetfx.js'
import {pavementAtlas,haloUniforms,lightWidth,lightHeight} from './street-racing-lighting.js'
import {ranges,viewTest,drawRanges} from './street-racing-visibility.js'
import {atRoad} from './street-racing-world.js'
import {createChase} from './street-racing-chase.js'
import {createDriftEffects} from './street-racing-driftfx.js'
// Bayglass Coast. All models are authored here in metres, Y up, +Z forward.
// WebGL 1, no external assets, network, ambient clock, or game-state writes.
const softwarePreset=[.75,180000,0,150,16,150];
const quality = {
  // DPR limit, pixel budget, mirror scale, city range, rival LOD and draw ranges (m).
  performance: [1.6, 1400000, 0, 175, 16, 150],
  balanced: [1.4, 1750000, .38, 270, 18, 205],
  high: [2, 3200000, .66, 415, 20, 270],
}
const {sin,cos,PI,hypot,max,min,abs,ceil,floor} = Math
// One controller per canvas. Only active driving submits a RAF gap. Never
// change the selected preset, mirror policy, or use the simulation clock.
function adaptiveResolution(){
  const scales=[1,.8,.625]
  let level=0,elapsed=0,count=0,slow=0,fast=0,healthyWindows=0
  function clearWindow(){elapsed=count=slow=fast=0}
  function sample(gap,presetChanged){
    if(presetChanged)level=0
    if(presetChanged||!Number.isFinite(gap)||gap<=0||gap>2000){
      // Resume and out-of-band draws break the run but keep the current
      // resolution. Changing presets always starts at its native budget.
      clearWindow()
      healthyWindows=0
      return
    }
    // Each window needs at least six intervals, even on severely slow
    // devices. A stall cannot count as a whole window or dominate the vote.
    elapsed+=min(gap,200)
    count++
    if(gap>=40)slow++
    if(gap<=22)fast++
    if(elapsed<1200)return
    healthyWindows=level>0&&fast>=.9*count?healthyWindows+1:0
    if(slow>=.75*count)level=min(scales.length-1,level+1)
    else if(healthyWindows===4){level--;healthyWindows=0}
    clearWindow()
  }
  return {sample,get scale(){return scales[level]}}
}
const plus = (a,b) => a.map((x,i)=>x+b[i])
const sub = (a,b) => a.map((x,i)=>x-b[i])
const mul = (a,k) => a.map(x=>x*k)
const unit = a => mul(a,1/(hypot(...a)||1))
const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a]
function color(c) {
  if(Array.isArray(c)) return max(...c)>1 ? mul(c,1/255) : c
  const n = typeof c==='number' ? c : parseInt(c?.replace('#','') || '708da1',16)
  return [(n>>16)/255, (n>>8&255)/255, (n&255)/255]
}
function random(seed) {
  return ()=> (seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
}
// Every vertex holds position, surface normal, albedo and material index.
function mesh() {
  const data = []
  let transform = v=>v
  function frame(x,y,z,angle=0) {
    const a=cos(angle), b=sin(angle)
    transform=([i,j,k])=>[x+i*a+k*b,y+j,z+k*a-i*b]
  }
  function face(v,c,m=0,n) {
    const p=v.map(transform)
    const norm=n || unit(cross(sub(p[1],p[0]),sub(p[2],p[0])))
    const gradient=Array.isArray(c?.[0]),rgb=gradient?c:color(c)
    for(let j=2;j<p.length;j++) for(const i of [0,j-1,j]) data.push(...p[i],...(Array.isArray(norm[0])?norm[i]:norm),...(gradient?rgb[i]:rgb),m)
  }
  function floorRect(x,y,z,w,d,c,m) {
    const i=w/2,k=d/2
    face([[x-i,y,z-k],[x-i,y,z+k],[x+i,y,z+k],[x+i,y,z-k]],c,m)
  }
  function beam(a,b,w,d,c,m=0,capped=true) {
    const along=unit(sub(b,a))
    const r=unit(cross(along,abs(along[1])>.99?[0,0,1]:[0,1,0]))
    const u=cross(along,r)
    const corners = p => [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>plus(p,plus(mul(r,w*i/2),mul(u,d*j/2))))
    const e=corners(a),f=corners(b)
    for(let i=0;i<4;i++) face([e[i], e[(i+1)%4], f[(i+1)%4], f[i]],c,m)
    if(capped){face(f,c,m);face(e.reverse(),c,m)}
  }
  function box(x,y,z,w,h,d,c,m) {
    beam([x,y-h/2,z],[x,y+h/2,z],w,d,c,m)
  }
  return {data,frame,face,beam,box,floorRect}
}
const STEEL=0x304257, IVORY=0xd2dce0, GOLD=0xffac45, AQUA=0x41fbec, NAVY=0x162236
const sides=[-1,1]

// Articulated truss cranes with diagonal braces, trolley, hook and winch cabin.
function crane(s,x,z,yaw,customStreet) {
  const {frame,box,beam,face,floorRect}=s
  frame(x,0,z,yaw)
  const orange=0xdd5634
  for(const i of sides) for(const j of sides) {
    if(customStreet){
      // The warning band replaces the upper part of each face without
      // extending beyond the original 2 x 3 metre collision footprint.
      const corners=[[-1,1.5],[1,1.5],[1,-1.5],[-1,-1.5]]
      const point=(k,y)=>[i*5+corners[k%4][0],y,j*4+corners[k%4][1]]
      for(let k=0;k<4;k++)for(const [a,b,c,m] of [[0,.97,STEEL,0],[.97,1.4,GOLD,19]])
        face([point(k,a),point(k+1,a),point(k+1,b),point(k,b)],c,m)
      floorRect(i*5,1.4,j*4,2,3,STEEL)
      face(corners.map((_,k)=>point(k,0)).reverse(),STEEL)
    }else box(i*5,.7,4*j,2,1.4,3,STEEL)
    beam([5*i,.8,j*4],[i*2,16,j*3],1.1,.85,orange)
    beam([i*4,6,j*3.6],[i*2,15,-j*3],.42,.42,orange)
    beam([i*2,15,j*3],[0,24,j*3],.7,.65,orange)
    beam([0,24,j*3],[i*16,16,j*3],.12,.12,STEEL)
  }
  for(const j of sides) {
    for(const y of [14,16])box(4,y,j*3,42,.48,.54,orange)
    // Each diagonal terminates inside both chords. Reuse the 112 hidden
    // cap triangles for the inspection gallery facing Dock Gate.
    if(customStreet){
      for(let k=0;k<14;k++){
        const t=-16.88+(41.76/14)*k,y=k%2?16:14
        beam([t,y,j*3],[t+41.76/14,30-y,j*3],.26,.25,k<2||k>=12?IVORY:orange,0,false)
      }
    }else for(let t=-17;t<25;t+=2)beam([t,14,j*3],[t+2,16,j*3],.22,.2,orange)
    box(10,11,j*.7,.07,6,.07,NAVY)
    box(24,16.4,3*j,.26,.26,.26,0xff4235,1)
  }
  box(0,23.8,0,1,1,6.7,orange)
  box(4,14,0,42,.38,6,STEEL)
  box(-10,16,0,5,4,6,IVORY);box(-10,16.3,0,5.1,1.6,6.1,NAVY,6)
  box(10,8,0,2,.5,3,GOLD);box(10,7.4,0,.28,1,.3,NAVY)
  if(customStreet){
    craneCab(s,z===42||z===230)
    craneGallery(s)
  }
}
// The two braces seat in the road-facing legs. All five stanchions enter
// the deck and top rail. The narrow light runs beneath the outer lip.
function craneGallery({box,beam}){
  box(-4.9,6.58,0,2.4,.42,9.5,GOLD,19)
  box(-5.85,6.32,0,.34,.16,6.2,0xffdfa0,17)
  for(const y of [7.28,7.86])box(-5.94,y,0,.145,.145,9.42,GOLD)
  for(const z of [-4.56,-2.28,0,2.28,4.56])
    beam([-5.94,6.69,z],[-5.94,7.86,z],.12,.12,IVORY,0,false)
  for(const i of sides)
    beam([-4.4,3.84,3.8*i],[-5.76,6.55,3.8*i],.27,.29,STEEL)
}
// Suspended glazed operator station on the waterside arm. The eight panels
// of each wall meet edge to edge, including the raked window mullions.
function craneCab({box,face},warm){
  const low=color(warm?0x78452a:0x254151),high=color(warm?0xffcf82:0x81b4cb)
  const glass=[low,low,high,high]
  box(6,13.53,0,4.4,.56,4.4,STEEL)
  box(6,10.27,0,3.5,.34,3.5,NAVY)
  for(let k=0;k<4;k++){
    const point=(u,y,r)=>[[6+u,y,r],[6+r,y,-u],[6-u,y,-r],[6-r,y,u]][k]
    face([point(-1.66,10.44,1.66),point(1.66,10.44,1.66),
          point(1.74,11.23,1.74),point(-1.74,11.23,1.74)],IVORY)
    const cuts=[-1,-.87,-.36,-.29,.29,.36,.87,1]
    for(let j=0;j<7;j++){
      const a=cuts[j],b=cuts[j+1]
      face([point(a*1.74,11.23,1.74),point(b*1.74,11.23,1.74),
            point(b*2.05,13.25,2.05),point(a*2.05,13.25,2.05)],j%2?glass:NAVY,j%2?17:0)
    }
  }
  // Two downlights and a separate hoist carriage on the existing cables.
  for(const i of sides)box(6,10.01,i*1.27,1.85,.18,.39,0xffdda2,17)
  box(10,13.43,0,2.4,.76,3.74,STEEL)
  box(10,12.86,0,1.75,.38,3.23,GOLD,19)
}
// Seven split fronds, two young spears, a mulch bed and two clumps of ornamental grass share
// the old 88 foliage triangles. Work in the palm's local roadside frame.
function coastPlanting(face,crown,h,r){
  const phase=(h-5)*PI
  const base=color(0x214637),rib=color(0x94bc55),mid=color(0x63993c)
  // Consume the same eleven pairs as the stock crown, including four pairs
  // that now drive variation in the planting at the foot of the tree.
  const seeds=Array.from({length:11},()=>[r(),r()])
  for(let k=0;k<7;k++){
    const [u,v]=seeds[k],a=phase+2*PI*(k+.16*u)/7
    const len=2.05+.94*u,drop=1.47*v-1.29,arch=.56+.28*v
    const p=(d,b,s=0)=>[crown[0]+cos(a)*len*d+sin(a)*s,h+b,crown[2]+sin(a)*len*d-cos(a)*s]
    const high=p(.35,arch),bend=p(.72,.48+.35*drop),tip=p(1,drop)
    for(const sign of sides){
      // A deep V cut interrupts each drooping edge. Keep the ridge continuous.
      const w=sign*(.32+.10*u)
      const lobe=p(.51,.11+.32*drop,w),slit=p(.45,.47+.19*v,w*.13)
      const end=p(.79,.64*drop-.14,.66*w)
      const edge=color(sign===1?0x18573e:0x38824a)
      face([crown,high,lobe],[base,rib,edge],21)
      face([high,slit,lobe],[rib,mid,edge],21)
      face([high,bend,slit],[rib,mid,mid],21)
      face([bend,end,slit],[mid,edge,mid],21)
      face([bend,tip,end],[mid,base,edge],21)
    }
  }
  // Young, upright leaf spears rise from the centre of the rosette.
  for(const sign of sides){
    const a=phase+sign*1.47,dx=cos(a),dz=sin(a)
    const tip=[crown[0]+dx*1.23,h+1.04,crown[2]+dz*1.23]
    for(const b of sides){
      const edge=[crown[0]+dx*.54+dz*b*.22,h+.77,crown[2]+dz*.54-dx*b*.22]
      face([crown,edge,tip],[base,b===1?mid:rib,color(0xcbde6b)],21)
    }
  }
  // A shallow, elongated tree pit and low, soft blades. No raised border.
  const soil=color(0x423d29),rim=color(0x81654a)
  face([[-.56,-.022,-1.48],[-.56,-.022,1.48],[.56,-.022,1.48],[.56,-.022,-1.48]],
       [soil,rim,soil,rim])
  for(const sign of sides)for(let j=0;j<6;j++){
    const [u,v]=seeds[7+j%4],a=phase+j*PI/3+.24*u
    const dx=cos(a),dz=sin(a),z=sign*.76
    const root=t=>[dx*.10+dz*t,-.022,z+dz*.10-dx*t]
    const end=[dx*(.4+.2*u),.39+.54*v,z+dz*.33+sign*(.14+.27*u)]
    face([root(-.18),root(.18),end],[base,mid,color(j%3?0xbfe66f:0xffba49)],21)
  }
}
function palm({face},x,z,r,customStreet) {
  // Tapered, gently leaning trunk with curved, folded mature fronds.
  // Preserve the old random sequence and crown radius at every palm.
  const h=5+2*r(), crown=[x+.42,h,z]
  const stem=(t,rad)=>Array.from({length:7},(_,k)=>{
    const a=2*PI*k/7
    return [x+.42*t*t+rad*cos(a),h*t,z+rad*sin(a)]
  })
  const trunk=[stem(0,.22),stem(.48,.151),stem(1,.118)]
  for(let j=1;j<trunk.length;j++)for(let k=0;k<7;k++){
    const q=(k+1)%7
    face([trunk[j-1][k],trunk[j-1][q],trunk[j][q],trunk[j][k]],0x806b51,20)
  }
  if(customStreet)return coastPlanting(face,crown,h,r)
  for(let k=0;k<11;k++) {
    const a=k*2.4,l=1.5+r()*1.5,drop=r()*1.7-1.3
    const p=(d,b,s=0)=>[crown[0]+cos(a)*l*d+sin(a)*s,h+b,z+sin(a)*l*d-cos(a)*s]
    const top=p(.32,1.04), bend=p(.69,.62+drop*.22), tip=p(1,drop)
    // Two folded lobes taper towards the pointed tip; asymmetrical
    // joints resemble overlapping leaflets rather than rigid triangles.
    for(const sign of sides){
      const e=p(.35,.79,sign*.32*l/2.4), f=p(.73,.34+drop*.26,sign*.30*l/2.4)
      const c=sign===1?0x3a7750:0x639650
      face([crown,top,e],c,21)
      face([top,bend,f,e],c,21)
      face([bend,tip,f],sign===1?0x2c634a:0x52844b,21)
    }
  }
}
// Decorative ferry stays entirely in the western ocean, beyond the legal
// driving bounds and every physical collider. Only the pose is time-based.
export function coastalFerryPose(world,time=0){
  const b=world.bounds
  if(!b||!Number.isFinite(time)||![b.minX,b.minZ,b.maxZ].every(Number.isFinite))return null
  const cx=b.minX-86,cz=(b.minZ+b.maxZ)/2,rx=27,rz=min(138,(b.maxZ-b.minZ)*.34)
  if(rz<30)return null
  const margin=15
  if(!world.water?.some(p=>cx-rx-margin>=p.x-p.w/2&&cx+rx+margin<=p.x+p.w/2&&
      cz-rz-margin>=p.z-p.d/2&&cz+rz+margin<=p.z+p.d/2))return null
  const angle=((time%180)+180)%180*2*PI/180-2.60
  return {x:cx+rx*cos(angle),z:cz+rz*sin(angle),heading:Math.atan2(-rx*sin(angle),rz*cos(angle))}
}
// Original coastal passenger ferry: tapered displacement hull, two decks,
// wheelhouse, windows, rails, ventilators and navigation lights. One compact
// mesh, no textures, collision or full-detail vehicle model required.
function ferryMesh(){
  const m=mesh(),{face,box,beam}=m
  const hull=0x183c4b,stripe=0xce623e,deck=0xf0e6d7,glass=0x356177
  const ring=[[-3.3,-9.8],[-3.6,5.5],[-2.7,9.1],[0,11.4],[2.7,9.1],[3.6,5.5],[3.3,-9.8]]
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length]
    const v=(p,y,scale=1)=>[p[0]*scale,y,p[1]*scale]
    face([v(a,-.38,.86),v(b,-.38,.86),v(b,.65),v(a,.65)],hull)
    face([v(a,.65),v(b,.65),v(b,1.05),v(a,1.05)],stripe)
    face([v(a,1.05),v(b,1.05),v(b,1.40),v(a,1.40)],deck)
  }
  face(ring.map(p=>[p[0],1.41,p[1]]),deck)
  box(0,2.3,-.7,5.7,1.8,14.6,deck)
  box(0,3.24,-.65,6.0,.25,14.9,hull)
  // The wheelhouse wraps around two chamfered corners. Its forward
  // windscreen rakes out to the visor to deflect reflections from the helm.
  const bridge=[[-2.26,.55],[-2.26,5.12],[-1.54,5.88],[1.54,5.88],[2.26,5.12],[2.26,.55]]
  const tier=(y,s,r)=>bridge.map(([x,z])=>[x*s,y,z+(z>5?r:0)])
  const belt=(lo,hi,c,m=0)=>{
    for(let i=0;i<lo.length;i++){
      const j=(i+1)%lo.length
      face([lo[i],lo[j],hi[j],hi[i]],c,m)
    }
  }
  const sill=tier(3.51,1,0),head=tier(3.98,1.03,.24)
  belt(tier(3.365,1,0),sill,deck)
  // The twelve rail posts end inside the deck and handrails. Their
  // 48 buried cap triangles pay for split glazing around the whole helm.
  const shade=color(0x254d62),sky=color(0xb4dbe4)
  for(let i=0;i<bridge.length;i++){
    const j=(i+1)%bridge.length
    const point=(row,t)=>plus(row[i],mul(sub(row[j],row[i]),t))
    const cuts=i===1||i===3?[0,.13,.87,1]:
      i===2?[0,.04,.31,.35,.65,.69,.96,1]:
      i===5?[0,.04,.96,1]:[0,.04,.32,.35,.65,.68,.96,1]
    for(let k=1;k<cuts.length;k++){
      const a=cuts[k-1],b=cuts[k],pane=k%2===0
      face([point(sill,a),point(sill,b),point(head,b),point(head,a)],
        pane?[shade,shade,sky,sky]:0x123345,pane?17:0)
    }
  }
  const roof=tier(4.14,1.09,.36),lip=tier(3.98,1.09,.36)
  belt(lip,roof,hull)
  face(roof,deck)
  face(lip.reverse(),hull)
  for(const side of sides){
    // Recess each luminous pane into a bevelled gasket. No buried
    // backfaces or overlapping solid boxes behind the glass.
    for(let i=0;i<7;i++){
      const z=-6.4+i*1.75
      const rim=(x,w,h,b)=>[[-w+b,-h],[w-b,-h],[w,-h+b],[w,h-b],
        [w-b,h],[-w+b,h],[-w,h-b],[-w,-h+b]].map(([u,v])=>[side*x,2.48+v,z-side*u])
      const outer=rim(2.925,.74,.47,.15),pane=rim(2.875,.62,.36,.1)
      belt(outer,pane,glass)
      face(pane,0x7e9bab,17)
    }
    for(const z of [-8.8,-5.8,-2.8,.2,3.2,6.2]){
      beam([side*3.18,1.4,z],[side*3.18,2.0,z],.075,.075,hull,0,false)
    }
    beam([side*3.18,2,-8.8],[side*3.18,2,6.2],.09,.09,hull)
    box(side*2.4,3.6,3,.30,.24,.26,side<0?0xff5a42:0x52f7bd,17)
  }
  // Swept oval uptake with a painted collar and dark open throat.
  const uptake=(y,r)=>Array.from({length:10},(_,j)=>{
    const t=j*PI/5
    return [.74*r*sin(t),y,-3-.36*(y-3.365)+.91*r*cos(t)]
  })
  const collar=uptake(4.35,.88),rim=uptake(4.7,.86),throat=uptake(4.7,.65)
  belt(uptake(3.365,1),collar,hull)
  belt(collar,rim,stripe)
  belt(rim,throat,0x475363)
  belt(throat,uptake(4.46,.65),NAVY)
  face(uptake(4.46,.65),0x0b1820)
  beam([0,4.12,3.4],[0,5.7,3.4],.14,.14,hull)
  beam([-1.2,5.4,3.4],[1.2,5.4,3.4],.12,.12,hull)
  box(0,5.73,3.4,.23,.22,.23,0xfff0bd,17)
  return m
}
// A closed sweep from the collision plinth through the elbow to the visor.
// Keep the lens centred on the same (2 m, 7.53 m) halo and pavement light.
function streetLamp({face},side,warm){
  const paint=warm?0xffa142:0x45d3da,glass=warm?0xffc575:0xb2edff
  const ring=(a,h,b,k,w)=>[[-side*a,h,-w],[-side*a,h,w],[-side*b,k,w],[-side*b,k,-w]]
  const sections=[
    ring(-.225,0,.225,0,.225),
    ring(-.2,.82,.2,.82,.2),
    ring(-.118,1.11,.118,1.11,.118),
    ring(-.084,6.28,.084,6.28,.084),
    ring(.246,7.147,.411,7.023,.084),
    ring(1.16,7.77,1.16,7.59,.084),
    ring(1.3,7.77,1.3,7.53,.23),
    ring(2.7,7.695,2.7,7.53,.18)
  ]
  const panel=(v,c,m=0)=>face(side>0?v.reverse():v,c,m)
  panel([...sections[0]].reverse(),NAVY)
  for(let i=0;i<7;i++)for(let j=0;j<4;j++){
    const a=sections[i],b=sections[i+1],k=(j+1)%4
    const lens=i===6&&j===2
    const tint=i===0?NAVY:i===1||i===5?paint:i===6?STEEL:0x577182
    panel([a[j],a[k],b[k],b[j]],lens?glass:tint,lens?17:0)
  }
  panel(sections[7],paint)
}
// Faceted curb stones. Reuse the buried underside for a diagonal
// guide light cut into the sloped road face. The ends remain closed.
function curbStone({face},side,w,k,length,harbor,mark){
  const half=(length-.04)/2
  const section=z=>[[.01,-.06],[.145,.17],[.43,.17],[.43,-.06]]
    .map(([x,y])=>[side*(w+x),y,k+z])
  const a=section(-half),b=section(half)
  const panel=(v,c,m=0)=>face(side>0?v:v.reverse(),c,m)
  panel(a.slice(),STEEL)
  panel(b.slice().reverse(),STEEL)
  const start=section(-half+length*.22)[0],end=section(-half+length*.29)[1]
  panel([a[0],start,end,a[1]],harbor?0xffac43:0x67e5ee,17)
  panel([start,b[0],b[1],end],mark?STEEL:0x62737c)
  panel([a[1],b[1],b[2],a[2]],mark?(harbor?GOLD:0x549ea7):0xb4c1bf)
  panel([a[2],b[2],b[3],a[3]],0x788990)
}
function streets(g,s,world,lights,customStreet) {
  const {box,beam}=s
  const {minX,maxX,minZ,maxZ}=world.bounds
  const future=world.cityId==='meridian'
  g.floorRect((minX+maxX)/2,-.045,(minZ+maxZ)/2,maxX-minX,maxZ-minZ,future?0x424952:0x79848b,8)
  for(const p of world.water)g.floorRect(p.x,-.025,p.z,p.w,p.d,0x348ba1,4)
  if(!future){
  // The exterior ocean strips avoid coplanarity with the actual canal reaches.
  g.floorRect((minX+maxX)/2,-.025,maxZ+400,maxX-minX,800,0x348ba1,4)
  g.floorRect(maxX+400,-.025,(minZ+maxZ)/2,800,maxZ-minZ,0x348ba1,4)
  box(minX,-.3,(minZ+maxZ)/2,.6,.86,maxZ-minZ,STEEL)
  box((minX+maxX)/2,-.3,minZ,maxX-minX,.86,.6,STEEL)
  }else{
    g.floorRect((minX+maxX)/2,-.12,(minZ+maxZ)/2,2200,1600,0x303944,8)
  }
  const r=random(860)
  for(const road of world.roads) {
    const {a,b,width}=road, other=world.roads.filter(k=>k!==road)
    const yaw=Math.atan2(b[0]-a[0],b[1]-a[1]), L=hypot(...sub(b,a)), w=width/2
    const loc=(i,k)=>[a[0]+sin(yaw)*k+cos(yaw)*i,a[1]+cos(yaw)*k-sin(yaw)*i]
    for(const m of [g,s])m.frame(a[0],0,a[1],yaw)
    g.floorRect(0,.001,L/2,width,L+width,0x464c57,3)
    const n=ceil(L/5),l=L/n
    for(let t=0;t<n;t++) {
      const k=l*(t+.5)
      if(!atRoad(other,...loc(0,k),1.5)) {
        for(const i of sides)g.floorRect(.135*i,.015,k,.105,l+.003,0xffc556,9)
        if(width>=17 && t%2===0)for(const i of sides)g.floorRect(w*i*.5,.015,k,.14,3.9,IVORY,9)
      }
      for(const i of sides) {
        if(atRoad(other,...loc(i*w,k),2.5)) continue
        g.floorRect(i*(w-.55),.015,k,.145,l+.002,IVORY,9)
        if(customStreet&&!future)curbStone(s,i,w,k,l,loc(i*w,k)[0]<335,t%4===0)
        else box(i*(w+.22),.055,k,.42,.23,l-.04,future?(t%4===0?0x36dbea:0x627884):t%4===0?GOLD:0xacbbc1)
        if(future && t%2===0)box(i*(w+.22),.19,k,.18,.045,l*.78,0x5cf5ff,17)
      }
    }
  }
  for(const {kind,x,z,yaw,side:i} of world.roadside){
    if(kind==='gate-foot')continue
    s.frame(x,0,z,yaw)
    if(kind==='palm'){palm(s,0,0,r,customStreet&&!future);continue}
    const px=x-i*2*cos(yaw),pz=z+i*2*sin(yaw)
    if(customStreet&&!future)streetLamp(s,i,px<335)
    else{
      box(0,.55,0,.45,1.1,.45,STEEL);box(0,3.75,0,.15,7.5,.15,STEEL)
      beam([0,6.85,0],[-i*1.4,7.68,0],.14,.14,STEEL)
      box(-i*2,7.68,0,1.68,.18,.46,STEEL)
      box(-i*2,7.56,0,1.45,.1,.4,px<335?0xffc575:0xb2edff,17)
    }
    lights.push([px,pz,px<335?0:1])
  }
  if(future)for(const {x,z,yaw,span} of world.gates){
    s.frame(x,0,z,yaw)
    const blue=0x62e5ff,purple=0xd77bff
    for(const i of sides){
      box(i*span,7,0,1.15,14,1.15,0x253b54,22)
      box(i*span,7,0,.36,13.8,1.17,blue,17)
      beam([i*span,13.6,0],[i*(span-4),18,0],.95,.95,0x2f4d64)
      beam([i*span,13.4,.55],[i*(span-4),17.8,.55],.16,.16,blue,17)
    }
    box(0,18,0,(span-4)*2,1.25,1.8,0x273a50,22)
    box(0,18.67,0,(span-4)*2,.15,1.82,purple,17)
    box(0,17.39,0,(span-4)*2,.13,1.84,blue,17)
    // Centre crest, a simple original segmented light emblem.
    box(0,19.55,0,4.6,1.8,1.95,0x29384d,22)
    for(const i of [-1,0,1])box(i*1.15,19.55,1.01,.48,1.25,.1,blue,17)
  }
  for(const m of [g,s])m.frame(0,0,0)
  for(const node of world.nodes) {
    const {x,z}=node
    if(x<360) continue
    for(const side of sides) for(let i=-4;i<=4;i++){
      if(atRoad(world.roads,x+side*12,z+i,0))g.floorRect(x+side*12,.021,z+i,2.7,.52,0xbfcdd3,9)
    }
  }
  if(!future){
  for(const z of [42,120,230,315])crane(s,minX+9,z,Math.PI,customStreet)
  s.frame(0,0,0)
  for(let k=0;k<20;k++){
    const x=minX+3, z=k*20
    box(x,.47,z,.6,1,.6,GOLD)
    box(x,.7,z,.63,.3,.63,NAVY)
  }
  // A low double rail makes the second canal crossing recognizable in
  // both ordinary and cinematic modes. Match the shared edge fixtures.
  for(const rail of world.quayFixtures||[]){
    if(rail.kind!=='causeway-rail')continue
    const {x,z,w,d,end,reflector}=rail
    box(x,.91,z,w,.14,d*.8,0xb4c0c8)
    box(x,.46,z,w,.10,d*.64,0x687a87)
    for(const px of end?[x-w/2+.12,x+w/2-.12]:[x-w/2+.12]){
      box(px,.5,z,.22,1,d,STEEL)
      box(px,.09,z,.24,.18,d,0x52616d)
    }
    if(reflector)box(x,.91,z,.22,.12,d,0xf9b84f,17)
  }
  }
}
// Paired sloped roofs. The two ridges rise in opposite directions and
// the lower blade sits behind the taller one from the canal.
function sailRoof({face},width,depth,h,light){
  const span=depth*.44
  for(const i of sides){
    const ridge=h+min(h*.18,11)*(i<0?1:.64)
    const a=-span*i, b=span*i
    const end=x=>[[x,h,a],[x,h,b],[x,ridge,b],[x,h+1.4,a]]
    const inner=end(.22*i), outer=end(width*.43*i)
    face(inner,STEEL)
    const edge=outer.slice(2).map(([x,y,z])=>[x,y-.52,z])
    face([outer[0],outer[1],...edge],i<0?0x457c8c:0x354c6b)
    for(let j=1;j<=3;j++){
      const k=(j+1)%4
      face([inner[j],inner[k],outer[k],outer[j]],j===2?IVORY:STEEL)
    }
    face([edge[0],edge[1],outer[3],outer[2]],light,17)
  }
}

// Folded metal fins on the copper towers. Adjacent ridges lean in
// opposite directions and reverse together at each structural joint.
function foldedFin({face},u,z,base,top,lean){
  const bands=max(1,Math.round((top-base)/18))
  const edge=j=>{
    const y=base+(top-base)*j/bands,x=u+(j%2?lean:-lean)
    return [[x-.53,y,z-.06],[x,y,z+.77],[x+.53,y,z-.06]]
  }
  let a=edge(0)
  face(a,STEEL)
  for(let j=1;j<=bands;j++){
    const b=edge(j)
    face([a[0],a[1],b[1],b[0]],0xc99167)
    face([a[1],a[2],b[2],b[1]],0x785544)
    a=b
  }
  face(a,STEEL)
}

// The eastern hotels step away from the boulevard. Upper setbacks
// follow the window grid and never change a street-level footprint.
function tower(s,p,c,light,style){
  const {box,frame}=s,{x,z,w,d,h}=p
  const ribbon=style===0, fluted=style===1
  const hotel=ribbon&&x>590&&z<360, sail=ribbon&&!hotel&&(x<420||h>=70)
  const stone=fluted?0xe6c692:hotel?0xe1baa0:ribbon?0xbacdd1:0xb57755
  const glazing=5+(hotel?3:ribbon?1:2)/16
  const storey=fraction=>floor(h*fraction/3.35)*3.35
  const tiers=hotel?[[storey(.42),0],[storey(.7),2.25],[h,4.5]]:ribbon?[[h,0]]:fluted?
    [[13.4,0],[storey(.74),2.2],[storey(.92),5],[h,8]]:
    [[10.05,0],[storey(.8),2.8],[h,5.4]]
  let bottom=0,X=x
  for(const [top,inset] of tiers){
    const width=w-2*inset, depth=d-2*inset
    X=hotel?x+inset*.93:x
    frame(X,0,z)
    box(0,(top+bottom)/2,0,width,top-bottom,depth,c,glazing)
    // A single projecting slab wraps all four elevations.
    for(let level=bottom+(bottom?3.35:6.7);level<top-.7;level+=ribbon&&!sail?3.35:6.7){
      const overhang=ribbon?1.32:.66
      box(0,level,0,width+overhang,ribbon?.52:.28,depth+overhang,ribbon?stone:STEEL)
    }
    box(0,top,0,width+1,.64,depth+1,stone,22)
    box(0,top-.58,0,width+.84,.16,depth+.84,light,17)
    const base=max(5,bottom)
    for(let k=0;k<4;k++){
      frame(X,0,z,k*PI/2)
      const W=k%2?depth:width,D=k%2?width:depth
      const bays=sail?3:ribbon?1:ceil(W/(fluted?4.8:7.8))
      for(let j=0;j<=bays;j++){
        const edge=j===0||j===bays
        const u=(W-.8)*(j/bays-.5)
        if(!edge&&!ribbon&&!fluted){
          foldedFin(s,u,D/2,base,top,(j%2?1:-1)*(W-.8)*.38/bays)
          continue
        }
        const trim=fluted||edge?stone:mul(c,1.43)
        box(u,(base+top)/2,D/2+.14,edge?1.08:fluted?.82:.49,top-base,.52,trim,22)
        if(fluted&&edge)box(u,(base+top)/2,D/2+.43,.15,top-base-.7,.12,light,1)
      }
    }
    bottom=top
  }
  frame(X,0,z)
  if(sail){
    sailRoof(s,w,d,h,light)
    return
  }
  box(0,h+1,0,w*.35,2.4,d*.42,STEEL)
  if(ribbon){
    box(0,h+2.22,0,w*.4,.28,d*.47,stone)
    frame(x,0,z) // Restore the street frame before drawing the plinth.
  }else{
    box(0,h+5.8,0,.21,8,.21,STEEL)
    box(0,h+9.8,0,.38,.5,.38,0xff4444,1)
  }
}
// Compact original shop signs, drawn in the building's local facade frame.
const shopGlyphs={
  A:['010','101','111','101','101'],B:['110','101','110','101','110'],
  C:['111','100','100','100','111'],D:['110','101','101','101','110'],
  E:['111','100','110','100','111'],F:['111','100','110','100','100'],
  I:['111','010','010','010','111'],K:['101','101','110','101','101'],
  L:['100','100','100','100','111'],M:['101','111','111','101','101'],
  O:['111','101','101','101','111'],P:['110','101','110','100','100'],
  R:['110','101','110','101','101'],S:['111','100','111','001','111'],
  T:['111','010','010','010','010'],U:['101','101','101','101','111'],
  V:['101','101','101','101','010'],Y:['101','101','010','010','010']
}
function facadePanel({face},x,y,z,w,h,c,m=0){
  face([[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]],c,m)
}
function shopSign(s,u,y,z,w,label,tint,scale=.072){
  facadePanel(s,u,y,z,w,scale===.072?.46:scale*6.6,0x263239)
  const {face}=s
  const cell=min(scale,(w-.17)/(label.length*4-1)),right=u+cell*(label.length*4-2)/2
  for(let i=0;i<label.length;i++){
    // NOVA's missing N needs a diagonal between the two uprights.
    if(label[i]==='N'){
      const mid=right-cell*(i*4+1),d=z+.045
      for(const side of sides)facadePanel(s,mid+cell*side,y,d,cell*.9,cell*4.9,tint,17)
      const point=(a,b)=>[mid+a*cell,y+b*cell,d]
      face([point(-.55,-2.28),point(.55,.52),point(.55,2.28),point(-.55,-.52)],tint,17)
      continue
    }
    const glyph=shopGlyphs[label[i]]
    if(!glyph) continue
    for(let row=0;row<5;row++)for(let col=0;col<3;col++){
      if(glyph[row][col]!=='1')continue
      const x=right-cell*(i*4+col),v=y+cell*(2-row),r=cell*.45,d=z+.045
      face([[x-r,v-r,d],[x+r,v-r,d],[x+r,v+r,d],[x-r,v+r,d]],tint,17)
    }
  }
}
// One contiguous, non-overlapping rectangle tiling per shop bay. Kept pure
// so the runtime geometry contract can be exhaustively sampled in tests.
export function storefrontLayout(bay,style,H){
  const hw=bay*.44, opening=(style%2?.25:-.24)*bay
  const dw=min(1.13,bay*.27),jamb=.095
  const l=max(-hw+.14,opening-dw/2),r=min(hw-.14,opening+dw/2)
  const innerL=-hw+jamb,innerR=hw-jamb
  const pieces=[]
  const panel=(a,b,lo,hi,kind)=>{
    if(b>a&&hi>lo)pieces.push({a,b,lo,hi,kind})
  }
  panel(-hw,innerL,0,H,'metal')
  panel(innerR,hw,0,H,'metal')
  panel(innerL,innerR,3.08,3.30,'metal')
  panel(innerL,innerR,3.30,H,'pane')
  panel(l,l+jamb,0,3.08,'metal')
  panel(r-jamb,r,0,3.08,'metal')
  panel(l+jamb,r-jamb,0,.115,'metal')
  panel(l+jamb,r-jamb,.115,2.36,'door')
  panel(l+jamb,r-jamb,2.36,2.44,'metal')
  panel(l+jamb,r-jamb,2.44,3.08,'pane')
  for(const [a,b] of [[innerL,l],[r,innerR]]){
    const sill=.45+.12*(style%3),m=(a+b)/2
    panel(a,b,0,sill,'metal')
    panel(a,b,sill,sill+.075,'sill')
    if(b-a>1.8&&(style===2||style===4)){
      panel(a,m-.038,sill+.075,3.08,'pane')
      panel(m-.038,m+.038,sill+.075,3.08,'metal')
      panel(m+.038,b,sill+.075,3.08,'pane')
    }else panel(a,b,sill+.075,3.08,'pane')
  }
  return {pieces,hw,handle:r-jamb-.073,opening}
}
// Cut the display glass and its corner infills from a single plane.
// On divided windows the two panes share one arch across the mullion.
function marketGlass({face},x,y,z,w,h,style,side,pane,mat,metal){
  const l=x-w/2,r=x+w/2,t=y+h/2,b=y-h/2
  const cut=[.54,.32,.44,.68,.27][style],rise=[.57,.75,.48,.33,.69][style]
  const points=[[l,b,z],[r,b,z]]
  if(side>=0){
    const a=[r,t-rise,z],c=[r-cut,t,z]
    points.push(a,c)
    face([a,[r,t,z],c],metal)
  }else points.push([r,t,z])
  if(side<=0){
    const a=[l+cut,t,z],c=[l,t-rise,z]
    points.push(a,c)
    face([a,[l,t,z],c],metal)
  }else points.push([l,t,z])
  face(points,pane,mat)
}
// Folded brass pull. The open back meets the door, trading six hidden
// and side triangles for the cut glass and a low kick plate.
function marketPull({face},x,z,style){
  const h=style%2?.27:.17
  const row=y=>[[x-.041,y,z],[x,y,z+.067],[x+.041,y,z]]
  const a=row(1.22-h),b=row(1.22+h)
  for(let i=0;i<2;i++)face([a[i],a[i+1],b[i+1],b[i]],i?0xc6975d:0xffe3ad)
  face(a.reverse(),0x7e5939)
  face(b,0xffe3ad)
}
// Loading shutters use one front plane with non-overlapping rectangles.
export function loadingBayLayout(bay,H){
  const hw=bay*.335,rail=min(.18,hw*.13)
  return {hw,pieces:[
    [-hw,-hw+rail,0,1.08,'guard'],
    [hw-rail,hw,0,1.08,'guard'],
    [-hw,-hw+rail,1.08,H,'rail'],
    [hw-rail,hw,1.08,H,'rail'],
    [-hw+rail,hw-rail,0,.28,'kick'],
    [-hw+rail,hw-rail,.28,H-.26,'shutter'],
    [-hw+rail,hw-rail,H-.26,H,'header']
  ]}
}
// The steel envelope ends at the canopy. Above it, cut openings directly
// into the wall so the glass, reveals and cladding never compete for depth.
function shedWall({face},p,k,W,Z,n,base,c){
  const {x,z,h,kind}=p,garage=kind==='garage'
  const bay=W/n,edge=W/2,room=h-base
  const height=min(3.4,room*.53),lo=base+(room-height)*.38,hi=lo+height
  const back=Z-.24,frame=0x162635
  const tint=garage?0x88bbb7:[0xcc7843,0x769898,0xc6aa7c][(x+z+h)%3]
  const panel=(a,b,l,t,paint,m=0,depth=Z)=>{
    face([[a,l,depth],[b,l,depth],[b,t,depth],[a,t,depth]],paint,m)
  }
  panel(-edge,edge,base,lo,c,7)
  panel(-edge,edge,hi,h-.68,c,7)
  panel(-edge,edge,h-.68,h,tint)
  // Slightly graded panes suggest skylight over a darker workshop floor.
  function glass(colorCode){
    const top=color(colorCode),bottom=mul(top,.49)
    return [bottom,bottom,top,top]
  }
  const margin=bay*(garage?.105:.147)
  for(let j=0;j<n;j++){
    const L=j*bay-edge,R=L+bay
    const a=L+margin,b=R-margin,sill=lo+.18,head=hi-.18
    panel(j?L-margin:L,a,lo,hi,c,7)
    if(j===n-1)panel(b,edge,lo,hi,c,7)
    // Folded metal reveals and a galvanized sill catch the directional light.
    for(const [u,v] of [[a,a+.17],[b,b-.17]]){
      face([[u,lo,Z],[v,sill,back],[v,head,back],[u,hi,Z]],frame)
    }
    face([[a,lo,Z],[b,lo,Z],[b-.17,sill,back],[a+.17,sill,back]],0x9ba8a6)
    face([[a,hi,Z],[b,hi,Z],[b-.17,head,back],[a+.17,head,back]],frame)
    const left=a+.17,right=b-.17,span=right-left
    const seed=(x+z+7*k+3*j)%11
    if(!garage && seed===5){
      // Alternating shaded blades in occasional exhaust bays.
      for(let i=0;i<5;i++)
        panel(left,right,sill+(head-sill)*i/5,sill+(head-sill)*(i+1)/5,i%2?0x62717a:frame,0,back)
      continue
    }
    const bar=head-(head-sill)*.32,lit=seed<3
    panel(left,right,bar,head,glass(lit?0xffdea3:0xb4cdd4),lit?17:0,back)
    panel(left,right,bar-.115,bar,frame,0,back)
    const colors=lit?[0xc18e57,0xefbd83,0xdc9e5e]:[0x49647a,0x7096a7,0x648997]
    for(let i=0;i<3;i++){
      const l=left+span*i/3,r=left+span*(i+1)/3
      panel(l,i===2?r:r-.14,sill,bar-.115,glass(colors[(i+seed)%3]),lit?17:0,back)
      if(i<2)panel(r-.14,r,sill,bar-.115,frame,0,back)
    }
  }
}
// Pulse District's west arcade. Local +Z faces Prism Avenue. Each display
// replaces one section of wall, so no hidden pane or flush decal competes
// with the glass. Even the outer lip stays on the original tower boundary.
function prismArcade(s,p,neon,customStreet=false){
  const {face,frame}=s
  const half=p.d/2,front=p.w/2,ceiling=2.6,door=2.24
  const steel=0x273346,bronze=0xc69c70,ink=0x111b2c
  frame(p.x,0,p.z,PI/2)
  const wall=(a,b,lo,hi,z,c,m=0)=>face([[a,lo,z],[b,lo,z],[b,hi,z],[a,hi,z]],c,m)
  const fold=(x,z,u,v,c,m=0)=>face([[x,0,z],[u,0,v],[u,ceiling,v],[x,ceiling,z]],c,m)
  // Same rear and ends as the original podium. A deep shadow line caps
  // the reveals and a single stone threshold closes the floor below.
  fold(half,-front,-half,-front,neon,24)
  for(const side of sides)fold(side*half,side*front,side*half,-side*front,neon,24)
  for(const y of [0,ceiling])s.floorRect(0,y,0,p.d,p.w,steel)
  for(const side of sides){
    // A recessed pair of bronze-framed entrance doors with lit returns.
    const back=front-1.32
    const panel=(a,b,lo,hi,z,c,m)=>wall(...(side>0?[a,b]:[-b,-a]),lo,hi,z,c,m)
    const jamb=(x,z,u,v,c,m)=>fold(...(side>0?[x,z,u,v]:[-u,v,-x,z]),c,m)
    panel(0,.062,0,ceiling,back,bronze)
    panel(.062,door,0,.15,back,steel)
    panel(.062,door,.15,2.34,back,0x75bbd4,15.1875)
    panel(.062,door,2.34,ceiling,back,ink)
    s.box(side*.24,1.21,back+.047,.058,.74,.114,bronze)
    jamb(door,back,door+.45,front-.32,bronze)
    jamb(door+.45,front-.32,door+.56,front-.15,neon,17)
    jamb(door+.56,front-.15,3,front,ink)
    const w=(half-3)/3
    for(let i=0;i<3;i++){
      const a=3+i*w,b=a+w,L=a+.34,R=b-.34,z=front-.44
      const style=(p.variant+i+(side>0?1:0))%3
      const tint=[0xffb86d,0xf69855,0x72dcf7][style]
      panel(a,a+.17,0,ceiling,front,steel)
      jamb(a+.17,front,L,z,bronze)
      panel(L,R,0,.36,z,ink)
      panel(L,R,.36,.43,z,bronze)
      panel(L,R,.43,ceiling,z,tint,15+style/16)
      jamb(R,z,b-.17,front,bronze)
      panel(b-.17,b,0,ceiling,front,steel)
      const mid=(L+R)/2
      if(customStreet){
        // Spend the six mullions' buried rear faces on the new marquees.
        // Front, two returns and both end caps retain the box profile.
        const l=side*mid-.053,r=side*mid+.053
        const section=h=>[[l,h,z-.01],[l,h,z+.15],[r,h,z+.15],[r,h,z-.01]]
        const a=section(.43),b=section(2.59)
        for(let j=0;j<3;j++)face([a[j],a[j+1],b[j+1],b[j]],steel)
        face(b,steel)
        face(a.reverse(),steel)
      }else s.box(side*mid,1.51,z+.07,.106,2.16,.16,steel)
      // Paired, hand-cut diagonal blades mark the entry. Separate bands
      // share edges so the light reads cleanly at grazing angles.
      if(!i){
        const blade=(l,r,c,m)=>{
          const [x,y]=side>0?[l,r]:[-r,-l]
          face([[x,0,front],[y,0,front],[y+.95*side,ceiling,front],[x+.95*side,ceiling,front]],c,m)
        }
        blade(L,L+.21,ink,0)
        blade(L+.21,L+.35,neon,17)
        blade(L+.35,L+.73,steel,0)
        blade(L+.73,L+.82,bronze,0)
      }
    }
  }
  frame(p.x,0,p.z)
}
// Prism Avenue. Dimensioned, cut channel letters for the west arcade.
// Each pair traces the two edges of a stroke. Joints share exact edges,
// including the diagonal strokes. The facade faces +X, with +Z to the right.
const prismLetters={
  P:[[[0,0,1,0],[0,8,1,7],[5,8,4.5,7],[6,7,5,6.5],[6,4.5,5,5],[5,3.5,4.5,4.5],[1,3.5,1,4.5]]],
  U:[[[0,8,1,8],[0,1,1,1.5],[1,0,1.5,1],[5,0,4.5,1],[6,1,5,1.5],[6,8,5,8]]],
  L:[[[0,8,1,8],[0,0,1,1],[6,0,6,1]]],
  S:[[[6,8,6,7],[1,8,1.5,7],[0,7,1,6.5],[0,4.5,1,5],[1,3.5,1.5,4.5],
      [4.5,3.5,5,4.5],[5,3,6,3.5],[5,1.5,6,1],[4.5,1,5,0],[0,1,0,0]]],
  E:[[[6,8,6,7],[0,8,1,7],[0,0,1,1],[6,0,6,1]],[[1,4.5,1,3.5],[5,4.5,5,3.5]]],
  V:[[[0,8,1.1,8],[2.4,0,2.94,1.88],[3.6,0,3.06,1.88],[6,8,4.9,8]]],
  O:[[[1,8,1.5,7],[0,7,1,6.5],[0,1,1,1.5],[1,0,1.5,1],[5,0,4.5,1],
      [6,1,5,1.5],[6,7,5,6.5],[5,8,4.5,7],[1,8,1.5,7]]],
  T:[[[0,8,0,7],[6,8,6,7]],[[2.5,7,3.5,7],[2.5,0,3.5,0]]],
  N:[[[0,0,1,0],[0,8,1,8]],[[1,8,1,6],[5,2,5,0]],[[5,0,6,0],[5,8,6,8]]],
  A:[[[0,0,1,0],[0,6,1,5.5],[2,8,2.5,7],[4,8,3.5,7],[6,6,5,5.5],[6,0,5,0]],
     [[1,4,1,3],[5,4,5,3]]],
  R:[[[0,0,1,0],[0,8,1,7],[5,8,4.5,7],[6,7,5,6.5],[6,4.5,5,5],[5,3.5,4.5,4.5],[1,3.5,1,4.5]],
     [[2.4,3.5,3.7,3.5],[4.7,0,6,0]]],
  C:[[[6,8,6,7],[1,8,1.5,7],[0,7,1,6.5],[0,1,1,1.5],[1,0,1.5,1],[6,0,6,1]]]
}
function prismMarquee(s,p,label,neon){
  const {frame,face}=s,wall=p.w*.455,front=wall+.87
  const half=(label.length*8-2)*.116,edge=half+1.27
  frame(p.x,0,p.z,PI/2)
  const pt=(x,y,z=front)=>[-x,y,z]
  const outline=z=>[[-edge,4.04],[-edge,5.74],[.87-edge,6.5],[edge-.87,6.5],
    [edge,5.74],[edge,4.04],[edge-.87,3.28],[.87-edge,3.28]].map(([x,y])=>pt(x,y,z))
  const a=outline(wall),b=outline(front),rim=color(neon),tip=color(0xffe6c8)
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    face([a[i],a[j],b[j],b[i]],i%2?neon:0x273346,i%2?17:0)
  }
  face(b,0x111b2c)
  // Two light guides and swept, three-step wings. Recess the wings behind
  // the chamfer so the body occludes their roots in a grazing view.
  for(const side of sides){
    facadePanel(s,0,4.89+side*1.39,front+.08,2*half+.53,.085,neon,17)
    for(let i=0;i<3;i++){
      const y=5.52-i*.73,L=edge-.42,R=9.28-i*.78
      const corner=(u,h)=>pt(side*u,y+h,wall+.23)
      const wing=[corner(L,.17),corner(R,.17),corner(R-.34,-.17),corner(L,-.17)]
      face(side>0?wing:wing.reverse(),[rim,tip,tip,rim],17)
    }
  }
  for(let i=0;i<label.length;i++){
    const point=(u,v)=>pt(-half+(i*8+u)*.232+(v-4)*.034,4.89+(v-4)*.256,front+.14)
    for(const path of prismLetters[label[i]]){
      let left,right
      for(const [x,y,u,v] of path){
        const l=point(x,y),r=point(u,v)
        if(left){
          const q=[left,l,r,right]
          if(cross(sub(q[1],q[0]),sub(q[2],q[0]))[2]<0)q.reverse()
          face(q,neon,17)
        }
        left=l;right=r
      }
    }
  }
  frame(p.x,0,p.z)
}
// Meridian skyline. Each level is a continuous octagonal shell. Cut the
// light channels into the glass so they stay stable at long range. The
// dark returns on the projecting belts do double duty as terrace floors.
function meridianSkyline({face},p,c,neon){
  const {w,d,h,variant:v}=p
  const lengths=[.21,.13,.08,.18],trim=[0xc6e1e1,0xf2c8ba,0x94aec8,0xe7bd87][v]
  const dark=0x202f42,glazing=5+[1,3,1,2][v]/16
  const levels=h<26?2:h<54?3:v===2?3:4
  const pitch=(h-2.94)/levels
  const ring=(y,scale,lip=0,shift=0,rake=0)=>{
    const a=w*.455*scale+lip,b=d*.455*scale+lip,k=lengths[v]*min(a,b)*1.8
    return [[-a,k-b],[-a,b-k],[k-a,b],[a-k,b],[a,b-k],[a,k-b],[a-k,-b],[k-a,-b]]
      .map(([x,z])=>[x+shift,y+rake*x/a,z])
  }
  const bridge=(a,b,tint,m=0)=>{
    for(let i=0;i<8;i++){
      const j=(i+1)%8
      // Split raked parapets so each triangle has its true normal.
      if(b[i][1]!==b[j][1]&&a[i][1]===a[j][1]){
        face([a[i],a[j],b[j]],tint,m)
        face([a[i],b[j],b[i]],tint,m)
      }else face([a[i],a[j],b[j],b[i]],tint,m)
    }
  }
  const blend=(a,b,t)=>a.map((x,j)=>x+(b[j]-x)*t)
  let last
  for(let level=0;level<levels;level++){
    const y=2.94+pitch*level,top=y+pitch-.52
    const scale=1-level*[.105,.085,.055,.125][v]
    const shift=v===1?level*w*.028:0
    const section=(y,lip=0)=>ring(y,scale,lip,shift)
    const bottom=section(y),end=section(top)
    if(last)bridge(last,bottom,dark,22)
    for(let i=0;i<8;i++){
      const j=(i+1)%8
      // A folded light spine at each clipped corner. Join adjacent
      // glass bays to it with a raised champagne or brushed steel reveal.
      const A=bottom[i],B=bottom[j],C=end[i],D=end[j]
      const u=unit(sub(B,A)),out=[-u[2],0,u[0]]
      const edge=(a,b,t,e)=>plus(blend(a,b,t),mul(out,e))
      let l=A,r=C
      const span=(a,b,e,tint,m=0)=>{
        const low=edge(A,B,a,e),high=edge(C,D,b,e)
        face([l,low,high],tint,m)
        face([l,high,r],tint,m)
        l=low;r=high
      }
      if(i%2){
        const lean=v===1?(level%2?.19:-.19):0
        span(.41+lean,.41-lean,.24,trim,22)
        span(.59+lean,.59-lean,.24,neon,17)
        span(1,1,0,dark,22)
      }else if(v===0||v===1){
        // Zigzag trusses and a paired chevron. Keep the bottom
        // ends of the braces clear of the shop signs.
        const flip=(level+i/2)%2,lo=level?(flip?.2:v===0?.456:.8):.061,hi=level?(v===0?(flip?.456:.2):1-lo):.078
        span(lo-.025,hi-.025,0,c,glazing)
        span(lo,hi,.15,trim)
        span(lo+.016,hi+.016,.15,neon,17)
        span(lo+.034,hi+.034,0,dark)
        if(v===0){
          span(1-lo-.034,1-hi-.034,0,c,glazing)
          span(1-lo-.016,1-hi-.016,.15,dark)
          span(1-lo,1-hi,.15,neon,17)
          span(1-lo+.025,1-hi+.025,0,trim)
        }
        span(1,1,0,c,glazing)
      }else{
        const at=v===2?.16:.085
        span(at,at,0,c,glazing)
        span(at+.026,at+.026,.29,trim)
        span(at+.046,at+.046,0,dark)
        span(.954-at,.954-at,0,c,glazing)
        span(.974-at,.974-at,.29,dark)
        span(1-at,1-at,0,trim)
        span(1,1,0,c,glazing)
      }
    }
    const lip=v===3?.48:.29,band=section(top+.14,lip)
    last=section(y+pitch,lip)
    bridge(end,band,dark)
    bridge(band,last,v===2?trim:neon,v===2?22:17)
  }
  // Sloping lantern, asymmetric blade, needle and low copper penthouse.
  // Each crown remains below the previous antenna for its site.
  const high=[6.1,4.5,10,3.1][v],rake=[1.9,-2.1,0,.65][v]
  const crown=ring(h+high,[.39,.42,.06,.53][v],0,v===1?w*.11:0,rake)
  const shoulder=ring(h+.6,.57)
  bridge(last,shoulder,dark,22)
  bridge(shoulder,crown,v===2?neon:trim,v===2?17:22)
  const lid=crown.map(q=>plus(q,[0,.39,0]))
  bridge(crown,lid,neon,17)
  face(lid,dark,22)
}
// Stepped photovoltaic glass towers, luminous fins, sky-level trim and
// distinct rooftop profiles. All ground-level geometry fits the collision base.
function futureTower(s,p,c,cinema=false,customStreet=false){
  const {box,beam}=s,{w,d,h,variant:v}=p
  const neon=[0x41eafa,0xf44bc5,0x8b96ff,0xffab62][v%4], dark=0x202f42
  const arcade=cinema&&p.x===-42
  if(arcade)prismArcade(s,p,neon,customStreet)
  else box(0,1.3,0,w,2.6,d,cinema?neon:dark,cinema?24:22)
  box(0,2.8,0,w,.28,d,neon,17)
  if(cinema&&customStreet&&!arcade)meridianSkyline(s,p,c,neon)
  else{
    const levels=v===1?3:v===2?2:4
    for(let i=0;i<levels;i++){
      const height=(h-3)/levels, y=3+height*i, scale=1-i*(v===0?.105:v===1?.14:.085)
      const W=w*scale*.91,D=d*scale*.91
      box(0,y+height/2,0,W,height,D,c,5)
      box(0,y+height-.17,0,W+.38,.34,D+.38,neon,17)
      for(const side of sides){
        for(const j of [-1,1]){
          box(side*(W/2+.04),y+height/2,j*D*.31,.15,height-.5,.29,neon,17)
          box(j*W*.31,y+height/2,side*(D/2+.04),.29,height-.5,.15,neon,17)
        }
        if(!arcade)for(let k=1;k<height/4;k++){
          box(0,y+k*4,side*(D/2+.03),W,.12,.12,dark,22)
          box(side*(W/2+.03),y+k*4,0,.12,.12,D,dark,22)
        }
      }
      if(arcade){
        // Spend the hidden faces of the old four box trims on street detail.
        // One mitred rim per floor retains the same 90 mm projection.
        for(let k=1;k<height/4;k++){
          const low=y+k*4-.06,high=low+.12
          const ring=(e,t)=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([a,b])=>[a*(W/2+e),t,b*(D/2+e)])
          const a=ring(0,low),b=ring(.09,low),c=ring(.09,high),d=ring(0,high)
          for(let j=0;j<4;j++){
            const n=(j+1)%4
            s.face([a[j],a[n],b[n],b[j]],dark,22)
            s.face([b[j],b[n],c[n],c[j]],dark,22)
            s.face([c[j],c[n],d[n],d[j]],dark,22)
          }
        }
      }
    }
    const capW=w*.53,capD=d*.53
    box(0,h+.7,0,capW,1.4,capD,dark,22)
    box(0,h+1.6,0,capW*.92,.24,capD*.92,neon,17)
    if(v===0||v===2){
      for(const i of sides){
        beam([i*capW*.38,h+1.7,0],[i*capW*.12,h+9,0],.35,.35,neon,17)
        beam([0,h+1.7,i*capD*.38],[0,h+9,i*capD*.12],.35,.35,neon,17)
      }
      box(0,h+10,0,.7,3,.7,neon,17)
    }else{
      box(0,h+4.3,0,.45,6,.45,neon,17)
      box(0,h+7.1,0,capW*.68,.3,capD*.68,neon,17)
    }
  }
  if(arcade&&customStreet){
    prismMarquee(s,p,['PULSE','VOLT','NOVA','ARC'][v%4],neon)
  }else if(cinema){
    // Original names on selected building facades, aligned towards the
    // adjacent boulevard. Inside the existing collision footprint.
    const axes=[0,132,264,394,690];
    const nearest=axes.reduce((a,b)=>abs(p.x-b)<abs(p.x-a)?b:a);
    const gap=abs(p.x-nearest);
    if(gap<46 && gap>20 && (p.x<60||floor(p.z/43)%3===0)){
      const yaw=p.x<nearest?PI/2:-PI/2;
      const faceDepth=w*.455,signWidth=min(7,d*.39)
      s.frame(p.x,0,p.z,yaw);
      shopSign(s,0,4.4,faceDepth+.08,signWidth,['PULSE','VOLT','NOVA','ARC'][v%4],neon,.25);
      facadePanel(s,0,3.47,faceDepth+.09,signWidth,.085,neon,17);
      s.frame(p.x,0,p.z);
    }
  }
}
// Bayglass intermodal yard. Set the doors toward the open apron and keep
// every casting within the existing footprint. Heights encode tier counts.
function cargoStack({frame,face,floorRect},p){
  const {x,z,w,d,h}=p,tiers=Math.round(h/2.9),H=h/tiers
  const X=w/2,Z=d/2,lip=.13,metal=0x19232d
  const enamel=[0x297079,0xb04c35,0xc58642,0x465886,0xd5cdb4,0x98513b]
  const yaw=[57,149,237,136,295,223].includes(z)?0:PI
  const seed=x+z+floor(x/4)
  const iron=color(0x44505b),zinc=color(0xb5c2c4),ivory=0xe5d6b5
  frame(x,0,z,yaw)
  for(let i=0;i<tiers;i++){
    const y=i*H,L=y+lip,T=y+H-lip
    const c=color(i?enamel[(seed+5*i)%enamel.length]:p.color)
    const edge=mul(c,.55)
    const fade=[edge,edge,c,c],seam=[color(metal),color(metal),iron,iron]
    for(const side of sides){
      // Painted diagonal band wraps the corrugations on selected carriers.
      // Cut it into the wall rather than laying a decal on top.
      const wall=(a,b,l,t,shade,m=0,slopeA=0,slopeB=0)=>face([
        [side*X,l,-side*a],[side*X,l,-side*b],
        [side*X,t,-side*(b+slopeB)],[side*X,t,-side*(a+slopeA)]],shade,m)
      wall(-Z,Z,y,L,seam)
      if((x+z+i)%3){
        const a=1.7+.4*(seed%4),b=a+.73
        wall(-Z,a,L,T,fade,7,0,.98)
        wall(a,b,L,T,ivory,7,.98,.98)
        if((seed+i)%2){
          wall(b,b+.22,L,T,fade,7,.98,.98)
          wall(b+.22,b+.47,L,T,ivory,7,.98,.98)
          wall(b+.47,Z,L,T,fade,7,.98)
        }else wall(b,Z,L,T,fade,7,.98)
      }else wall(-Z,Z,L,T,fade,7)
      wall(-Z,Z,T,y+H,iron)
    }
    face([[X,y,-Z],[-X,y,-Z],[-X,L,-Z],[X,L,-Z]],seam)
    face([[X,L,-Z],[-X,L,-Z],[-X,y+H,-Z],[X,y+H,-Z]],fade,7)
    const end=(a,b,l,t,shade,m=0,q=Z,r=q)=>face([[a,l,q],[b,l,r],[b,t,r],[a,t,q]],shade,m)
    end(-X,X,y,L,seam)
    end(-X,X,T,y+H,iron)
    // Close the recessed door's sill and head, including the grazing view.
    floorRect(0,L,Z-.105,w,.21,iron)
    floorRect(0,T,Z-.105,w,.21,metal)
    end(-.04,.04,L,T,metal)
    // The data plate follows the folded steel at a constant standoff.
    const surface=u=>Z-.21*(X-.14-u)/(X-.14-.42)
    for(const side of sides){
      const panel=(a,b,l,t,shade,m,q,r=q)=>side<0?end(-b,-a,l,t,shade,m,r,q):end(a,b,l,t,shade,m,q,r)
      panel(X-.14,X,L,y+H-.36,iron)
      panel(X-.14,X,y+H-.36,T,0xeaae42,19)
      // Fold each leaf inward to the recessed galvanized bar. The latch
      // stands proud of the panel but still behind the corner posts.
      panel(.04,.32,L,T,fade,7,Z,Z-.21)
      panel(.32,.42,L,T,[zinc,iron,iron,zinc],0,Z-.21)
      panel(.42,X-.14,L,T,fade,7,Z-.21,Z)
      panel(.31,.9,y+.89,y+.99,[iron,iron,zinc,zinc],0,Z-.145,surface(.9)+.054)
    }
    // Fleet plate and a small inspection tag beside the locking bar.
    end(.57,1.08,T-.59,T-.29,ivory,0,surface(.57)+.035,surface(1.08)+.035)
    end(.57,.91,T-.79,T-.68,0xeaae42,0,surface(.57)+.035,surface(.91)+.035)
    if(i===tiers-1)floorRect(0,h,0,w,d,c,7)
  }
}
// Downtown transfer lettering. Stroke pairs share endpoints and use the
// same eight-unit cap height as the Prism Avenue alphabet.
const marketLetters={
  ...prismLetters,
  D:[[[0,0,1,1],[0,8,1,7],[4,8,3.6,7],[6,6,5,5.6],[6,2,5,2.4],[4,0,3.6,1],[0,0,1,1]]],
  F:[[[0,0,1,0],[0,8,1,7],[6,8,6,7]],[[1,4.5,1,3.5],[5,4.5,5,3.5]]],
  I:[[[2.35,0,3.65,0],[2.35,8,3.65,8]]],
  K:[[[0,0,1,0],[0,8,1,8]],[[1,4.5,1,3.5],[2.1,4.5,2.1,3.5]],
    [[2.1,4.5,2.1,4],[4.7,8,6,8]],[[2.1,4,2.1,3.5],[6,0,4.7,0]]],
  M:[[[0,0,1,0],[0,8,1,5.8],[3,4.8,3,3],[6,8,5,5.8],[6,0,5,0]]],
  B:[[[0,0,1,1],[0,8,1,7],[5,8,4.5,7],[6,7,5,6.5],[6,5,5,5.5],
    [5.2,4.2,4.34,4.5],[5.2,3.8,4.34,3.5],[6,3,5,2.5],[6,1,5,1.5],[5,0,4.5,1],[0,0,1,1]],
    [[1,4.5,1,3.5],[4.34,4.5,4.34,3.5]]]
}
// A splayed fascia projects over the transom. The light guides wrap
// around its cheeks, and the lettering faces out in each local frame.
function marketFascia({face},u,bay,front,style,ink){
  const label=['CAFE','DELI','BOOKS','MARKET','ARCADE'][style]
  const glow=[0xffad62,0x60dbc1,0xff826c,0x93bfff,0xf5bc76][style]
  const edge=.406*bay,depth=front+.54
  const pt=(x,y,z=depth)=>[u-x,y,z]
  const rail=h=>[pt(-edge-.11,h,front),pt(-edge,h),pt(edge,h),pt(edge+.11,h,front)]
  let a=rail(3.10)
  face(a,STEEL)
  for(const [y,c,m] of [[3.18,glow,17],[4.28,0x172637,0],[4.36,glow,17]]){
    const b=rail(y)
    for(let j=0;j<3;j++)face([a[j+1],a[j],b[j],b[j+1]],c,m)
    a=b
  }
  face(a.reverse(),STEEL)
  const dx=(2*edge-.63)/(8*label.length-2)
  for(let i=0;i<label.length;i++){
    const point=(x,y)=>pt((8*i+x-4*label.length+1)*dx,3.73+(y-4)*.10,depth+.08)
    for(const path of marketLetters[label[i]]){
      let l,r
      for(const [x,y,v,w] of path){
        const p=point(x,y),q=point(v,w)
        if(l){
          const quad=[l,p,q,r]
          if(cross(sub(p,l),sub(q,l))[2]<0)quad.reverse()
          face(quad,ink,17)
        }
        l=p;r=q
      }
    }
  }
}

// Harbor workshops. Each sawtooth closes against the existing parapet deck.
// The steep glazed side is divided into lights by dark transverse rafters.
function foundryRoof({face},{w,d,h,x,z},c){
  const count=Math.round(w/15),span=w/count,Z=d/2,Y=h+.25
  const crest=Y+3.55,panes=Math.round(d/7)
  for(let i=0;i<count;i++){
    const a=i*span-w/2,b=a+span,r=a+1.85
    for(const side of sides){
      const gable=[[a,Y,side*Z],[b,Y,side*Z],[r,crest,side*Z]]
      face(side>0?gable:gable.reverse(),c,7)
    }
    face([[r,crest,-Z],[r,crest,Z],[b,Y,Z],[b,Y,-Z]],STEEL)
    const point=(t,z)=>[a+(r-a)*t,Y+(crest-Y)*t,z]
    const strip=(l,u,s,t,paint,m=0)=>face([point(s,l),point(s,u),point(t,u),point(t,l)],paint,m)
    strip(-Z,Z,0,.09,NAVY)
    strip(-Z,Z,.9,1,0xafbdbe)
    for(let j=0;j<panes;j++){
      const l=d*j/panes-Z,u=d*(j+1)/panes-Z,lit=(x+z+i+j)%4===0
      strip(l,l+.22,.09,.9,STEEL)
      strip(l+.22,u,.09,.9,lit?0xffcd8c:0x7fa1ac,lit?17:0)
    }
  }
  // Paired exhaust stacks on three workshops. Lower courses enter the
  // sloping steel roof. The flared rim and recessed centre close the top.
  if(x===44||x===163||x===63)for(const side of sides){
    const top=Y+10+side,axis=w*.32
    const courses=[[Y,1.03],[top-2.9,.85],[top-1.9,.85],[top-.9,.85],
      [top-.2,.85],[top,.98],[top,.68],[top-.48,.68]]
    const ring=courses.map(([y,r])=>Array.from({length:10},(_,i)=>
      [axis+r*sin(i*PI/5),y,side*2.2+r*cos(i*PI/5)]))
    const paint=[STEEL,0xdd5634,IVORY,0xdd5634,NAVY,STEEL,NAVY]
    for(let k=0;k<paint.length;k++)for(let i=0;i<10;i++){
      const a=ring[k],b=ring[k+1],j=(i+1)%10
      face([a[i],a[j],b[j],b[i]],paint[k])
    }
    face(ring[7],NAVY)
  }
}

// A folded steel opening with an inset rolling door and three vision panels.
// The sill stays on the collision boundary. The outer guards share the
// original shutter projection and the underside meets the existing canopy.
function freightDoor({face},u,bay,Z,H,style,accent,c){
  const half=bay/2,r=bay*.308,front=Z+.29,cap=H+.25
  const panel=(a,b,l,t,paint,m=0,q=Z,s=q)=>face([
    [u+a,l,q],[u+b,l,s],[u+b,t,s],[u+a,t,q]],paint,m)
  const frame=color(0x192735),tint=color(accent)
  for(const side of sides){
    const outer=side*half,jamb=side*(r+.45),rail=side*r
    const run=(a,b,l,t,paint,m=0,q=Z,s=q)=>side>0?
      panel(a,b,l,t,paint,m,q,s):panel(b,a,l,t,paint,m,s,q)
    run(jamb,outer,0,cap,c,7)
    run(jamb-.1*side,jamb,0,H,STEEL,0,front,Z)
    run(rail,jamb-.1*side,0,1.45,GOLD,19,front)
    run(rail,jamb-.1*side,1.45,H,[tint,tint,frame,frame],0,front)
    run(rail,rail,0,H,NAVY,0,Z,front)
  }
  panel(-r,r,0,.29,0x273641)
  const steel=color([0x89a1aa,0xb3b3a5,0x627484][style%3])
  const shade=mul(steel,.38),paint=[steel,steel,shade,shade]
  if(style===2)panel(-r,r,.29,H,paint,10)
  else{
    panel(-r,r,.29,1.78,steel,10)
    panel(-r,r,1.78,1.99,accent)
    const warm=style===0||style===3
    const light=color(warm?0xffdc98:0x7097af),low=mul(light,.48)
    for(let i=0;i<3;i++){
      const a=r*(i*2/3-1),b=a+2*r/3
      panel(a,a+.26,1.99,2.74,NAVY)
      panel(a+.26,i===2?b-.26:b,1.99,2.74,[low,low,light,light],warm?17:0)
    }
    panel(r-.26,r,1.99,2.74,NAVY)
    panel(-r,r,2.74,H,paint,10)
  }
  const lip=r+.45
  panel(-lip,lip,H,cap,accent)
  face([[u-lip,H,Z],[u+lip,H,Z],[u+lip-.1,H,front],[u-lip+.1,H,front]],NAVY)
}
// Three cut patterns for Bayglass. Every hood has 25 triangles,
// including both returns. The vertical flounce shares the last rib.
function marketHood({face},u,half,seam,hem,style,cloth){
  const cream=0xf1d8ab
  const cut=style%3
  const ribs=cut===0?[[4.36,seam],[4.07,hem-.19],[3.53,hem]]:
    cut===1?[[4.36,seam],[3.69,hem]]:
    [[4.36,seam],[4.29,hem-.29],[4.08,hem-.08],[3.78,hem]]
  const lip=ribs.at(-1)[0]
  const panels=cut===0?3:5
  const span=i=>u+half*(2*i/panels-1)
  const stripe=i=>cut===2?(i===0||i===4?cream:cloth):
    i%2&&(cut===1||style===0)?cream:cloth
  // The rounded hoods have a continuous cap and a contrasting side
  // gusset. On straight hoods the stripes wrap over the leading edge.
  for(let i=0;i<(cut===2?1:panels);i++){
    const l=span(i),r=cut===2?span(panels):span(i+1)
    for(let j=1;j<ribs.length;j++){
      const a=ribs[j-1],b=ribs[j]
      face([[l,...a],[l,...b],[r,...b],[r,...a]],cut===2?cloth:stripe(i),23)
    }
  }
  for(let i=0;i<panels;i++){
    const l=span(i),r=span(i+1)
    const drop=cut===0?3.35:cut===1?3.43:3.51
    const v=[[l,lip,hem],[l,drop,hem]]
    if(cut===0||i%2===0){
      v.push([(l+r)/2,cut===0?3.19:cut===1?3.2:3.33,hem])
    }
    v.push([r,drop,hem],[r,lip,hem])
    face(v,stripe(i),23)
  }
  for(const side of sides){
    const x=u+side*half
    const cap=[[x,lip,seam],...ribs.map(a=>[x,...a])]
    face(side>0?cap:cap.reverse(),cut===2?cream:cloth,23)
  }
}

// A shallow, wall-mounted window box. The rear is open against the glazing.
// The folded brass edge and soil meet the tapered shell along shared edges.
// Keep the full arrangement inside the 7 cm between glass and arcade piers.
function windowBox({face},center,front,span,j,warm){
  const clay=0x594135,brass=0xd6b484
  const profile=[[.48,0],[.48,.036],[.684,.061],[.732,.07],[.732,0]]
  const end=side=>profile.map(([h,d])=>[center+side*span/2,h,front+d])
  const left=end(-1),right=end(1)
  for(let i=0;i<4;i++)
    face([left[i],right[i],right[i+1],left[i+1]],i===2?brass:clay)
  face(left,clay)
  face(right.reverse(),clay)
  // Each shoot has its own strip of soil. Fold the blooms out from the
  // tips, leaving space above the shorter leaves and between neighbours.
  const step=span/15
  for(let v=0;v<15;v++){
    const x=center+step*(v-7),base=front+.025
    const X=x+.022*sin(v*3.8),Y=.945+.14*sin(v*7.73+j),Z=front+.042
    const tip=[X,Y,Z],w=.46*step
    face([[x-w,.732,base],[x+w,.732,base],tip],[0x38664a,0x689457,0x92ad58][v%3])
    if(v%3===0)face([tip,[X+.04,Y+.038,Z+.011],[X,Y+.076,Z+.022],[X-.04,Y+.038,Z+.011]],
      warm%2?0xff9854:0xffdfbd,17)
  }
}
// Harbor street walls. Spend the two former boxes on a pair of inset
// display panes with splayed jambs and a lit transom. One bay per frontage
// has a lower threshold for the entrance. All faces stay within the trim.
function harborWindow({face},u,bay,z,H,style,entry,shop){
  const half=bay*.44,edge=half-.14,split=entry?-.21*bay:0
  const tint=(shop?[0xffbc72,0xff9956,0x82cddd,0xeaa575,0xffcf88]:
    [0x69a2be,0x9ac9ca,0xffca89,0x70aec8,0x91bec9])[style]
  const metal=shop?0x264444:0x304257,stone=shop?0xe3b67a:0xadbec8
  const panel=(a,b,l,h,c,m=0,d=.24,e=d)=>face([
    [u+a,l,z+d],[u+b,l,z+e],[u+b,h,z+e],[u+a,h,z+d]],c,m)
  for(const i of sides){
    const x=i*half,y=i*edge
    panel(i<0?x:y,i<0?y:x,0,H,stone,22,i<0?.375:.24,i<0?.24:.375)
    panel(x,x,0,H,metal,0,i<0?0:.375,i<0?.375:0)
    const a=i<0?-edge:split+.06,b=i<0?split-.06:edge
    const sill=entry&&i<0?.16:shop?.64:.91
    panel(a,b,0,sill,metal,22)
    panel(a,b,sill,3.26,tint,15+.0625*style)
  }
  panel(split-.06,split+.06,0,3.26,stone,22)
  panel(-edge,edge,3.26,3.43,metal)
  panel(-edge,edge,3.43,3.55,entry?IVORY:shop?GOLD:0x70c6d2,17)
  panel(-edge,edge,3.55,H,metal,22)
}

function building(s,p,r,cinema=false,customStreet=false) {
  const {x,z,w,d,h,kind}=p,c=color(p.color)
  const {box,frame,face}=s
  frame(x,0,z)
  if(kind==='future'){futureTower(s,p,c,cinema,customStreet);return}
  if(kind==='container') {
    if(customStreet&&w===3.2&&d===12&&h>=2.9)return cargoStack(s,p)
    box(0,h/2,0,w,h,d,c,7)
    for(const j of sides) for(const i of sides) {
      box(i*w/2,h/2,j*d/2,.16,h,.16,mul(c,.6))
      box(0,(.5+i*.48)*h,j*d/2,w,.16,.12,mul(c,.6))
    }
    return
  }
  const quay=cinema&&customStreet&&x<335&&(kind==='shop'||kind==='office')
  const foundry=cinema&&customStreet&&kind==='warehouse'
  const accent=[0xeb6a37,0x4fb8b4,0xe5ad53][(x+z+h)%3]
  const shed=kind==='warehouse'||kind==='garage',canopy=4.9
  const light=kind==='garage'?AQUA:shed?GOLD:[AQUA,0xff736b,0xffbe65,0xb19cff][floor(r()*4)]
  const highrise=kind==='tower',style=Math.round(h/3.35)%3
  const market=kind==='shop'&&x>335,arcade=cinema&&customStreet&&x>335&&!shed
  if(highrise)tower(s,p,c,light,style)
  else if(shed&&!foundry)box(0,canopy/2,0,w,canopy,d,c,7)
  else if(!foundry)box(0,h/2,0,w,h,d,c,5)
  if(!foundry)box(0,.45,0,w+.3,.9,d+.3,STEEL,22)
  if(!highrise)box(0,h,0,w+.6,.5,d+.6,STEEL,22)
  if(foundry)foundryRoof(s,p,c)
  else if(shed){
    for(const i of sides) {
      face([[-w/2,h,i*d/2],[w/2,h,i*d/2],[0,h+2,i*d/2]],c,7)
      face([[i*w/2,h,-d/2],[i*w/2,h,d/2],[0,h+2,d/2],[0,h+2,-d/2]],STEEL)
    }
  }else if(!highrise){
    box(w*.1,h+1,0,w*.52,2.6,d*.67,mul(c,.65),22)
    // Recessed rooftop plant and galvanized cooling fins on low-rise roofs.
    if(h<25&&x>335){
      box(-w*.23,h+.56,d*.18,w*.23,1.12,d*.25,0x78838a,10)
      box(-w*.23,h+1.16,d*.18,w*.25,.16,d*.28,0x9ba6ab,22)
    }
    box(0,h-.65,0,w+.24,.19,d+.24,light,17)
    if(h>30){
      box(w*.18,h+6,d*.12,.19,9,.19,STEEL)
      box(w*.18,h+10.5,d*.12,.34,.46,.34,0xff4444,1)
      for(const i of sides)box(i*w*.48,h/2,0,.28,h,d+.4,STEEL)
    }
  }
  for(let k=0;k<4;k++) {
    const W=k%2?d:w,D=k%2?w:d, H=min(h-.6,4.4)
    frame(x,0,z,k*PI/2)
    if(!shed && !highrise && h>16){
      // Projecting floor ledges and vertical piers in the local facade frame.
      for(let level=6.7;level<h-.5;level+=3.35)
        box(0,level,D/2+.14,W+.3,.19,.42,STEEL,22)
      const bays=ceil(W/5)
      for(let j=0;j<=bays;j++){
        box(W*(j/bays-.5),(h+5)/2,D/2+.12,.32,h-5,.42,mul(c,1.17),22)
      }
    }
    const n=max(1,floor(W/(shed?9:5)))
    const y=D/2+.15
    if(shed)shedWall(s,p,k,W,D/2,n,canopy,c)
    for(let j=0;j<n;j++) {
      const u=(j+.5)*W/n-W/2
      const store=!shed && x>335
      const warm=(j+floor(x+z)+k)%5
      const pane=store?(warm<2?0xffb569:warm===2?0x66d8da:0x88adcb):NAVY
      const bay=W/n, storefront=(j+floor((x+z)/7)+k*3)%5
      const signed=j===min(n-1,1+3*floor(n/6))
      // A masonry base and framed door/display set back from the projecting lintel.
      // Thin cladding planes keep geometry cost bounded, without new collision props.
      if(foundry)freightDoor(s,u,bay,D/2,H,warm,accent,c)
      else if(shed){
        // Galvanized loading shutters with separated rails, bottom kick
        // plate and painted protective stripes. Original footprint retained.
        const {hw,pieces}=loadingBayLayout(bay,H),front=y+.14
        const steel=[0x6b7881,0x79888b,0x52616a,0x8b8178,0x62727f][warm]
        const colors={guard:0xdaa44d,rail:0x344450,kick:0x303c46,shutter:steel,header:0x3f4a52}
        for(const [a,b,lo,hi,kind] of pieces){
          facadePanel(s,u+(a+b)/2,(lo+hi)/2,front,b-a,hi-lo,colors[kind],kind==='shutter'?10:kind==='guard'?19:0)
        }
        for(const side of sides)face([[u+side*hw,0,y-.14],[u+side*hw,0,front],[u+side*hw,H,front],[u+side*hw,H,y-.14]],0x344450)
        face([[u-hw,H,y-.14],[u+hw,H,y-.14],[u+hw,H,front],[u-hw,H,front]],0x344450)
      }else if(quay)harborWindow(s,u,bay,D/2,H,warm,signed,kind==='shop')
      else if(!store)box(u,H/2,y,bay*.88,H,.28,pane,6)
      if(store){
        const metal=[0x443c38,0x304b4b,0x5c483e,0x152c36,0x4f5961][storefront]
        const {pieces,hw,handle,opening}=storefrontLayout(bay,storefront,H)
        const front=y+.14,mat=15+.0625*warm
        // Adjacent glazing, masonry and mullions share exact edges, rather
        // than intersecting front planes that compete in a 16-bit buffer.
        for(const {a,b,lo,hi,kind} of pieces){
          const tint=kind==='metal'?metal:kind==='sill'?0x877b69:kind==='door'?mul(color(pane),.82):pane
          if(arcade&&market&&kind==='pane'&&hi===3.08&&lo<1&&b-a>1){
            const side=storefront===2||storefront===4?Math.sign(a+b+opening):0
            marketGlass(s,u+(a+b)/2,(lo+hi)/2,front,b-a,hi-lo,storefront,side,tint,mat,metal)
          }else if(arcade&&market&&kind==='door'){
            const kick=[.43,.28,.57,.35,.5][storefront]
            facadePanel(s,u+(a+b)/2,(lo+kick)/2,front,b-a,kick-lo,0xad814f)
            facadePanel(s,u+(a+b)/2,(kick+hi)/2,front,b-a,hi-kick,tint,mat)
          }else facadePanel(s,u+(a+b)/2,(lo+hi)/2,front,b-a,hi-lo,tint,(kind==='door'||kind==='pane')?mat:0)
        }
        if(arcade&&!(highrise&&style===1)){
          // Faceted stone piers share the shop jambs. A narrow chamfer
          // catches daylight and returns into the shadow of the lintel.
          const stone=market?0xe6c692:0xbacdd1,tone=color(stone),shade=color(STEEL)
          for(const side of sides){
            const corner=side===-1?j===0:j===n-1
            const p=u+side*hw,q=u+side*bay*.465,r=u+side*(bay*.5+(corner?.36:0))
            const edge=front+.07
            const panel=(a,b,z,t,c)=>{
              const v=[[a,0,z],[b,0,t],[b,H,t],[a,H,z]]
              face(side>0?v:v.reverse(),c,22)
            }
            panel(p,q,front,edge,[shade,tone,tone,shade])
            panel(q,r,edge,edge,stone)
          }
        }else for(const side of sides)face([[u+side*hw,0,y-.14],[u+side*hw,0,front],[u+side*hw,H,front],[u+side*hw,H,y-.14]],metal)
        face([[u-hw,H,y-.14],[u+hw,H,y-.14],[u+hw,H,front],[u-hw,H,front]],metal)
        // Handle projects from the door, and stays well above the old
        // sidewalk footprint. It is no longer a 12 mm overlay.
        if(arcade&&market)marketPull(s,u+handle,front,storefront)
        else box(u+handle,1.22,front+.047,.045,.31,.075,IVORY)
        // Recessed shop-window planter with a metal lip and folded leaves.
        if(market && j%3!==1)windowBox(s,u-opening*.44,front,bay*.39,j,warm)
        if(signed&&arcade){
          marketFascia(s,u,bay,front,storefront,warm<2?0xffd8a5:0xd0ecea)
        }else if(signed){
          // Projecting enamel shop markers above foot traffic.
          const pole=u+.4*bay, dz=y+.57, hue=[0xffad62,0x60dbc1,0xff826c,0x93bfff,0xf5bc76][storefront]
          box(pole,4.22,dz,.064,.09,.91,STEEL)
          box(pole,3.53,dz+.08,.15,1.28,.68,0x172637)
          for(const dir of sides){
            const panel=(h,w,hh,c,m)=>face([[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[pole+dir*.083,h+b*hh,dz+.08+a*w]),c,m)
            panel(3.97,.29,.046,hue,17)
            panel(3.09,.29,.046,hue,17)
            for(let j=0;j<3;j++)panel(3.34+j*.18,.085+.042*((j+storefront)%3),.037,hue,17)
          }
          const words=['CAFE','DELI','BOOKS','MARKET','ARCADE']
          shopSign(s,u,3.72,y+.21,bay*.76,words[storefront],warm<2?0xffd8a5:0xd0ecea)
        }
      }
      if(market && j%3!==1&&!(signed&&arcade)){
        // Canvas hoods tuck beneath the fascia. The valance clears the walk.
        const cloth=[0x993827,0x105854,0x1c385a,0x794239,0x345445][storefront]
        const half=W/n*.47
        const hem=D/2+.92, seam=D/2+.31
        if(arcade)marketHood(s,u,half,seam,hem,storefront,cloth)
        else {
          const panels=5,step=2/panels
          for(let a=0;a<panels;a++){
            const l=u+half*(a*step-1),q=l+half*step
            const fabric=a%2 && storefront%2===0?0xf1d8ab:cloth
            face([[l,4.36,seam],[q,4.36,seam],[q,3.53,hem],[l,3.53,hem]],fabric,23)
            face([[l,3.53,hem],[q,3.53,hem],[q,3.25,hem],[l,3.25,hem]],((fabric & 0xfefefe) >>> 1) + ((fabric & 0xf8f8f8) >>> 3),23)
          }
          for(const edge of [u-half,u+half]){
            const cap=[[edge,4.36,seam],[edge,3.53,seam],[edge,3.53,hem]]
            face(cap,cloth,23)
          }
        }
      }else if(store && signed&&!arcade){
        box(u,4.14,y+.21,.42,.10,.22,STEEL)
        box(u,4.065,y+.23,.29,.05,.15,warm<2?GOLD:light,17)
      }
      if(shed&&customStreet){
        // Downward-facing task lights fit the underside of the existing
        // canopy. A triangular housing replaces each six-sided light box.
        const cap=H+.25,lip=H+.065,z0=y+.04,z1=y+.4
        const section=x=>[[x,cap,z0],[x,lip,z0],[x,cap,z1]]
        const a=section(u-1),b=section(u+1)
        face(a,STEEL)
        face([b[2],b[1],b[0]],STEEL)
        face([a[0],b[0],b[1],a[1]],STEEL)
        face([a[1],b[1],b[2],a[2]],light,1)
      }else if(shed)box(u,H+.14,y+.2,2,.16,.36,light,1)
      else if(!store&&!quay)box(u,H/2,y+.18,.12,H,.09,STEEL)
    }
    box(0,H+.44,y,W+.16,.38,1.44,shed?mul(c,.6):STEEL,22)
    if(highrise&&style===1){
      // A limestone arcade with individual pools of light over the doors.
      for(let j=0;j<=n;j++){
        const u=(W-.6)*(j/n-.5)
        box(u,2.39,D/2+.15,.72,4.78,.44,0xe6c692,22)
        if(j%3===1&&j<n)box(u+W/n*.5,H+.4,y+.74,W/n*.88,.23,.1,light,1)
      }
    }else if(!shed||kind==='garage'){
      if(x>335&&!shed){
        for(let j=1;j<n;j+=3)box((j+.5)*W/n-W/2,H+.4,y+.74,W/n*.82,.16,.1,light,17)
      }else box(0,H+.4,y+.74,W,.18,.1,light,1)
    }
  }
}
// Bayline Scout. Tapered deck, contrasting floating roof, split tail signature.
// Interior is part of the same rigid body. The dark sill closes the hollow
// shell below the window line, so the road cannot show through the seats.
function cabin({box,beam,face},distant,cinema) {
  const liner=0x141b25, cushion=0x313743, saddle=0xb96539, welt=0xefab69, hide=0x71371f
  // The cabin floor is below the window line. Keep its upper surface.
  if(distant&&cinema)face([[-.75,.95,1.07],[.75,.95,1.07],[.75,.95,-1.77],[-.75,.95,-1.77]],liner)
  else box(0,.91,-.35,1.5,.08,2.84,liner)
  box(0,.99,.605,1.36,.12,.41,liner)
  if(distant){
    // Keep headrests and seat backs visible through the original glass.
    for(const i of sides)for(const [z,h] of [[-1.277,1.145],[-.274,1.195]]){
      beam([i*.36,.89,z+.06],[i*.36,h,z-.033],.407,.138,cushion)
      if(cinema){
        // Match the near headrest's open lower edge and dark leather face.
        const p=(u,y,d)=>[i*.36+u,h+y,z+d]
        const lo=[p(-.121,.035,-.119),p(.121,.035,-.119),p(.121,.035,.011),p(-.121,.035,.011)]
        const hi=[p(-.11,.175,-.108),p(.11,.175,-.108),p(.11,.175,.003),p(-.11,.175,.003)]
        for(let j=0;j<4;j++){
          const k=(j+1)%4
          face([lo[j],hi[j],hi[k],lo[k]],j===2?hide:liner)
        }
        face(hi,cushion)
        // Follow the rake of the back so its face cannot hide the leather.
        const pad=(u,y)=>[i*.36+u,y,z+.048+.093*(h-y)/(h-.89)]
        face([pad(-.144,.955),pad(.144,.955),pad(.123,h-.008),pad(-.123,h-.008)],saddle)
        const insert=(u,y)=>[i*.36+u,h+y,z+.014+.03*y]
        face([insert(-.09,.042),insert(.09,.042),insert(.093,.133),insert(-.093,.133)],saddle)
      }else{
        box(i*.36,h+.105,z-.054,.244,.14,.13,liner)
        box(i*.36,h-.106,z+.059,.275,.2,.032,saddle)
      }
    }
    if(cinema){
      // The rear-view mirror, instrument hood and exposed top of the wheel.
      face([[-.108,1.289,.17],[.108,1.289,.17],[.108,1.349,.17],[-.108,1.349,.17]],liner)
      face([[-.012,1.349,.17],[.012,1.349,.17],[.012,1.417,.209],[-.012,1.417,.209]],liner)
      face([[.167,1.048,.39],[.238,1.129,.39],[.482,1.129,.39],[.553,1.048,.39]],cushion)
      const rim=(a,r)=>[.36+r*cos(a),1.052+.955*r*sin(a),.214+.296*r*sin(a)]
      const arc=[0,4,8,11,13,16,20,24].map(k=>k*PI/24)
      for(let k=1;k<arc.length;k++){
        const a=arc[k-1],b=arc[k]
        face([rim(a,.141),rim(a,.177),rim(b,.177),rim(b,.141)],k===4?welt:liner)
      }
    }
    return
  }
  box(0,1.041,.404,1.26,.022,.031,STEEL)
  box(0,1.063,.408,.246,.119,.03,0x070f17)
  box(0,1.063,.39,.213,.092,.009,0x305267)
  // A stitched brow and two recessed demister vents on the dash top.
  for(const i of sides){
    const deck=(x,z)=>[i*x,1.052,z]
    face([deck(.14,.422),deck(.63,.422),deck(.63,.443),deck(.14,.443)],saddle)
    for(const z of [.652,.682,.712])
      face([deck(.12,z),deck(.55,z),deck(.52,z+.015),deck(.12,z+.015)],0x080f18)
  }
  // The instrument hood slopes back to the dash at the base of the glass.
  const hood=(z,w,rise)=>[[-1,0],[-.89,.72],[-.63,1],[.63,1],[.89,.72],[1,0]]
    .map(([u,v])=>[.36+w*u,1.048+rise*v,z])
  const cowl=[hood(.374,.193,.081),hood(.393,.193,.081),hood(.56,.17,.052),hood(.633,.152,.003)]
  for(let k=1;k<cowl.length;k++)for(let j=0;j<5;j++){
    const a=cowl[k-1],b=cowl[k]
    face([a[j],a[j+1],b[j+1],b[j]],k===1?hide:cushion)
  }
  face(cowl[0],0x060c14)
  for(const i of sides){
    const dial=(a,r,z=.37)=>[.36+i*.072+r*cos(a),1.087+r*sin(a),z]
    face(Array.from({length:14},(_,k)=>dial(k*PI/7,.035)),0x1a2939)
    for(let j=0;j<=8;j++){
      const a=(j-1)*PI/6
      face([dial(a,.027,.368),dial(a,.033,.368),dial(a+.13,.033,.368),dial(a+.13,.027,.368)],
        j<2?0xff6731:0xb9e4f5,17)
    }
    face([dial(0,.004,.366),dial(PI,.004,.366),dial(1.7+i*.74,.028,.366)],0xff8b40,17)
  }
  for(const i of sides){
    for(const rear of [false,true]){
      const x=i*.36,z=rear?-1.277:-.274,h=rear?1.145:1.195
      beam([x,.89,z+.06],[x,h,z-.033],.407,.138,cushion)
      // Pleats follow each seat's rake, between dark projecting bolsters.
      const pad=(u,t,d)=>{
        const y=.955+(h-.963)*t
        return [x+u*(.144-.021*t),y,z+.044+.093*(h-y)/(h-.89)+d]
      }
      for(let k=0;k<5;k++){
        const lo=k/5,hi=lo+.2,mid=lo+.145
        for(const [a,b,p,q,c] of [[lo,mid,0,.009,saddle],[mid,hi,.009,0,0x934720]])
          face([pad(-1,a,p),pad(1,a,p),pad(1,b,q),pad(-1,b,q)],c)
      }
      for(const j of sides) {
        beam([x+j*.182,.932,z+.087],[x+j*.16,h-.011,z+.021],.058,.11,liner)
        beam([x+j*.119,h-.012,z-.033],[x+j*.119,h+.084,z-.046],.014,.014,STEEL)
        const edge=(a,b,t)=>[x+j*a,.954+(h-.956)*t,z+b+.066*(1-t)]
        for(const [a,b,c,d,tint] of [[.115,.043,.14,.08,hide],[.14,.08,.15,.083,welt],[.15,.083,.175,.08,saddle]])
          face([edge(a,b,0),edge(c,d,0),edge(c,d,1),edge(a,b,1)],tint)
      }
      // Bevel the headrests and recess a contrasting front insert.
      const ring=(w,d,y)=>[[-w,y,-d],[w,y,-d],[w,y,d],[-w,y,d]].map(([a,b,c])=>[x+a,h+b,z-.054+c])
      const profiles=[ring(.121,.065,.035),ring(.126,.068,.14),ring(.098,.043,.175)]
      for(let k=1;k<profiles.length;k++){
        const a=profiles[k-1],b=profiles[k]
        for(let m=0;m<4;m++){const n=(m+1)%4;face([a[m],b[m],b[n],a[n]],m===2?hide:liner)}
      }
      face(profiles[2],cushion)
      const insert=(a,b)=>[x+a,h+b,z+.014+.03*b]
      face([insert(-.088,.042),insert(.088,.042),insert(.103,.111),insert(.082,.129),
        insert(-.082,.129),insert(-.103,.111)],saddle)
      face([insert(-.082,.129),insert(.082,.129),insert(.082,.137),insert(-.082,.137)],welt)
    }
  }
  // A wrapped rim tilted on the steering column, with a top centre stripe.
  const wheel=(t,r,d=0)=>[.36+r*cos(t),1.052+.955*r*sin(t)-.296*d,.214+.296*r*sin(t)+.955*d]
  const rim=t=>[[.141,0],[.159,-.018],[.177,0],[.159,.018]].map(([r,d])=>wheel(t,r,d))
  for(let j=0;j<24;j++){
    const a=rim((j-.5)*PI/12),b=rim((j+.5)*PI/12)
    for(let k=0;k<4;k++){
      const n=(k+1)%4
      face([a[k],a[n],b[n],b[k]],j===6?welt:k===2?cushion:liner)
    }
  }
  for(const t of [0,PI,1.5*PI])beam([.36,1.052,.214],wheel(t,.159),.026,.03,0x8998a4)
  beam([.36,1.052,.214],[.36,.954,.46],.083,.08,liner)
  const cap=(r,d)=>Array.from({length:10},(_,k)=>wheel(k*PI/5,r,d))
  const hub=[cap(.054,-.032),cap(.061,-.019),cap(.056,.024)]
  for(let j=1;j<hub.length;j++)for(let k=0;k<10;k++){
    const n=(k+1)%10,a=hub[j-1],b=hub[j]
    face([a[k],a[n],b[n],b[k]],j===1?STEEL:liner)
  }
  face(hub[0],liner)
  face(hub[2],liner)
  beam([0,1.417,.209],[0,1.324,.154],.024,.021,liner)
  box(0,1.319,.154,.217,.06,.031,liner)
}

function wingMirror({beam,face},i,paint,trim,distant=false) {
  beam([i*.775,.975,.507],[i*.935,1.047,.489],.051,.052,trim)
  // Convex swept shell with a recessed silver lens facing the driver.
  const facets=distant?6:12
  const loop=(scale,z)=>Array.from({length:facets},(_,k)=>{
    const a=k*PI/(facets/2),u=cos(a)*scale
    return [i*(.965+.114*u),1.074+.065*sin(a)*scale+.014*u,z-.035*u]
  })
  const layers=distant?[loop(.83,.419),loop(.96,.50),loop(.42,.57)]:
    [loop(.83,.419),loop(1,.435),loop(.96,.50),loop(.59,.558),loop(.21,.575)]
  for(let j=1;j<layers.length;j++)for(let k=0;k<facets;k++){
    const n=(k+1)%facets,a=layers[j-1],b=layers[j]
    const cap=(j>1||distant)&&k<facets/2
    face([a[k],a[n],b[n],b[k]],cap?paint:trim,cap?2:0)
  }
  face(layers[0],0x7691a5,6)
  face(layers.at(-1),paint,2)
  if(!distant)beam([i*1.055,1.081,.513],[i*1.079,1.086,.432],.012,.01,0xefe0c8)
}
// The workshop bodywork stays in the existing opaque mesh. Sweep closed
// profiles along authored stations so the aero surfaces have real returns
// when seen from below in the wet mirror. Each band keeps its own finish.
function bodySweep({face},rows,finishes){
  for(let j=1;j<rows.length;j++){
    const a=rows[j-1],b=rows[j]
    for(let k=0;k<a.length;k++){
      const n=(k+1)%a.length
      face([a[k],b[k],b[n],a[n]],...finishes[k])
    }
  }
}

// A distant Scout keeps selected sections and bends of the original
// profile. Close the simplified ends as well, including in the road mirror.
function kitSweep(s,rows,finishes,distant,stations,bands,cap,both=false){
  if(distant){
    rows=stations.map(j=>bands.map(k=>rows[j][k]))
    finishes=bands.map(k=>finishes[k])
  }
  bodySweep(s,rows,finishes)
  if(both)s.face(rows[0],cap)
  s.face(rows.at(-1),cap)
}

// Rear valance, rolled titanium outlets and sill extensions. The side
// sections stop inside the arch returns, outside the rotating tyre envelope.
function roadKit(s,paint,sedan,distant=false){
  const {face,beam}=s
  const carbon=[0x111b29],edge=[0x576879,2],coat=[paint,2],shadow=[0x080e18]
  const width=sedan?.954:.935
  for(const i of sides){
    const sill=[[-.89,.083],[-.77,.069],[-.53,.016],[.42,0],[.76,.015],[.89,.044]]
      .map(([z,kick])=>[
        [width-.102,.32+kick],[width-.012,.264+kick],[width,.211+kick*.7],
        [width-.016,.198+kick*.6],[width+.019,.164+kick*.27],
        [width+.018,.137],[width-.124,.14]
      ].map(([x,y])=>[i*x,y,z]))
    kitSweep(s,sill,[coat,coat,shadow,edge,carbon,shadow,carbon],
      distant,[0,2,4,5],[0,1,2,3,4,5,6],carbon[0],true)
    // Follow the curve of the intake into the front wheel return.
    const splitter=[[0,2.13],[.36,2.122],[.66,2.098],[.75,2.077],
      [.848,2.014],[.921,1.898],[.945,1.716,true]].map(([x,z,end])=>{
      const f=max(0,(x-.66)/.285)
      // Close the return on a raked plane through the tip of the blade.
      // Leave extra stock at the Scout nose for the subsequent sculpt pass.
      const cut=(w,y)=>z+.2*(y-.166)+(sedan?.6:0)*(w-x-.012)
      return [[x-.075*f,.266,z-.142],[x-.011*f,.202,z-.039],
        [x,.177,z-.025],[x+.012*f,.166,z],[x+.012*f,.14,z-.005],
        [x-.106*f,.143,z-.131]].map(([w,y,d])=>[i*w,y,end?cut(w,y):d])
    })
    kitSweep(s,splitter,[coat,coat,edge,carbon,shadow,carbon],
      distant,[0,2,4,5,6],[0,1,3,4],carbon[0])
    // Wrap down toward the wheelhouse. The short overhang above each
    // outlet fades into a painted corner with only a thin lower blade.
    const valance=[[0,2.113,.355],[.30,2.108,.353],[.42,2.102,.34],[.68,2.088,.336],
      [.76,2.071,.306],[.84,2.027,.258],[.90,1.958,.231],[.942,1.842,.215],
      [.931,1.703,.213]]
      .map(([x,depth,y])=>{
        const flank=max(0,(x-.68)/.262),z=-depth
        // Tuck the inner corner behind the rear wheel opening.
        return [[x-.077*flank,y+.102,min(z+.111,-1.661)],[x-.003*flank,y+.022,z+.012],
          [x,y,z],[x,y-.012,z+.002],[x,.183,z+.008],
          [x+.009*flank,.154,z-.009],[x+.009*flank,.137,z],
          [x-.084*flank,.15,z+.073]].map(([w,h,d])=>[i*(w-(sedan?0:.045)*flank),h,d])
      })
    kitSweep(s,valance,[coat,coat,edge,carbon,carbon,carbon,shadow,shadow],
      distant,[0,3,4,5,7,8],[0,1,2,3,6,7],carbon[0])
    for(const x of [.104,.289]){
      // Triangular diffuser strakes turn down into the trailing edge.
      const fin=d=>[[.288,-2.059],[.218,-2.124],[.119,-2.13],[.148,-1.88]]
        .map(([y,z])=>[i*(x+d),y,z])
      if(distant){face(fin(0),0x1f2c39);continue}
      const fins=[fin(-.009),fin(.009)]
      bodySweep(s,fins,[edge,edge,carbon,carbon])
      for(const end of fins)face(end,0x1f2c39)
    }
    // The outer shell rolls over a bright bevel into a recessed dark bore.
    const points=distant?8:16
    const outlet=(scale,z)=>Array.from({length:points},(_,j)=>{
      const a=j*PI/(points/2),x=(sedan?.125:.094)*scale*cos(a)
      return [i*(.564+x),.247+.075*scale*sin(a),z+.075*x]
    })
    const metals=[edge,[0xc3d2dc,2]]
    const lips=[outlet(1,-2.036),outlet(.97,-2.125)]
    if(!distant){lips.push(outlet(.89,-2.13));metals.push([0x788898])}
    metals.push(shadow)
    lips.push(outlet(.79,-2.119),outlet(.76,-2.091))
    for(let k=1;k<lips.length;k++){
      const a=lips[k-1],b=lips[k]
      for(let j=0;j<a.length;j++){
        const n=(j+1)%a.length
        face([a[j],a[n],b[n],b[j]],...metals[k-1])
      }
    }
    face(lips.at(-1),0x03070b)
    beam([i*.481,.411,-2.078],[i*.718,.393,-2.066],.023,.021,0xa81b2a)
  }
}

// Sculpt the Scout's smoked tail lenses against the actual elliptical
// quarter panels before the common Scout deformation. The two light guides
// taper around the corner, with a dark reveal under the hatch shut line.
function scoutTail(s,paint,distant,customStreet){
  const {face,beam}=s
  for(const i of sides){
    const stations=[[-1,0],[-.87,0],[-.61,0],[-.49,0],[-.22,0],[0,0],
      [0,1],[0,2],[0,3],[0,4],[0,5]]
    const point=(k,h,d)=>{
      const [u,j]=stations[k],a=j*PI/12
      const v=u+1,y=.709+.074*h+v*(.107*h-.017)+j*(.011-.014*h)
      const t=(y-.69)/.2
      return [i*((.70-.07*t)*v+(.21+d)*sin(a)),y,-1.71+.04*t-(.29+d)*cos(a)]
    }
    const strip=(k,lo,hi,d,e,c,m=0)=>face([point(k,lo,d),point(k+1,lo,d),
      point(k+1,hi,e),point(k,hi,e)],c,m)
    for(let k=0;k<stations.length-1;k++){
      strip(k,0,.09,.001,.031,0x243243,2)
      strip(k,.09,.88,.031,.034,customStreet?0x101323:0x260d19)
      if(distant)strip(k,.88,1,.034,-.005,paint,2)
      else{
        strip(k,.88,.94,.034,.027,0x586473,2)
        strip(k,.94,1,.027,-.005,paint,2)
      }
      if(customStreet)continue
      strip(k,.655,.786,.039,.039,k<2?0xb31327:0xff3039,11)
      if(k>=3){
        strip(k,.236,.383,.038,.038,0xff3b2a,11)
        if(!distant)strip(k,.423,.497,.038,.038,0x880f1e)
      }
    }
    if(customStreet){
      // The three straight spans above the crest can share one quad.
      // Spend the two saved quads on extra angled cells at the wide end.
      const band=(low,high)=>[low,low,high,high].map(color)
      const rail=band(0xf7182a,0xff8563),cell=band(0xbd061e,0xff513b)
      for(let k=0;k<10;k=k===0?3:k+1){
        const n=k===0?3:k+1
        face([point(k,.637,.041),point(n,.637,.041),
              point(n,.802,.041),point(k,.802,.041)],rail,11)
        if(!k)continue
        // Interpolate on each lens facet, keeping the lower row recessed
        // behind the guide. No extra material, texture or brake pass.
        const at=(t,h)=>plus(mul(point(k,h,.039),1-t),mul(point(n,h,.039),t))
        const count=k<5?2:1
        for(let j=0;j<count;j++){
          const p=(t,h)=>at((j+t)/count,h)
          face([p(.27,.217),p(.97,.217),p(.73,.537),p(.03,.537)],cell,11)
        }
        if(!distant)strip(k,.13,.198,.036,.037,0x811120)
      }
    }
    beam([0,.713,-2.043],[i*.057,.768,-2.035],.019,.019,0xc7d4de,2)
    beam([i*.718,.684,-2.013],[i*.632,.438,-2.061],.012,.013,0x151c26)
    const k=stations.length-1
    face([point(k,0,.001),point(k,.09,.031),point(k,.88,.034),point(k,1,-.005)],0x251422)
  }
}

// Low upturned deck extension for the sedan. The hatch gets a longer,
// cambered roof blade and two short buttresses bearing on the D-pillars.
function tailBlade(s,paint,sedan,distant=false){
  const {face,beam}=s,ink=[0x111a26],coat=[paint,2]
  for(const i of sides){
    const rows=[0,.32,.49,.58,.69,.75,.777].map(x=>{
      const tip=max(0,(x-.49)/.287)**2
      const z=sedan?-2.067+.095*tip:-1.877+.116*tip
      const h=sedan?.985-.071*tip-.014*x:1.475-.054*tip-.022*x
      const chord=sedan?.213:.431
      return [[h-.102,z+chord],[h-.051,z+chord*.63],[h-.006,z+.055],
        [h,z+.012],[h-.012,z],[h-.038,z+.012],[h-.092,z+chord*.69]]
        .map(([y,d])=>[i*x,y,d])
    })
    kitSweep(s,rows,[coat,coat,coat,ink,ink,ink,ink],
      distant,[0,2,4,6],[0,2,3,5,6],ink[0])
    if(!sedan){
      beam([i*.614,1.342,-1.542],[i*.651,1.422,-1.772],.05,.067,0x111a26)
      beam([0,1.448,-1.878],[i*.305,1.441,-1.878],.018,.013,0xff2937,11)
    }
  }
}

// Fold the hatch skin around the number plate. Reuse the shell's four
// boundary edges. The lower return stands proud of the rear bumper while
// the upper return shelters the pull and the light above the plate.
function scoutHatch(face,outer,paint,trim){
  const rim=(w,b,y,z,h,d)=>[[-w,y,-z],[-b,h,-d],[b,h,-d],[w,y,-z]]
  const frame=(x,y,h,z)=>rim(x,x,y,z,h,z)
  const join=(a,b,c,m)=>{
    for(let j=0;j<4;j++){
      const k=(j+1)%4
      // Both diagonals contribute so the warped flanks shade symmetrically.
      const n=unit(cross(sub(b[k],a[j]),sub(b[j],a[k])))
      face([a[j],a[k],b[k],b[j]],c,m,n)
    }
  }
  const folds=[outer,rim(.502,.578,.424,2.053,.683,2.017),
    rim(.408,.494,.427,2.075,.675,2.066),rim(.362,.446,.43,2.072,.664,2.068),
    frame(.307,.432,.631,1.988)]
  for(let j=1;j<folds.length;j++)join(folds[j-1],folds[j],paint,2)
  face(folds.at(-1),trim)
  // A shared back and one visible plate face replace the nested boxes.
  const bezel=frame(.292,.435,.625,2.012)
  join(frame(.292,.435,.625,1.988),bezel,trim,0)
  face(bezel,trim)
  face(frame(.265,.45,.61,2.017),IVORY)
  const ledge=(w,y,h,d)=>rim(w,w,y,1.988+(y-.631)*.08/.033+d,h,1.988+(h-.631)*.08/.033+d)
  face(ledge(.229,.635,.658,.004),trim)
  face(ledge(.097,.638,.646,.009),IVORY,1)
}

function scout(s,panes,distant=false,cinema=false,customStreet=false) {
  const {box,face,beam}=s
  const paint=0xe94913, trim=0x101727, glass=0x18304a, alloy=0xafc0cf
  const rings=[
    [.16,.79,-1.93,1.9],[.26,.87,-2.03,2.03],[.42,.9,-2.05,2.06],
    [.69,.91,-2,2.01],[.89,.84,-1.96,1.91],[.98,.8,-1.9,1.05],
    [1.37,.69,-1.59,.39],[1.46,.66,-1.5,.21],[1.49,.58,-1.4,.09]
  ].map(([y,w,z,f])=>{
    // Four elliptical shoulders joined by flat window and door sections.
    const rx=y>1?.175:.21, rz=y>1?.295:.29
    return [[1,z+rz], [1,f-rz], [-1,f-rz], [-1,z+rz]].flatMap(([side,cz],corner)=>
      Array.from({length:7},(_,k)=>{
        const t=(corner-1+k/6)*PI/2
        return [side*(w-rx)+rx*cos(t),y,cz+rz*sin(t)]
      }))
  })
  const hatch=cinema&&customStreet
  const count=rings[0].length
  const glassNormal=(row,j)=>{
    const p=rings[row-1],q=rings[row],i=(j+1)%count
    return unit(cross(sub(q[j],p[j]),sub(q[i],p[j])))
  }
  for(let row=1;row<rings.length;row++) {
    const p=rings[row-1],q=rings[row]
    const normals=p.map((v,j)=>unit(cross(sub(q[j],v),sub(p[(j+1)%count],p[(j+count-1)%count]))))
    for(let j=0;j<count;j++) {
      const i=(j+1)%count, pane=row===6||row===7
      const c=pane?(j%7===6?glass:trim):row===1||row===8?trim:paint
      const quad=[p[j],q[j],q[i],p[i]]
      if(hatch&&row===3&&j===count-1)scoutHatch(face,quad,paint,trim)
      else if(hatch&&!distant&&row===3&&(j===6||j===20)){
        // Trade the boxed pulls for a high, falling crease on each door.
        // Its lower return tucks back in before reaching the arch flares.
        const stations=[[-.949,.624,.907],[-.672,.603,.945],[.588,.511,.927],[.929,.49,.903]]
        const bands=stations.map(([z,y,x],k)=>{
          const end=k===0||k===3,side=j===6?1:-1
          return [[side*(end?.902:.888),.445,z],[side*x,y,z],[side*(end?.909:.902),.636-.022*z,z]]
        })
        pressedPanel(face,j===6?1:-1,paint,quad,[normals[j],normals[j],normals[i],normals[i]],bands)
      }
      else if(pane && j%7===6){
        const lower=glassNormal(6,j),upper=glassNormal(7,j)
        // Smooth the shared glass-ring edge, not the exterior pillar.
        const seam=unit(plus(lower,upper))
        panes?.face(quad,c,16,row===6?[lower,seam,seam,lower]:[seam,upper,upper,seam])
      }
      else face(quad,c,pane?6:2,[normals[j],normals[j],normals[i],normals[i]])
    }
  }
  face([...rings.at(-1)].reverse(),trim,2)
  cabin(s,distant,cinema)
  // Twin resting wiper arms and rubber blades sit just beyond the original
  // front pane. Geometry follows the original sloped lower glass segment.
  const glassFront=(x,y,d=0)=>[x,y,1.05-(y-.98)*(.66/.39)+d]
  if(!distant)for(const i of sides){
    const a=i*.31,b=a+.16
    beam(glassFront(a,1.004,.028),glassFront(b,1.058,.028),.021,.019,0x253240)
    beam(glassFront(b-.21,1.042,.031),glassFront(b+.19,1.071,.031),.025,.021,0x151e26)
    box(a,1.014,1.031,.062,.024,.031,trim)
  }
  // Roof rails and swept spoiler end plates
  for(const sign of sides){
    beam([sign*.54,1.493,-1.36],[sign*.54,1.493,.04],.034,.026,alloy,2)
    if(!cinema)beam([sign*.68,1.36,-1.59],[sign*.74,1.44,-1.78],.045,.065,trim,2)
  }
  if(cinema)tailBlade(s,paint,false,distant)
  else{
    box(0,1.415,-1.675,1.55,.05,.28,trim,2)
    box(0,1.44,-1.715,1.5,.036,.2,paint,2)
    box(0,1.39,-1.799,.6,.035,.035,0xff2937,11)
  }
  box(0,.996,-1.903,1.29,.042,.066,trim)
  if(!distant)for(let j=1;j<6;j++)box(0,1+j*.055,-1.896+j*.0435,1.16,.008,.014,STEEL)
  beam([0,1,-1.934],[-.43,1.04,-1.889],.025,.023,trim)
  if(cinema){
    scoutTail(s,paint,distant,customStreet)
    roadKit(s,paint,false,distant)
    if(!hatch)box(0,.53,-2.046,.583,.191,.032,trim)
  }else{
    box(0,.778,-2.005,1.47,.157,.065,trim)
    box(0,.784,-2.043,1.33,.022,.024,0xcf182e,11)
  }
  if(!hatch)box(0,.53,-2.052,.53,.16,.032,IVORY)
  // SCOUT plate reads from the rear camera.
  const lettering=['111 111 111 101 111','100 100 101 101 010','111 100 101 101 010','001 100 101 101 010','111 111 111 111 010']
  if(!distant||cinema)for(let row=0;row<5;row++)for(let col=0;col<19;col++)
    if(lettering[row][col]==='1'){
      const x=(col-9)*.024,y=.53+(2-row)*.023,z=hatch?-2.023:-2.074
      face([[x-.0115,y-.011,z],[x-.0115,y+.011,z],[x+.0115,y+.011,z],[x+.0115,y-.011,z]],NAVY)
    }
  if(!hatch)box(0,.652,-2.026,.48,.022,.046,trim)
  if(!hatch)box(0,.633,-2.051,.205,.014,.018,IVORY,1)
  if(!cinema)for(const j of sides) {
    beam([j*.5,.319,-2.063],[j*.62,.378,-2.055],.018,.024,trim)
    beam([j*.62,.378,-2.055],[j*.722,.63,-2.025],.016,.018,trim)
    box(j*.561,.751,-2.067,.21,.022,.04,0xff4321,11)
    box(j*.708,.195,-1.28,.24,.29,.45,trim)
    box(j*.366,.221,-2.086,.03,.122,.046,STEEL)
  }
  if(!cinema)box(0,.264,-2.024,1.57,.15,.11,trim)
  // Bowed, chamfered intake. Recess the lattice behind two nested lips.
  const contour=[[-.6,.338],[-.535,.573],[-.47,.611],[0,.623],[.47,.611],[.535,.573],[.6,.338],[.55,.302],[0,.294],[-.55,.302]]
  const lip=(scale,z)=>contour.map(([x,y])=>[x*scale,.455+(y-.455)*scale,z-.045*x*x])
  const lips=[lip(1.09,2.057),lip(1.055,2.093),lip(1,2.101),lip(.934,2.077)]
  for(let j=1;j<lips.length;j++)for(let k=0;k<10;k++){
    const l=(k+1)%10,a=lips[j-1],b=lips[j]
    face([a[k],a[l],b[l],b[k]],j===2?0x748391:0x111923,j===2?2:0)
  }
  face(lips[3],0x0a101a,18)
  for(const i of sides){
    const vent=(x,y,d=0)=>[i*x,y,2.079-.21*(x-.63)+d]
    face([vent(.635,.34),vent(.615,.574),vent(.724,.555),vent(.77,.33)],0x101624)
    for(const y of [.38,.432,.484]){
      if(distant&&cinema)face([vent(.652,y-.006,.01),vent(.721,y-.016,.01),
        vent(.721,y-.003,.01),vent(.652,y+.007,.01)],STEEL)
      else beam(vent(.652,y),vent(.721,y-.01),.013,.021,STEEL)
    }
    beam([0,.243,2.098],[i*.71,.267,2.06],.054,.084,trim)
  }
  for(const sign of sides){
    beam([0,.688,2.019],[sign*.084,.744,1.995],.025,.03,alloy)
    for(const z of [-1.275,1.279]){
      // The wheel and the shader's opening stay circular when the nose is
      // sculpted. Solve for positions in the original shell before that pass.
      const unbend=target=>{
        if(z<0)return target
        let p=target
        for(let j=0;j<5;j++){
          const q=[...p,1,0,0,0,0,0,0]
          sculpt(q)
          p=p.map((v,i)=>v+target[i]-q[i])
        }
        return p
      }
      // From the dark wheel well, roll the lip out, then fair its painted
      // crown into the shoulder. The ends taper down into the rocker.
      const sections=Array.from({length:23},(_,k)=>{
        const t=(k-11)*PI/18,c=cos(t),d=sin(t)
        const r=.474+.05*max(0,c),y=.345+r*c
        const taper=z>0?.018+.017*max(0,c)+.028*max(0,d)**6:0
        const root=.887-.34*max(0,y-.689)-.19*max(0,.42-y)-.65*max(0,.26-y)-taper
        const rim=.962-max(0,-c)*(z*d>0?.156:.019)
        // A 20° chord cuts deeper into the wheel opening than a 10° chord.
        const well=distant&&cinema ? .379 : .374
        return [[.55,well],[rim-.019,.374],[rim,.396],[rim-.003,.412],
          [rim*.61+root*.39,.412+(r-.412)*.37],[root,r]]
          .map(([x,radius])=>unbend([sign*x,.345+radius*c,z+radius*d]))
      })
      const normals=sections.map((row,k)=>row.map((p,j)=>{
        const tangent=sub(sections[min(22,k+1)][j],sections[max(0,k-1)][j])
        const radial=plus(unit(sub(p,row[j-1]||p)),unit(sub(row[j+1]||p,p)))
        if(j===5)return unit([sign,min(.35,max(-.3,(p[1]-.61)*2)),0])
        return unit(mul(cross(radial,tangent),sign))
      }))
      // Keep the same arch limits and normals at the coarser samples.
      const step=distant?2:1
      const spans=distant?[[0,2],[2,5]]:[[0,1],[1,2],[2,3],[3,4],[4,5]]
      for(let k=0;k<22;k+=step)for(const [j,n] of spans){
        const a=sections[k],b=sections[k+step],u=normals[k],v=normals[k+step]
        face([a[j],a[n],b[n],b[j]],j<2?trim:paint,j<2?0:2,
          [u[j],u[n],v[n],v[j]])
      }
      for(const k of [0,22])face(distant?[sections[k][0],sections[k][2],sections[k][5]]:sections[k],trim)

    }
  }
  for(const i of sides) {
    if(!cinema){
      beam([0,.749,-2.071],[i*.068,.812,-2.067],.027,.025,alloy)
      // Smoked housings, recessed reflectors and individual light guides.
      box(i*.535,.803,-2.062,.419,.088,.038,0x310c18,2)
      box(i*.535,.822,-2.083,.384,.013,.009,0xff4638,11)
      if(distant)box(i*.533,.793,-2.084,.374,.027,.012,0xff281f,11)
      else for(let k=0;k<7;k++)
        box(i*(.368+k*.055),.793,-2.084,.044,.027,.012,0xff281f,11)
      box(i*.533,.766,-2.085,.392,.008,.01,0x85434a,2)
      beam([i*.33,.304,-2.085],[i*.74,.304,-2.081],.015,.014,alloy,2)
      for(let k=0;k<2;k++)
        box(i*(.092+k*.136),.231,-2.084,.017,.105,.048,trim)
      box(i*.654,.75,-2.064,.126,.045,.043,0xff7146,11)
      box(i*.57,.38,-2.059,.27,.037,.03,0xbb1822)
      box(i*.57,.218,-2.082,.205,.097,.061,alloy)
      box(i*.57,.218,-2.117,.17,.069,.023,trim)
    }
    // Lamp ribbons follow the exact nose ring sections around the fender.
    // u<0 measures metres inward from the fillet, u>=0 indexes corner facets.
    const lens=(u,y,d)=>{
      const k=max(0,u)*PI/12,t=(y-.69)/.2
      return [i*(.7-.07*t+min(0,u)+(.21+d)*sin(k)),y,
              1.72-.1*t+(.29+d)*cos(k)]
    }
    const strip=(u,v,lo,hi,d,c,m=0)=>{
      face([lens(u,lo,d),lens(v,lo,d),lens(v,hi,d),lens(u,hi,d)],c,m)
    }
    // Smoked housing and swept daytime running light with amber return.
    for(const [u,v] of [[-.354,-.17],[-.17,0],[0,1],[1,2],[2,3],[3,4],[4,5]]){
      strip(u,v,.687,.861,.01,0x0b111f)
      strip(u,v,.846,.856,.016,0x8195a8,2)
      strip(u,v,.814,.834,.018,0xd7f4ff,1)
      strip(u,v,.693,.702,.018,0x4f6170,2)
      if(u>=3)strip(u,v,.732,.765,.019,0xff8d31,1)
    }
    strip(-.354,-.337,.766,.833,.02,0xd7f4ff,1)
    // Concentric projector bezels and convex ice-blue optics.
    for(const u of [-.246,-.098]){
      if(distant){
        face(Array.from({length:8},(_,k)=>lens(u+.042*cos(k*PI/4),.757+.042*sin(k*PI/4),.034)),0xa3ddff,1)
        continue
      }
      const disc=(r,d)=>Array.from({length:14},(_,k)=>{
        const a=k*PI/7
        return lens(u+r*cos(a),.757+r*sin(a),d)
      })
      const rings=[disc(.058,.018),disc(.051,.027),disc(.042,.023),disc(.032,.033),disc(.019,.039)]
      for(let j=1;j<rings.length;j++)for(let k=0;k<14;k++){
        const v=(k+1)%14,a=rings[j-1],b=rings[j]
        face([a[k],a[v],b[v],b[k]],[0,0x9eaec0,0x172536,0x5894bd,0xa3ddff][j],j>=3?1:2)
      }
      face(rings[4],0xf9ffff,1)
    }
    strip(0,1,.732,.777,.02,0x91c7e2,1)
    beam([i*.81,.944,-.41],[i*.69,1.392,-.48],.066,.094,trim)
    if(!cinema)box(i*.907,.176,0,.085,.094,1.82,trim)
    if(distant&&!cinema){
      beam([i*.775,.975,.507],[i*.935,1.047,.489],.051,.052,trim)
      box(i*.965,1.074,.494,.228,.115,.135,paint,2)
      box(i*.965,1.074,.42,.203,.096,.018,0x7691a5,6)
    }else wingMirror(s,i,paint,trim,distant)
    if(!distant||cinema)for(const z of [-.985,.005]){
      // Satin surround and painted pull with a visible recess behind it.
      const h=(x,y,d)=>[i*x,.816+y,z+d]
      if(hatch&&!distant){
        // Chamfered pocket, swept painted grip and satin upper return.
        const patch=(v,c,m=0)=>face(i>0?v:v.reverse(),c,m)
        patch([h(.889,-.031,-.072),h(.889,-.003,-.11),h(.889,.029,-.077),
          h(.889,.029,.076),h(.889,.003,.108),h(.889,-.031,.069)],0x172432)
        const edge=(x,y,w)=>[h(x,y+.004,-w),h(x,y-.004,w)]
        const [a,b]=edge(.883,.024,.081),[c,d]=edge(.918,.012,.065),
          [e,f]=edge(.917,-.008,.064),[g,l]=edge(.883,-.021,.074)
        patch([a,b,d,c],0xc8d5da,2)
        patch([c,d,f,e],paint,2)
        patch([e,f,l,g],trim)
        patch([a,c,e,g],STEEL)
        patch([l,f,d,b],STEEL)
        continue
      }
      face([h(.892,-.026,-.092),h(.892,.026,-.092),h(.892,.026,.092),h(.892,-.026,.092)],0x21252d)
      if(distant){
        face([h(.925,-.01,-.073),h(.925,.01,-.073),h(.925,.01,.073),h(.925,-.01,.073)],0x9cabad,2)
        continue
      }
      beam(h(.907,0,-.073),h(.907,0,.073),.028,.037,0x9cabad,2)
      beam(h(.925,.001,-.052),h(.925,.001,.052),.012,.022,paint,2)
    }
    for(const z of [-1.275,1.279]) {
      const hub=(a,r,t)=>[i*a,.345+cos(t)*r,z+sin(t)*r]
      // Revolve the tyre shoulder, machined lip, barrel, rotor and centre cap
      // as one continuous profile of lateral position, radius and colour.
      const profile=[
        [.674,.34],[.905,.345,0x14171e],[.933,.329,0x20232b],
        [.946,.302,0x292c33],[.943,.253,0x22242b],[.938,.238,0x10151d],
        [.953,.23,0x8295a6],[.951,.219,0xe5ebef],[.94,.214,0x718293],
        [.862,.206,0x263342],[.862,.181,0x111923],[.881,.175,0x384552],
        [.881,.103,0x58626c],[.918,.081,0x2d3947],[.941,.069,0x8697aa],
        [.941,.034,0x536275],[.95,.029,0xd9e2ea]
      ]
      const segments=distant?16:30
      const ring=(x,r)=>Array.from({length:segments},(_,j)=>hub(x,r,j*PI/(segments/2)))
      let prev=ring(...profile[0])
      face(prev,trim,12)
      // The old far cone advanced from the hub to the lip across the
      // brake track, hiding the fixed caliper. Carry the rim back into a
      // dark barrel and close it on the same rotor plane as the near car.
      const distantBrake=distant&&cinema&&customStreet
      const bands=distantBrake?[profile[1],[.942,.237,0x22242b],[.951,.219,0x9bb1c3],[.881,.187,0x1e2b3a]]:
        distant?(cinema?[1,5,7,12]:[1,3,5,7,10]).map(k=>profile[k]):profile.slice(1)
      for(const [x,r,c] of bands){
        const next=ring(x,r)
        for(let j=0;j<segments;j++){
          const k=(j+1)%segments
          face([prev[j],prev[k],next[k],next[j]],c,12)
        }
        prev=next
      }
      face(prev,distantBrake?0x454f59:0x1b293a,12)
      if(distant){
        // Five swept alloy blades on the same spinning and steering hubs.
        for(let j=0;j<5;j++){
          const a=j*2*PI/5
          if(distantBrake){
            // Share each fork's inside corner on the centre star's chord.
            // Match the bend radius and tip sweep on the full-size casting.
            const root=hub(.954,.129*cos(.232),a)
            const edge=hand=>hub(.954,.129,a+hand*.232)
            face([hub(.941,0,a),edge(-1),edge(1)],0xa4b3c1,12)
            for(const hand of sides){
              const tip=a+hand*.345
              face([root,hub(.949,.223,tip-hand*.071),hub(.949,.223,tip+hand*.071),
                edge(hand)],0xcbd5df,12)
            }
          }else if(cinema){
            face([hub(.941,0,a),hub(.954,.11,a-.22),hub(.954,.11,a+.22)],0x798897,12)
            for(const hand of sides){
              const bend=a+hand*.108,tip=a+hand*.345
              face([hub(.954,.108,bend-.122),hub(.949,.223,tip-.071),
                hub(.949,.223,tip+.071),hub(.954,.108,bend+.122)],0xe1e5e8,12)
            }
          }else face([hub(.942,0,a),hub(.952,.221,a-.14),hub(.952,.221,a+.14)],alloy,12)
        }
        continue
      }
      for(let j=0;j<15;j++){
        const a=j*PI/7.5
        face([hub(.883,.123,a),hub(.883,.167,a+.14),hub(.883,.167,a+.19),hub(.883,.123,a+.06)],0x212b36,12)
      }
      for(let j=0;j<5;j++){
        const a=j*2*PI/5
        // Forked blades have a swept ridge, a bright face and a dark return.
        for(const hand of sides){
          const section=(x,r,t,w)=>{
            const p=(u,d)=>hub(x-d,r,a+hand*(t+w*u))
            return [p(-1,.029),p(-1,.006),p(.35,0),p(1,.01),p(1,.029)]
          }
          const root=section(.94,.066,.142,.16), bend=section(.954,.129,.108,.124)
          const tip=section(.949,.223,.345,.071)
          const shades=[0x1a222a,0xe1e5e8,0x526270,0x172132]
          for(const [lo,hi] of [[root,bend],[bend,tip]])for(let k=0;k<4;k++)
            face([lo[k],hi[k],hi[k+1],lo[k+1]],shades[k],12)
        }
        const bolt=(x,r)=>Array.from({length:6},(_,k)=>
          plus(hub(x,.051,a+PI/5),[0,r*cos(k*PI/3),r*sin(k*PI/3)]))
        const socket=bolt(.941,.015),nut=bolt(.952,.009)
        for(let k=0;k<6;k++)face([socket[k],socket[(k+1)%6],nut[(k+1)%6],nut[k]],trim,12)
        face(nut,IVORY,12)
      }
    }
  }
}
// Bayline Harbor, a compact four-door with a short rear deck. Model it in
// final metres so the glass, deck, hood and wheel openings share their edges.
function harbor(s,panes,paint=0x078f87,cinema=false,customStreet=false){
  const {face,beam,box}=s
  const trim=0x101e29,roof=0xc7d7d9,silver=0xb6c5cc
  // Horizontal sections run around four elliptical corners. Extra samples
  // across the deck and hood round their crowns without bowing the glass.
  const section=([y,w,back,nose,rx,rz,bow=0,lift=0],subdivide)=>{
    const corners=[[1,back+rz],[1,nose-rz],[-1,nose-rz],[-1,back+rz]]
    const points=[]
    for(const [j,[side,z]] of corners.entries()){
      for(let k=0;k<=6;k++){
        const a=(j-1+k/6)*PI/2
        points.push([side*(w-rx)+rx*cos(a),y,z+rz*sin(a)])
      }
      if(subdivide && j%2)for(let k=1;k<8;k++){
        const u=1-k/4, t=1-u*u
        points.push([side*(w-rx)*u,y+lift*t,(side>0?nose:back)+side*bow*t])
      }
    }
    return points
  }
  const belt=[.98,.811,-1.566,1.025,.213,.236]
  const shell=[
    [.155,.804,-1.965,1.92,.185,.26,.033],
    [.214,.891,-2.03,2.006,.207,.283,.031],
    [.268,.925,-2.044,2.038,.23,.302,.028],
    [.354,.916,-2.065,2.055,.247,.315,.024],
    [.53,.917,-2.063,2.04,.232,.289,.02],
    [.623,.93,-2.055,2.023,.219,.302,.018],
    [.695,.941,-2.046,2.009,.224,.31,.016],
    [.812,.921,-2.036,1.988,.221,.301,.014],
    [.858,.904,-2.025,1.965,.218,.313,.013],
    [.884,.882,-2.007,1.897,.207,.306,.02,.01],
    [.901,.867,-1.975,1.76,.207,.302,.023,.018],
    [.941,.844,-1.856,1.488,.208,.278,.021,.014],
    [.964,.826,-1.694,1.21,.21,.26,.01,.007],
    belt
  ].map(spec=>section(spec,true))
  // Unit tangents keep short bevels from being smoothed away by long panels.
  const tangent=(a,b,c)=>plus(unit(sub(b,a||b)),unit(sub(c||b,b)))
  const normals=shell.map((row,k)=>row.map((p,j)=>{
    const vertical=tangent(shell[k-1]?.[j],p,shell[k+1]?.[j])
    const along=tangent(row.at(j-1),p,row[(j+1)%row.length])
    return unit(cross(vertical,along))
  }))
  for(let k=1;k<shell.length;k++){
    const a=shell[k-1],b=shell[k],u=normals[k-1],v=normals[k]
    for(let j=0;j<a.length;j++){
      const n=(j+1)%a.length
      if(customStreet&&cinema&&k===4&&(j===6||j===27)){
        harborPress(face,j===6?1:-1,paint,[a[j],b[j],b[n],a[n]],[u[j],v[j],v[n],u[n]])
      }else face([a[j],b[j],b[n],a[n]],k===1?trim:paint,2,[u[j],v[j],v[n],u[n]])
    }
  }
  // The inner shoulder sweeps in to |x|=.541 m at full lock.
  box(0,.194,0,cinema?1.05:1.18,.079,3.875,trim)
  // Two layers of transparent panes meet at a common tangent. The opaque
  // sail panels taper into a pearl roof with a rolled edge and dark reveal.
  const cabinRows=[
    belt,[1.315,.717,-1.117,.466,.189,.24],[1.398,.66,-.945,.268,.187,.225],
    [1.415,.648,-.912,.231,.175,.211],[1.446,.595,-.837,.163,.164,.192],
    [1.464,.48,-.746,.061,.133,.151]
  ].map(spec=>section(spec,false))
  const quad=(k,j)=>{
    const a=cabinRows[k-1],b=cabinRows[k],n=(j+1)%a.length
    return [a[j],b[j],b[n],a[n]]
  }
  for(let j=0;j<28;j++){
    if(j%7===6){
      const paneNormal=([a,b,c])=>unit(cross(sub(b,a),sub(c,a)))
      const low=quad(1,j),high=quad(2,j)
      const a=paneNormal(low),b=paneNormal(high),mid=unit(plus(a,b))
      panes.face(low,0x18304a,16,[a,mid,mid,a])
      panes.face(high,0x18304a,16,[mid,b,b,mid])
    }else for(const k of [1,2]){
      const sail=(j<5||j>=22&&j<27)
      face(quad(k,j),sail?paint:trim,sail?2:6)
    }
    for(const k of [3,4,5])face(quad(k,j),k===3?trim:roof,2)
  }
  face([...cabinRows.at(-1)].reverse(),roof,2)
  // Move the rear bench forward to clear the backlight and shorten the
  // seat backs slightly. Transform the normals with the inverse transpose.
  const interior=mesh()
  cabin(interior,false)
  const fabric=new Map([[0xb96539,0x809ba5],[0xefab69,0xf1e0ac],[0x71371f,0x284859],[0x934720,0x375567]])
  const v=interior.data
  for(let j=0;j<v.length;j+=10){
    const [x,y,z,nx,ny,nz,r,g,b,m]=v.slice(j,j+10)
    const rgb=(Math.round(255*r)<<16)|(Math.round(255*g)<<8)|Math.round(255*b)
    const tone=fabric.has(rgb)?color(fabric.get(rgb)):[r,g,b]
    const rear=z<-.45
    s.data.push(x,.9+(y-.9)*.943,rear?-.45+(z+.45)*.56:z,
      ...unit([nx,ny/.943,rear?nz/.56:nz]),...tone,m)
  }
  box(0,.969,-1.343,1.32,.036,.426,trim)
  box(0,.991,-1.465,.518,.037,.091,trim)
  box(0,1.001,-1.512,.466,.022,.017,0xff3842,11)
  for(let k=1;k<6;k++){
    const t=k/6
    box(0,.98+.335*t,-1.569+.449*t,1.057-.122*t,.004,.006,0x574742)
  }
  // Resting wipers, flush handles and a pillar aligned with the door split.
  for(const i of sides){
    const wipe=(x,t)=>[x,.98+.335*t,1.045-.559*t]
    beam(wipe(i*.273,.042),wipe(i*.273+.11,.142),.017,.017,trim)
    beam(wipe(i*.273-.139,.12),wipe(i*.273+.223,.163),.023,.018,trim)
    const side=(k,z,d=0)=>{
      const [x,y]=cabinRows[k][6]
      return [i*(x+d),y,z]
    }
    for(const k of [1,2]){
      beam(side(k-1,-.431),side(k,-.431),.093,.042,trim)
      beam(side(k-1,-.47,.016),side(k,-.47,.016),.013,.013,silver)
    }
    beam(side(0,-1.332),side(0,.799),.026,.016,silver,2)
    for(const z of [-1.048,-.267]){
      if(customStreet&&cinema){
        // A tapered pocket and a raised, swept pull with a bright bevel.
        const cover=(p,c,m)=>face(i>0?p:p.reverse(),c,m)
        const pull=(x,y,d)=>[i*x,y,z+d]
        cover([pull(.933,.774,-.078),pull(.933,.824,-.1),pull(.933,.82,.1),pull(.933,.772,.077)],trim)
        const grip=(x,y,w)=>[pull(x,y+.004,-w),pull(x,y-.004,w)]
        const [a,b]=grip(.918,.823,.089),[c,d]=grip(.953,.808,.071),
          [e,f]=grip(.951,.788,.067),[g,h]=grip(.919,.78,.075)
        cover([a,b,d,c],0xe5f3f4,2)
        cover([c,d,f,e],silver,2)
        cover([e,f,h,g],STEEL)
        cover([a,c,e,g],STEEL)
        cover([h,f,d,b],STEEL)
        continue
      }
      box(i*.93,.798,z,.016,.05,.168,trim)
      box(i*.944,.801,z,.018,.028,.144,silver,2)
    }
    // Sweep the rocker up toward the rear arch.
    if(!cinema){
      beam([i*.923,.222,-.866],[i*.923,.203,.871],.058,.066,trim)
      beam([i*.945,.254,-.849],[i*.945,.235,.858],.014,.012,silver,2)
    }
    const mirror=(p)=>[p[0]*.979,p[1],p[2]+.054]
    wingMirror({
      beam:(a,b,...args)=>beam(mirror(a),mirror(b),...args),
      face:(p,...args)=>face(p.map(mirror),...args)
    },i,paint,trim)
    for(const z of [-1.275,1.279])harborWheel(s,i,z,paint,trim,cinema,customStreet)
  }
  harborEnds(s,paint,trim,silver,cinema,customStreet)
  if(cinema){
    roadKit(s,paint,true)
    tailBlade(s,paint,true)
  }
}

// Press a sweeping ridge into the original door opening. Each side trades
// two pairs of box handles for twelve internal points (24 triangles).
// Reuse all four perimeter edges so there are no T-junctions or decals.
function harborPress(face,i,paint,corners,normals){
  const bands=[[-.96,.481,.917],[-.59,.449,.963],[.43,.401,.946],[.97,.391,.916]]
    .map(([z,y,x],j)=>[[i*(j===0||j===3?.916:.906),.373,z],[i*x,y,z],[i*(j===0||j===3?.917:.898),.508,z]])
  pressedPanel(face,i,paint,corners,normals,bands)
}
function pressedPanel(face,i,paint,corners,normals,bands){
  const [a,b,c,d]=i>0?corners:[...corners].reverse()
  const [na,nb,nc,nd]=i>0?normals:[...normals].reverse()
  const emit=(p,tone,n)=>{
    // Preserve the first fan vertex so both sides use the same diagonals.
    const wind=v=>i>0?v:[v[0],...v.slice(1).reverse()]
    const tint=t=>mul(color(paint),t).map(v=>min(1,v))
    face(wind(p),tone?wind(tone.map(tint)):paint,2,n&&wind(n))
  }
  for(let j=1;j<bands.length;j++){
    const [l,m,n]=bands[j-1],[r,s,t]=bands[j]
    // Blend the pressed return back into the lacquer at both arches.
    emit([l,m,s,r],[1,j===1?1:.47,j===3?1:.47,1])
    emit([m,n,t,s],[j===1?1:1.37,1,1,j===3?1:1.37])
    emit([a,l,r],null,[na,na,nd])
    emit([b,t,n],null,[nb,nc,nb])
  }
  const [l,m,n]=bands[0],[r,s,t]=bands.at(-1)
  emit([a,b,n,m,l],null,[na,nb,nb,nb,na])
  emit([d,r,s,t,c],null,[nd,nd,nc,nc,nc])
  emit([a,r,d],null,[na,nd,nd])
  emit([b,c,t],null,[nb,nc,nc])
}

// Constant hub centres and steering clearance match the shared wheel shader.
// Each six-spoke alloy has a dished face, bright rim and recessed fasteners.
function harborWheel({face},i,z,paint,trim,cinema,customStreet){
  const point=(x,r,t)=>[i*x,.345+r*cos(t),z+r*sin(t)]
  const arch=Array.from({length:25},(_,j)=>{
    const t=(j-12)*PI/20,c=cos(t)
    const root=.902-.034*max(0,c)**6-.065*max(0,-c)
    return [[.556,.378],[.955,.378],[.973,.394],[.978,.414],[.965,.437],[root,.501+.021*max(0,c)]]
      .map(([x,r])=>point(x,r,t))
  })
  // Interpolate the rolled shoulder around the arch, keeping a sharp
  // inner trim break and blending the outer tangent into the quarter.
  const normals=cinema?arch.map((row,j)=>row.map((p,k)=>{
    if(k===5)return unit([i,min(.36,max(-.27,(p[1]-.62)*2)),0])
    const tangent=sub(arch[min(24,j+1)][k],arch[max(0,j-1)][k])
    const radial=plus(unit(sub(p,row[k-1]||p)),unit(sub(row[k+1]||p,p)))
    return unit(mul(cross(radial,tangent),i))
  })):[]
  for(let j=1;j<arch.length;j++)for(let k=1;k<6;k++){
    const a=arch[j-1],b=arch[j]
    const u=normals[j-1],v=normals[j]
    face([a[k-1],a[k],b[k],b[k-1]],k<=2?trim:paint,k<=2?0:2,
      cinema&&k>2?[u[k-1],u[k],v[k],v[k-1]]:undefined)
  }
  for(const row of [arch[0],arch.at(-1)])face(row,trim)
  const segments=32
  const ring=(x,r)=>Array.from({length:segments},(_,j)=>point(x,r,j*2*PI/segments))
  let a=ring(.681,.34)
  face(a,trim,12)
  // The workshop wheel keeps the exact tyre and rubber bead. Two fewer
  // barrel / hub steps pay for the cast forks and their inset flanks.
  const alloy=customStreet?[
    [.947,.236,0x603520],[.954,.223,0xffdc95],[.951,.216,0x9e542d],
    [.862,.2,0x0c1520],[.881,.177,0x29313a],[.881,.099,0x2d353e],
    [.913,.075,0x1b2029],[.939,.069,0xbb7644],[.946,.033,0x2c2b31]
  ]:[
    [.948,.232,0x73899b],[.953,.221,0xe1e9ee],[.951,.21,0x526a80],
    [.934,.205,0x223546],[.862,.198,0x111923],[.881,.177,0x3c4851],
    [.881,.099,0x56606a],[.913,.075,0x223345],[.939,.069,0xc2d4db],
    [.942,.041,0x354455],[.947,.033,0x90acb5]
  ]
  for(const [x,r,tone] of [
    [.903,.345,0x10141b],[.933,.327,0x1a222b],[.942,.291,0x202933],
    [.94,.245,0x111920],...alloy
  ]){
    const b=ring(x,r)
    for(let j=0;j<segments;j++){
      const n=(j+1)%segments
      face([a[j],a[n],b[n],b[j]],tone,12)
    }
    a=b
  }
  face(a,trim,12)
  for(let k=0;k<6;k++){
    const t=k*PI/3
    if(customStreet)harborFork(face,point,t)
    else{
      const blade=(x,r,d,w)=>[[-1,.023],[-1,.006],[-.52,0],[.92,.007],[1,.025]]
        .map(([a,b])=>point(x-b,r,t+d+a*w))
      const bands=[blade(.937,.061,0,.39),blade(.954,.153,.098,.162),blade(.95,.218,.177,.216)]
      for(let j=1;j<bands.length;j++)for(let m=0;m<4;m++){
        const u=bands[j-1],v=bands[j]
        face([u[m],v[m],v[m+1],u[m+1]],[trim,0xdcebf0,0x8999a8,0x203146][m],12)
      }
    }
    for(const [x,r,c] of [[.945,.013,trim],[.949,.007,0xc3d1d7]])
      face(Array.from({length:6},(_,n)=>plus(point(x,.053,t+PI/6),
        [0,r*cos(n*PI/3),r*sin(n*PI/3)])),c,12)
  }
}

// A single cast spoke splits at a shared row of vertices. Each tine has
// a high polished ridge flanked by a bronze chamfer and two dark returns.
function harborFork(face,point,t){
  const bridge=(u,v,colors)=>{
    for(let k=0;k<colors.length;k++)
      face([u[k],v[k],v[k+1],u[k+1]],colors[k],12)
  }
  const dark=0x2a1b19,bronze=0xb6753d,light=0xffe5b5
  const stem=(x,r,a,w)=>[[-1,.023],[-1,.005],[-.5,0],[0,.005],[.5,0],[1,.005],[1,.023]]
    .map(([q,d])=>point(x-d,r,t+a+q*w))
  const fork=stem(.952,.137,.075,.196)
  bridge(stem(.94,.068,0,.328),fork,[dark,light,bronze,light,bronze,dark])
  const joint=point(.929,.137,t+.075)
  for(const hand of sides){
    const root=hand<0?[...fork.slice(0,4),joint]:[joint,...fork.slice(3)]
    const tip=[[-1,.022],[-1,.004],[0,0],[1,.004],[1,.022]]
      .map(([q,d])=>point(.954-d,.22,t+.245+hand*.191+q*(hand<0?.097:.065)))
    bridge(root,tip,[dark,light,bronze,dark])
  }
}

// A continuous light guide wraps the inner projector and sweeps out over
// three canted prisms. Match the path at both ends of the car. The rear
// guide and lenses use the existing brake material, including in the mirror.
function harborOptics(face,lens,surround,rear){
  const mode=rear?11:1,guide=rear?0xff2434:0xc5f5ff
  const edge=rear?0x701729:0x385378,core=rear?0xff6749:0xf5ffff
  const centre=.443,y=.737
  // Each station spans the guide's width. Shorter chords around the
  // high-curvature end keep the strip above the smoked backing.
  const arm=(side)=>[[.793,.043],[.765,.055],[.732,.062],[.69,.067],[.558,.072]]
    .map(([x,r])=>[x,y+side*r,0,side])
  const arc=Array.from({length:11},(_,j)=>{
    const a=PI*(.5+j/10)
    return [centre+.072*cos(a),y+.072*sin(a),cos(a),sin(a)]
  })
  const path=[...arm(1),...arc,...arm(-1).reverse()]
  const rows=path.map(([x,y,u,v])=>[[.004,.017],[0,.026],[-.017,.027],[-.023,.017]]
    .map(([w,d])=>lens(x+w*u,y+w*v,d)))
  for(let j=1;j<rows.length;j++){
    const a=rows[j-1],b=rows[j]
    for(let k=0;k<3;k++)
      face([a[k],b[k],b[k+1],a[k+1]],k===1?guide:edge,k===1?mode:0)
  }
  // Polished bezel, dark recess and raised centre lens.
  const optic=(r,d)=>Array.from({length:14},(_,k)=>
    lens(centre+r*cos(k*PI/7),y+r*sin(k*PI/7),d))
  const rings=[optic(.046,.017),optic(.04,.028),optic(.032,.025),optic(.021,.034)]
  surround(rings,[0x899fac,0x132235,rear?0xb52431:0x659dcc],[2,2,mode])
  face(rings.at(-1),core,mode)
  const low=color(rear?0xdc1527:0x468abc),high=color(rear?0xff6540:0xb6efff)
  for(const [x,h] of [[.518,.039],[.59,.036],[.66,.031]]){
    const blade=(inset,d)=>[lens(x+inset,y-h,d),lens(x+.045-inset,y-h,d),
      lens(x+.071-inset,y+h,d),lens(x+.026+inset,y+h,d)]
    const top=blade(.006,.026)
    surround([blade(0,.017),top],[edge],[0])
    face(top,[low,low,high,high],mode)
  }
  face([lens(.752,.712,.022),lens(.786,.716,.022),
    lens(.794,.757,.022),lens(.771,.764,.022)],rear?0xff391c:0xff9523,mode)
}

// Fold the lower inlets around the shoulders. Two octagonal returns,
// six backing triangles and three swept vanes reuse 44 triangles per side.
function harborInlet(face,i,trim,silver){
  const point=(x,y,d)=>[i*x,y,2.086-.099*(y-.33)-3.2*max(0,x-.677)**2+d]
  const rim=(f,d)=>[[.602,.344],[.632,.309],[.736,.314],[.836,.343],
    [.865,.505],[.733,.558],[.622,.565],[.595,.523]]
    .map(([x,y])=>point(.718+f*(x-.718),.437+f*(y-.437),d))
  const emit=(p,c,m)=>face(i>0?p:[p[0],...p.slice(1).reverse()],c,m)
  const base=rim(1,-.045),lip=rim(.94,.017),well=rim(.78,0)
  for(let j=0;j<8;j++){
    const n=(j+1)%8
    emit([base[j],base[n],lip[n],lip[j]],j>=2&&j<=4?silver:STEEL,2)
    emit([lip[j],lip[n],well[n],well[j]],j===3?STEEL:trim)
  }
  for(let j=0;j<3;j++)emit([well[j],well[j+1],well[6-j],well[7-j]],0x080f19)
  for(const y of [.365,.425,.485]){
    emit([point(.636,y,.026),point(.808,y+.018,.026),
      point(.81,y+.03,.029),point(.633,y+.023,.032)],silver,2)
  }
}

function harborEnds({face,beam,box},paint,trim,silver,cinema,customStreet){
  // Fit lamp covers to the shoulder and return the corners into each wing.
  const lamp=(rear,x,y,d=0)=>{
    const edge=max(0,abs(x)-.69)
    const z=rear?2.076-.102*(y-.69):2.046-.194*(y-.69)
    return [x,y,(rear?-1:1)*(z-.028*x*x-3.51*edge*edge+d)]
  }
  function surround(rows,colors,materials){
    for(let j=1;j<rows.length;j++){
      const a=rows[j-1],b=rows[j]
      for(let k=0;k<a.length;k++){
        const n=(k+1)%a.length
        face([a[k],a[n],b[n],b[k]],colors[j-1],materials[j-1])
      }
    }
  }
  for(const i of sides){
    for(const rear of [false,true]){
      const lens=(x,y,d)=>lamp(rear,i*x,y,d)
      const columns=[[.307,.714,.777],[.353,.658,.809],[.402,.644,.827],
        [.49,.643,.835],[.662,.646,.835],[.695,.647,.834],[.742,.65,.833],
        [.783,.661,.829],[.821,.679,.816],[.851,.699,.787]]
      const contour=[...columns.map(([x,y])=>[x,y]),...columns.map(([x,,y])=>[x,y]).reverse()]
      const line=(f,d)=>contour.map(([x,y])=>lens(.585+(x-.585)*f,.737+(y-.737)*f,d))
      const rows=[line(1.045,-.017),line(1,.009),line(.954,.016),line(.88,.013)]
      surround(rows,[trim,silver,trim],[0,2,0])
      // A split backing avoids long triangles cutting through curved lenses.
      const cap=rows.at(-1)
      for(let j=1;j<columns.length;j++)
        face([cap[j-1],cap[j],cap.at(-1-j),cap.at(-j)],rear?0x290f20:0x0e1c2b)
      if(customStreet)harborOptics(face,lens,surround,rear)
      else if(rear){
        for(const x of [.454,.638]){
          const circle=(r,d)=>Array.from({length:20},(_,k)=>
            lens(x+r*cos(k*PI/10),.738+r*sin(k*PI/10),d))
          const rings=[circle(.077,.016),circle(.071,.026),circle(.056,.029),circle(.048,.023)]
          surround(rings,[0x841c31,0xff2032,0xab1a29],[2,11,2])
          face(rings.at(-1),0x410e20)
          face(circle(.021,.028),0xff6750,11)
        }
        for(const x of [.757,.796])
          beam(lens(x,.698,.02),lens(x+.013,.785,.02),.023,.023,0xff3b2c,11)
      }else{
        const optic=(r,d)=>Array.from({length:18},(_,k)=>
          lens(.48+r*cos(k*PI/9),.734+r*sin(k*PI/9),d))
        const rings=[optic(.071,.016),optic(.061,.025),optic(.048,.022),optic(.033,.038)]
        surround(rings,[silver,0x1b2d43,0x9fdbff],[2,2,1])
        face(rings.at(-1),0xf3ffff,1)
        for(const y of [.706,.756]){
          beam(lens(.586,y,.024),lens(.703,y+.003,.024),.021,.019,0xc6f5ff,1)
          beam(lens(.703,y+.003,.024),lens(.782,y+.01,.024),.021,.019,0xc6f5ff,1)
        }
        beam(lens(.805,.696,.021),lens(.82,.781,.021),.019,.026,0xff9b30,1)
      }
    }
    // Lower bumper openings and a narrow swept splitter.
    if(cinema&&customStreet)harborInlet(face,i,trim,silver)
    else{
      const vent=(x,y,d=0)=>[i*x,y,2.091-.096*(y-.33)-2.28*(x-.647)**2+d]
      const ventEdge=t=>[vent(.62+.177*t,.332+.016*t),vent(.617+.155*t,.541-.009*t)]
      for(let j=0;j<4;j++){
        const a=ventEdge(j/4),b=ventEdge((j+1)/4)
        face([a[0],a[1],b[1],b[0]],trim)
      }
      for(const y of [.374,.427,.48])beam(vent(.645,y,.008),vent(.74,y,.008),.021,.012,STEEL)
    }
    beam([0,.23,2.108],[i*.731,.248,2.061],.047,.063,trim)
    beam([0,.252,2.105],[i*.737,.273,2.071],.018,.014,silver,2)
    // An upturned painted lip above the trunk shut line, no wing.
    if(!cinema)beam([0,.913,-2.011],[i*.688,.901,-1.999],.071,.038,paint,2)
    beam([0,.871,-2.048],[i*.683,.867,-2.029],.014,.009,trim)
    beam([i*.311,.616,-2.077],[i*.697,.609,-2.066],.019,.011,silver,2)
    beam([i*.697,.609,-2.066],[i*.624,.429,-2.097],.01,.011,trim)
    if(!cinema){
      box(i*.602,.368,-2.079,.243,.031,.025,0xb21a2d)
      box(i*.57,.229,-2.071,.235,.087,.071,silver,2)
      box(i*.57,.229,-2.111,.196,.061,.019,trim)
    }
  }
  // Bevel the perimeter of a low trapezoidal intake around recessed mesh.
  const intake=[[-.53,.328],[-.565,.367],[-.531,.543],[-.462,.601],[0,.616],
    [.462,.601],[.531,.543],[.565,.367],[.53,.328],[0,.309]]
  const frame=(f,z)=>intake.map(([x,y])=>[x*f,.454+(y-.454)*f,z-.042*x*x-.112*(y-.31)])
  const grille=[frame(1.086,2.066),frame(1.047,2.112),frame(1,2.115),frame(.957,2.103)]
  surround(grille,[trim,silver,trim],[0,2,0])
  face(grille.at(-1),trim,18)
  for(const y of [.382,.445,.508]){
    const z=2.109-.112*(y-.31)
    for(const i of sides)beam([0,y,z],[i*.495,y,z-.01],.013,.009,STEEL)
  }
  // Asymmetric sail inset with a narrow gold keel, facing the viewer.
  for(const rear of [false,true]){
    const badge=(x,y,d=.018)=>lamp(rear,rear?x:-x,y,d)
    const rim=(r,d)=>Array.from({length:20},(_,j)=>badge(r*cos(j*PI/10),.739+r*sin(j*PI/10),d))
    const crest=[rim(.078,-.008),rim(.074,.008),rim(.067,.011)]
    surround(crest,[trim,silver],[0,2])
    face(crest.at(-1),0x0d2532)
    face([badge(-.042,.729),badge(.01,.791),badge(.007,.729)],IVORY,2)
    face([badge(.016,.729),badge(.018,.769),badge(.044,.729)],0x57dbd4,2)
    face([badge(-.045,.72),badge(.045,.72),badge(.026,.706),badge(-.026,.706)],GOLD)
  }
  if(!cinema)box(0,.232,-2.046,1.543,.117,.093,trim)
  if(!cinema)for(const x of [-.251,-.084,.084,.251])box(x,.21,-2.068,.018,.111,.112,STEEL)
  box(0,.535,-2.087,.577,.168,.031,trim)
  box(0,.535,-2.106,.544,.142,.014,IVORY)
  const letters=['101 010 110 110 111 110','101 101 101 101 101 101','111 111 110 110 101 110',
    '101 101 101 101 101 101','101 101 101 110 111 101']
  for(let j=0;j<5;j++)for(let k=0;k<23;k++)if(letters[j][k]==='1'){
    const x=(k-11)*.021,y=.535+(2-j)*.022,z=-2.118
    face([[x-.01,y-.011,z],[x-.01,y+.011,z],[x+.01,y+.011,z],[x+.01,y-.011,z]],NAVY)
  }
}
// Short crossed translucent jets are centred at the two cinematic rolled
// exhaust outlets (±.564, .247, -2.125). No geometry is added to the car
// collision hull. One mesh for both models; the Scout sculpt leaves this
// lower rear region unchanged.
function exhaustMesh(){
  const s=mesh();
  for(const i of sides)for(let k=0;k<3;k++){
    const angle=PI*k/3, dx=cos(angle),dy=sin(angle);
    const stations=[[0,.041],[.16,.068],[.43,.080],[.80,.049],[1,.006]];
    const point=(j,side)=>{
      const [t,width]=stations[j];
      return [i*.564+side*dx*width,.247+side*dy*width,-2.121-.80*t];
    };
    const uv=(j,side)=>[stations[j][0],side<0?0:1,i<0?0:1];
    for(let j=1;j<stations.length;j++)s.face(
      [point(j-1,-1),point(j-1,1),point(j,1),point(j,-1)],
      [uv(j-1,-1),uv(j-1,1),uv(j,1),uv(j,-1)],33);
  }
  return s;
}
function marker(s) {
  const gold=0xffcd67
  for(const i of sides) {
    s.box(i*1.4,1.7,0,.14,3.4,.14,gold,13)
    for(let j=0;j<2;j++)s.beam([0,3.75+j*.55,0],[i*.99,4.37+j*.55,0],.19,.17,gold,13)
  }
  for(let j=0;j<96;j++){
    const point=(i,r)=>[cos(i*PI/48)*r,.048,sin(i*PI/48)*r]
    s.face([point(j,1),point(j+1,1),point(j+1,.955),point(j,.955)],gold,14)
  }
}
// Career contacts share a single static buffer. A dashed nine-metre
// perimeter marks the stop area. The floating envelope is a map cue,
// with no post, collision shape or reflected geometry on the roadway.
function contactMesh(){
  const m=mesh(),ranges=[]
  function end(){
    const start=ranges.at(-1)?.end||0,end=m.data.length/10
    ranges.push({start,end,count:end-start})
  }
  for(let j=0;j<32;j++){
    const point=(i,r)=>[sin(i*PI/16)*r,.054,cos(i*PI/16)*r]
    const radius=j%4===0?8.68:8.85
    m.face([point(j-.36,9),point(j+.36,9),point(j+.36,radius),point(j-.36,radius)],AQUA,13)
  }
  end()
  // Keep all vertices above the material's distance-scaling pivot.
  // Tile each colour into the same plane so even a 16-bit depth buffer
  // can resolve the envelope flap and the two white pin brackets.
  const panel=(points,c=AQUA)=>m.face(points.map(([x,y])=>[x,4.4+y,0]),c,13)
  for(const eligible of [false,true])for(const pinned of [false,true]){
    panel([[-.82,.36],[.82,.36],[.82,.47],[.65,.64],[-.65,.64],[-.82,.47]])
    panel([[-.82,-.36],[.82,-.36],[.82,-.46],[.65,-.59],[-.65,-.59],[-.82,-.46]])
    panel([[-.27,-.59],[0,-.86],[.27,-.59]],eligible?0xffffff:AQUA)
    panel([[-.54,.36],[0,0],[.54,.36]],NAVY)
    for(const side of sides){
      const half=(points,c)=>panel(points.map(([x,y])=>[side*x,y]),c)
      half([[.54,-.36],[.82,-.36],[.82,.36],[.54,.36]])
      half([[0,0],[.54,.36],[.54,.19],[0,-.17]])
      half([[0,-.17],[.54,.19],[.54,-.36],[0,-.36]],NAVY)
      if(pinned)half([[.92,.37],[1.04,.23],[1.04,-.23],[.92,-.37]],0xffffff)
    }
    end()
  }
  return {data:new Float32Array(m.data),ranges}
}
// A closed practice bay, local +Z pointing toward its stopping line.
// Keep the asphalt open. Wider corner feet and a broken entry sill distinguish
// the two ends even after the vehicle covers the pavement arrow.
function parkingMarker(s,w,d,ink) {
  const y=.052, white=0xfff9df
  const stripe=(x,z,width,length,c=ink)=>s.floorRect(x,y,z,width,length,c,13)
  for(const i of sides){
    stripe(i*w,0,.12,2*d-1.7)
    for(const j of sides){
      stripe(i*w,j*(d-.37),.24,.96)
      stripe(i*(w-.45),j*d,.66,.22)
      // Suspended light bars sit outside the painted corners, with a tall
      // pair at the stop end. No collision posts in the driving surface.
      const h=j>0?1.22:.34
      s.box(i*(w+.14),.13+h/2,j*d,.14,h,.14,ink,13)
      s.box(i*(w+.14),.22+h,j*d,.14,.09,.14,white,13)
    }
  }
  const span=w-.78
  stripe(0,d,2*span,.14)
  for(let i=-1;i<=1;i++)stripe(i*span*.66,-d,.4*span,.12)
  stripe(0,-.13*d,.22*w,.72*d)
  s.face([[-.5*w,y,.23*d],[0,y,.65*d],[.5*w,y,.23*d]],ink,13)
  // The existing marker material scales uniformly above 3.5 m at range.
  // A compact cut-corner parking sign stays legible on the long approaches.
  const sign=(points,z,c)=>s.face(points.map(([x,y])=>[x,y,z]),c,13)
  sign([[-.73,3.81],[-.58,3.66],[.58,3.66],[.73,3.81],
    [.73,4.97],[.58,5.12],[-.58,5.12],[-.73,4.97]],d,ink)
  const bar=(l,b,r,t)=>sign([[l,b],[l,t],[r,t],[r,b]],d-.025,NAVY)
  bar(-.34,3.92,-.14,4.86)
  bar(-.14,4.68,.22,4.86)
  bar(-.14,4.24,.22,4.42)
  sign([[.18,4.24],[.35,4.38],[.35,4.72],[.18,4.86]],d-.025,NAVY)
}
// Rasterize a static sun-occlusion mask once. The projection follows the
// shader light direction and only receives on flat ground, never on vehicles.
function shadowAtlas() {
  const data=new Uint8Array(1536*1024)
  const raster=v=>{
    for(let i=0;i<v.length;i+=30){
      const a=[]
      for(let j=i;j<i+30;j+=10)a.push([2*(v[j]+50-v[j+1]*1.25),2*(v[j+2]+50-v[j+1]*.965)])
      a.sort((p,q)=>p[1]-q[1])
      const along=(p,q,y)=>p[0]+(q[0]-p[0])*(y-p[1])/(q[1]-p[1])
      for(let y=max(0,ceil(a[0][1]));y<min(1024,a[2][1]);y++){
        const x=along(a[0],a[2],y)
        const u=y<a[1][1]?along(a[0],a[1],y):along(a[1],a[2],y)
        const lo=max(0,floor(min(x,u))),hi=min(1536,ceil(max(x,u)))
        if(lo<hi)data.fill(255,y*1536+lo,y*1536+hi)
      }
    }
  }
  return {data,raster}
}
const VERTEX=`
precision highp float;
attribute vec3 position, normal, tint;
attribute float kind;
uniform vec4 camera, lens, vehicle, object, mode;
uniform vec2 facing, axle;
varying vec3 P,N,C;
varying float material;
varying vec4 wheel;
void main(){
  vec3 p=position;
  // Rigid panels carry their model coordinates in the existing varying.
  // Wheels overwrite it below with the rotating hub profile.
  C=tint;material=kind;wheel=vec4(position,0.);
  if(mode.x>1.5){gl_Position=vec4(p.xy,.99999,1.);N=P=p;return;}
  N=normal;
  if(kind==12.){
    vec2 hub=vec2(.345,p.z>0.?1.279:-1.275);
    float a=mode.y;
    mat2 spin=mat2(cos(a),sin(a),-sin(a),cos(a));
    wheel=vec4(p.yz-hub,abs(p.x),(spin*(p.yz-hub)).y);
    p.yz=spin*(p.yz-hub)+hub;
    N.yz=spin*N.yz;
    if(hub.y>0.){
      vec2 pivot=vec2(sign(p.x)*.81,hub.y);
      mat2 turn=mat2(axle.y,-axle.x,axle.x,axle.y);
      p.xz=turn*(p.xz-pivot)+pivot;
      N.xz=turn*N.xz;
    }
  }
  mat2 R=mat2(object.w,-object.z,object.z,object.w);
  if(kind==14.)p.xz*=mode.y;
  if(kind==13. && p.y>3.5){
    float scale=max(1.,length(object.xy-vehicle.xy)/53.);
    p.x*=scale;p.y=3.5+(p.y-3.5)*scale;
  }
  p.xz=R*p.xz+object.xy;
  N.xz=R*N.xz;
  P=p;
  if(mode.x>.5)p.y=-p.y;
  p-=camera.xyz;
  p.xz=mat2(facing.y,facing.x,-facing.x,facing.y)*p.xz;
  p.yz=mat2(lens.w,-lens.z,lens.z,lens.w)*p.yz;
  // Near 0.65 m, far 800 m. Preserve storefront depth on 16-bit buffers.
  gl_Position=vec4(p.x*lens.x,p.y*lens.y,p.z*1.00162632-1.30105711,p.z);
  if(kind==8.)gl_Position.z+=.000002*p.z;
  if(kind==4.)gl_Position.z-=.000007*p.z;
  if(kind==9.)gl_Position.z-=.000002*p.z;
}`
const FRAGMENT=`
precision highp float;
uniform vec4 camera, lens, vehicle, mode, env;
uniform vec4 livery, rivalInfo, rivalPos[3];
uniform vec2 facing, axle;
uniform vec3 lamps[6];
uniform sampler2D noiseTex,reflection,shadows,pavement;
varying vec3 P,N,C;
varying float material;
varying vec4 wheel;
float noise2(vec2 p){return texture2D(noiseTex,p/128.).x;}
float hash(vec2 p){return fract(sin(dot(p,vec2(13.13,83.71)))*14751.3);}
float sq(float a){return a*a;}
// Project two rounded body sections along the same sun ray as shadowAtlas.
// A box swept along a segment has three separating axes in the ground plane.
float sweptBox(vec2 p,vec2 size,vec2 ray,float halfHeight){
  vec2 side=vec2(-ray.y,ray.x)*.633; // reciprocal length of the atlas ray
  vec2 d=abs(p)-size-abs(ray)*halfHeight;
  float box=length(max(d,vec2(0.)))+min(0.,max(d.x,d.y));
  return max(box,abs(dot(p,side))-dot(size,abs(side)));
}
vec3 carShade(vec2 q,vec2 yaw,vec2 steer,float footprint,float daylight){
  vec2 a=abs(q);
  if(a.x>3.5 || a.y>4.6)return vec3(1.);
  vec2 body=max(a-vec2(.68,1.74),vec2(0.));
  float under=1.-smoothstep(.03,.6,length(body));
  // Fold at the vehicle centre to find the nearest hub. Unrotate only the
  // front patch. Tyre load stays on the road as the tread rotates.
  vec2 tread=q-vec2(sign(q.x)*.81,q.y>0.?1.279:-1.275);
  if(q.y>0.)tread=mat2(steer.y,steer.x,-steer.x,steer.y)*tread;
  vec2 gap=max(abs(tread)-vec2(.105,.074),vec2(0.));
  float contact=1.-smoothstep(.005,.195+.4*min(.18,footprint),length(gap));
  float occlusion=(1.-.71*under)*(1.-.85*contact);
  if(daylight<=0.)return vec3(occlusion);
  vec2 ray=mat2(yaw.y,yaw.x,-yaw.x,yaw.y)*vec2(1.25,.965);
  float lower=sweptBox(q+ray*.535,vec2(.64,1.78),ray,.315)-.26;
  float cabin=sweptBox(q+ray*1.14+vec2(0.,.42),vec2(.42,.81),ray,.30)-.26;
  // Round the join between bonnet and windscreen.
  float edge=min(lower,cabin)-.125*sq(max(0.,1.-2.*abs(lower-cabin)));
  float blur=.062+min(.21,footprint);
  float silhouette=1.-smoothstep(-blur,blur,edge);
  return occlusion*(1.-vec3(.42,.31,.18)*silhouette*daylight);
}
void main(){
  float M=floor(material+.5);float night=env.z, wet=env.w, t=camera.w;
  vec3 horizon=mix(vec3(.99,.856,.715),vec3(.148,.21,.33),night);
  vec3 top=mix(vec3(.16,.56,.87),vec3(.022,.033,.114),night);
  // Overcast daylight uses one cool horizon for air, glass and paint.
  if(wet>.5 && night<.5){
    horizon=vec3(.793,.815,.835);
    top=vec3(.239,.424,.594);
  }
  vec3 sun=normalize(vec3(.69,.55,.53));
  vec2 uv=gl_FragCoord.xy/env.xy;
  if(mode.x>2.5){
    // Use the same wind angle and streak proportions as the 16:9 view.
    // At small render heights, spread each thin trail over at least a
    // pixel on either side, conserving its integrated brightness.
    float stretch=(env.x/env.y)*(9./16.);
    vec2 rain=vec2(uv.x*stretch-uv.y*.093,uv.y)*vec2(119.,4.);
    float radius=max(1./11.,(119.*9./16.)/env.y);
    float streak=max(0.,1.-abs(fract(rain.x)-.5)/radius)/(11.*radius);
    rain.y+=t*(4.+hash(vec2(floor(rain.x),1.))*3.);
    float amt=step(.75,hash(floor(rain))) * streak * max(0.,1.-fract(rain.y)*5.);
    gl_FragColor=vec4(.84,.93,1.,amt*.36);return;
  }
  if(mode.x>1.5){
    vec3 ray=normalize(vec3((uv*2.-1.)/lens.xy,1.));
    ray.yz=mat2(lens.w,lens.z,-lens.z,lens.w)*ray.yz;
    ray.xz=mat2(facing.y,-facing.x,facing.x,facing.y)*ray.xz;
    vec3 sky=mix(horizon,top,smoothstep(-.06,.34,ray.y));
    // Broad coastal cloud banks and a fine independent high layer. Wind
    // advects both in world coordinates; repeating texture phases wrap at
    // the simulation clock's 4096 s boundary with no visible jump.
    float above=smoothstep(-.018,.11,ray.y);
    vec2 clouds=ray.xz/(.12+max(0.,ray.y));
    vec2 wind=t*vec2(.03125,-.03125);
    float bank=.66*noise2(clouds*1.7+wind)+.34*noise2(clouds*4.8+wind*2.);
    float vapor=.72*bank+.28*noise2(clouds*11.2+wind*3.);
    float cover=smoothstep(.38-.14*wet,.71-.06*wet,vapor)*above;
    float rim=smoothstep(.41,.65,vapor)*(1.-smoothstep(.66,.83,bank));
    float glare=max(0.,dot(ray,sun));
    vec3 cloudColor=mix(vec3(.49,.64,.76),vec3(.95,.95,.91),clamp(.24+.69*bank+.22*glare,0.,1.));
    cloudColor=mix(cloudColor,vec3(.40,.46,.56)+vec3(.14)*bank,wet);
    cloudColor=mix(cloudColor,vec3(.10,.15,.25)+vec3(.065,.075,.092)*bank,night);
    sky=mix(sky,cloudColor,cover*(.83+.14*wet));
    sky+=vec3(.12,.10,.065)*rim*cover*glare*(1.-night)*(1.-wet);
    // Sparse world-locked stars, not screen-space dots. Fade behind clouds
    // and in bad weather. A resolution-scaled disc suppresses hot pixels.
    if(night>.5 && wet<.5 && ray.y>.11){
      vec2 starUV=vec2(atan(ray.x,ray.z),asin(clamp(ray.y,-1.,1.)))*87.;
      vec2 c=floor(starUV),j=fract(starUV)-.5;
      float seed=hash(c);
      vec2 center=vec2(hash(c+vec2(13.,7.)),hash(c+vec2(3.,21.)))-.5;
      float r=clamp(87./max(1.,env.y*lens.y)*1.2,.07,.20);
      float star=(1.-smoothstep(r*.35,r,length(j-center*.66)))*step(.986,seed);
      sky+=vec3(.61,.76,1.)*star*(.18+.38*hash(c+vec2(19.,2.)))*(1.-cover)*above;
      vec3 moon=normalize(vec3(-.66,.41,.61));
      float moonDot=max(0.,dot(ray,moon));
      float moonDisc=smoothstep(.99979,.99994,moonDot);
      sky+=vec3(.66,.76,.91)*(.12*pow(moonDot,96.)+.66*moonDisc)*(1.-cover*.92);
    }
    sky+=vec3(1.,.73,.45)*(.5*pow(glare,15.)+pow(glare,128.))*(1.-night)*(1.-.88*wet);
    gl_FragColor=vec4(sky,1.);return;
  }
  // Rear tire effects are world-space geometry with UV and opacity in C.
  // Early exit: do not run expensive city lighting for translucent plumes.
  if(M==30. || M==32.){
    vec2 q=C.xy*2.-1.;
    float cloud=noise2(P.xz*5.2+vec2(P.y*3.1,P.y*6.4))*.65
      +noise2(P.xz*12.3+P.y*vec2(5.,-4.))*.35;
    float silhouette=(1.-smoothstep(.24,1.,length(q)+(cloud-.5)*.35))
      *(1.-smoothstep(.76,1.,max(abs(q.x),abs(q.y))));
    float alpha=clamp(C.z*silhouette*(.64+.48*cloud),0.,.85);
    vec3 vapor=M==32.?mix(vec3(.73,.62,.48),vec3(.39,.31,.23),night)
      :mix(vec3(.84,.87,.89),vec3(.52,.65,.77),night);
    vapor*=.86+.22*cloud;
    gl_FragColor=vec4(vapor,alpha*(1.-.21*wet));return;
  }
  if(M==31.){
    float strip=1.-smoothstep(.53,.99,abs(C.x*2.-1.));
    float grain=.62+.38*noise2(P.xz*31.);
    vec3 rubber=mix(vec3(.052,.056,.061),vec3(.016,.022,.029),night);
    gl_FragColor=vec4(rubber,C.z*strip*grain*(1.-.36*wet));return;
  }
  // The vehicle's wet mirror uses a virtual eye below the road.
  // Use the same virtual eye for reflected buildings and the vehicle.
  bool mirrorCar=mode.x>1.1 && mode.x<1.5;
  vec3 eye=vec3(camera.x,mode.x>.5?-camera.y:camera.y,camera.z)-P;
  vec3 n=normalize(N);
  float dist=length(eye);eye/=dist;
  if(dot(eye,n)<0.)n=-n;
  vec2 driver=mat2(vehicle.w,vehicle.z,-vehicle.z,vehicle.w)*(P.xz-vehicle.xy);
  if((mode.x==0. || mirrorCar) && M==2. && abs(driver.x)>.61 && length(vec2(abs(driver.y)-1.277,P.y-.345))<.385)discard;
  bool scoutPaint=M==2. && C.r>.65 && C.r>2.*C.g && (mode.x==0. || mirrorCar);
  vec3 base=C;
  if(scoutPaint && livery.w>.5){
    // Distinct base coat and subtle satin stripe on the hood/spoiler,
    // measured in model space so the stripe follows the car through turns.
    float stripe=(1.-smoothstep(.105,.127,abs(wheel.x)))*smoothstep(.4,.8,abs(n.y));
    float accent=smoothstep(.17,.24,abs(wheel.x))*(1.-smoothstep(.27,.30,abs(wheel.x)))*smoothstep(.4,.8,abs(n.y));
    base=mix(livery.rgb,vec3(.075,.105,.135),.68*stripe+.32*accent);
  }
  vec2 wall=vec2(abs(n.x)>.5?P.z:P.x,P.y);
  float emit=0.;
  if(M==5. && abs(n.y)<.3 && P.y>5.) {
    // Separate office floors, paired hotel windows and narrow residential bays.
    float block=floor((abs(n.x)>.5?P.x:P.z)*.17+.13);
    // Towers carry a stable glazing family across all setbacks and sides.
    float family=floor((material-5.)*16.+.5);
    float style=family>.5?family-1.:mod(block,3.);
    vec2 tile=wall/vec2(style<.5?2.18:style<1.5?3.36:2.72,3.35);
    vec2 cell=fract(tile);
    float lit=hash(floor(tile)+vec2(block,block*.37));
    if(family==1. && mod(floor(tile.y),4.)==0.)lit*=.54;
    float v=cell.y;
    base*=.73+.19*step(.15,v);
    // Recessed lintels and warm office ceiling strips vary by floor.
    if(v>.18 && v<.97 && cell.x>.05 && night>.5 && lit>.36){
      float soffit=1.-smoothstep(.02,.055,abs(v-.875));
      float tube=soffit*smoothstep(.12,.23,cell.x)*(1.-smoothstep(.76,.9,cell.x));
      emit+=tube*.57;
    }
    // Horizontal stone courses and inset bronze reveals between stories.
    if(v<.18 && dist<74.){
      float joint=abs(fract(tile.x*2.+.5*mod(floor(tile.y),2.))-.5);
      float nearWall=1.-smoothstep(32.,74.,dist);
      base*=1.-nearWall*(.4*smoothstep(.47,.50,joint)+.29*(1.-smoothstep(.02,.09,v)));
      base+=vec3(.19,.13,.078)*nearWall*smoothstep(.13,.165,v);
    }
    if(cell.x>.05 && v>.18 && v<.97){
      float depth=(abs(n.x)>.5?eye.z:eye.x)/max(.28,dot(n,eye));
      float u=fract(cell.x-.17*depth);
      float blindTop=.98-.69*fract(lit*5.73);
      float blinds=smoothstep(blindTop-.025,blindTop+.025,v);
      float shade=step(.57,hash(floor(tile)+vec2(31.,17.)));
      float closeDetail=1.-smoothstep(.025,.19,2.*dist/max(1.,env.y*lens.y*abs(dot(n,eye))));
      float slats=.5+.5*cos(v*105.);
      float frame=step(.018,abs(cell.x-.52))*step(.014,abs(v-.81));
      float skyBand=smoothstep(.05,.73,reflect(-eye,n).y);
      base=mix(vec3(.055,.12,.17),vec3(.58,.78,.91),skyBand*.72+lit*.22);
      base+=vec3(.065)*step(.78,u);
      base=mix(base,vec3(.45,.49,.49)*(.74+.21*mix(.5,slats,closeDetail)),shade*blinds*.53);
      base*=.94+.12*hash(floor(tile)+vec2(9.,31.));
      if(lit>.62 && night>.5){
        base=lit>.78?vec3(1.,.73,.41):vec3(.52,.84,1.);
        base*=.43+.29*step(.23,u)+.22*step(.71,v)-.25*blinds;
        emit=.84;
      }
      if(family==1.)base*=vec3(.68,1.07,1.06);
      if(family==2.)base*=vec3(1.16,.95,.79);
      if(family==3.)base*=vec3(1.09,.89,.94);
      float reveal=smoothstep(.05,.13,cell.x)*(1.-smoothstep(.91,1.,cell.x));
      float sill=smoothstep(.18,.23,v)*(1.-smoothstep(.89,.97,v));
      float curtain=smoothstep(.1,.13,u)*(1.-smoothstep(.73,.79,u));
      base*=mix(.37,1.,reveal*sill)*mix(.23,1.,frame);
      if(style>1.5)base*=.68+.32*curtain;
      if(style<.5 && lit>.52)base+=vec3(.12,.085,.054)*(1.-smoothstep(.01,.047,abs(v-.74)));
      // Opposite skyline and recessed workspaces seen through the curtain wall.
      vec3 bounce=reflect(-eye,n);
      float paneAz=dot(bounce.xz,vec2(7.,9.))+.09*wall.x;
      float skyline=.12+.34*hash(vec2(floor(paneAz),block));
      float visibleSky=smoothstep(skyline-.024,skyline+.024,bounce.y);
      if(night<.5){
        base+=vec3(.16,.24,.31)*visibleSky*frame*sill;
        base+=vec3(.086,.1,.11)*smoothstep(.2,.92,v);
      }else if(lit>.62){
        float desk=(1.-smoothstep(.025,.052,abs(v-.434)))*step(.21,u);
        float screen=(1.-smoothstep(.089,.117,abs(u-.59)))*(1.-smoothstep(.061,.077,abs(v-.525)));
        base*=1.-.76*max(screen,desk);
        base+=vec3(.27,.19,.115)*frame*exp(-sq((v-.768)*29.));
      }else{
        base+=vec3(.029,.076,.108)*frame*(1.-visibleSky);
        emit+=.24*frame;
      }
    }
  }
  if(M==23.){
    // Faded woven canvas: fabric grain stays fixed to the awning.
    vec2 fabricUV=vec2(abs(n.x)>.5?P.z:P.x,P.y);
    float fp=2.*dist/max(1.,env.y*lens.y*abs(dot(n,eye)));
    float weave=noise2(fabricUV*22.)-.5;
    float seam=exp(-sq((P.y-3.28)*30.));
    base*=.86+.12*noise2(fabricUV*1.8)+.19*weave*(1.-smoothstep(.025,.12,fp));
    base+=vec3(.09,.08,.055)*seam;
  }
  if(M==5. && P.y<5. && abs(n.y)<.3){
    // Exposed plaster at ground level, with fine masonry joints only
    // near the camera. Shop glazing and metal frames remain separate.
    float fp=2.*dist/max(1.,env.y*lens.y*abs(dot(n,eye)));
    float detail=1.-smoothstep(.04,.22,fp);
    vec2 brick=wall/vec2(.62,.29);
    brick.x+=.5*mod(floor(brick.y),2.);
    vec2 edge=abs(fract(brick)-.5);
    float mortar=max(smoothstep(.46,.49,edge.x),smoothstep(.44,.49,edge.y));
    base*=.87+.20*noise2(wall*.9)+detail*.11*(noise2(wall*22.)-.5);
    base*=1.-detail*.19*mortar;
  }
  if(M==20. || M==21. || M==22.){
    float fp=2.*dist/max(1.,env.y*lens.y*abs(dot(n,eye)));
    float nearDetail=1.-smoothstep(.035,.22,fp);
    if(M==20.){
      // Palm bark has alternating broad ring scars and longitudinal grain.
      float fiber=noise2(wall*vec2(17.,3.));
      float ring=abs(fract(P.y*6.7+.11*sin(wall.x*12.))-.5);
      base*=.82+.23*fiber-nearDetail*.28*smoothstep(.34,.49,ring);
    }else if(M==21.){
      // Light filtering through folded waxy leaves, with broad tonal variation.
      base*=.88+.23*noise2(P.xz*2.1)+.12*max(0.,dot(n,sun));
    }else{
      // Fine aggregate and larger mineral staining in concrete/limestone.
      float grit=noise2(wall*24.);
      float clouds=noise2(wall*.69);
      base*=.81+.24*clouds+nearDetail*(grit-.5)*.21;
      if(abs(n.y)<.3){
        float course=abs(fract(wall.y*.66)-.5);
        float joint=abs(fract(wall.x*.42+.5*mod(floor(wall.y*.66),2.))-.5);
        float line=max(smoothstep(.47,.496,course),smoothstep(.48,.499,joint));
        base*=1.-.24*line*nearDetail;
        base*=.78+.22*smoothstep(.1,1.4,P.y);
      }
    }
  }
  if(M==7.){
    // Ribbed galvanized steel, filtered against projected pixel size.
    // The old sharp periodic edge produced false arcs on receding walls.
    float fp=2.*dist/max(1.,env.y*lens.y*abs(dot(n,eye)));
    float ribs=.5+.5*cos(wall.x*18.22124);
    float detail=1.-smoothstep(.042,.21,fp);
    float corrosion=(1.-smoothstep(.2,4.2,P.y))*(.12+.16*noise2(wall*.93));
    float panel=1.-smoothstep(.012,.048,abs(fract(wall.x*.415)-.5));
    base*=.84+.16*mix(.5,ribs,detail)-corrosion-.07*panel*detail;
    base+=vec3(.074,.061,.05)*corrosion;
  }
  if(M==10.){
    // Horizontal shutter slats, weathered lower edge and soft steel highlights.
    // The groove contrast fades as each slat becomes a fraction of a pixel.
    float fp=2.*dist/max(1.,env.y*lens.y*abs(dot(n,eye)));
    float slat=fract(wall.y*5.4);
    float groove=1.-smoothstep(.06,.16,abs(slat-.09));
    float lip=1.-smoothstep(.07,.18,abs(slat-.29));
    float fine=1.-smoothstep(.025,.18,fp);
    float streak=.5+.5*sin(wall.x*2.9+.8*sin(wall.x*1.37));
    float grime=(1.-smoothstep(.3,1.7,wall.y))*(.13+.18*streak);
    base*=1.-fine*.36*groove-grime;
    base+=vec3(.09,.105,.12)*fine*lip;
  }
  if(M==19.){
    float stripe=1.-smoothstep(.46,.54,fract(wall.y*2.6+wall.x*2.6));
    float fp=2.*dist/max(1.,env.y*lens.y*abs(dot(n,eye)));
    base=mix(base,vec3(.09,.105,.12),mix(stripe,.5,smoothstep(.04,.23,fp)));
  }
  vec3 light=mix(vec3(.61,.69,.79)+vec3(.57,.48,.38)*max(0.,dot(n,sun)),
                 vec3(.25,.35,.53)+.17*max(0.,dot(n,sun)),night);
  vec3 col=base*light;
  if(M==1. || M==13. || M==14.)emit=1.;
  if(M==17.)emit=.38+.52*night;
  if(M==15.){
    // Two layers behind the glass, shifted by the viewing direction.
    float side=abs(n.x)>.5?eye.z:eye.x;
    float incidence=max(.25,dot(eye,n));
    float u=wall.x-side*.46/incidence;
    float v=P.y-eye.y*.46/incidence;
    // Fractional material stores a fixed bay style. Only props shift behind glass.
    float bay=floor((material-15.)*16.+.5);
    float detail=1.-smoothstep(.065,.29,2.*dist/(env.y*lens.y*incidence));
    float ceiling=1.-smoothstep(.07,.17,abs(v-2.63));
    float slats=1.-smoothstep(.045,.13,abs(fract((wall.x-side*.18/incidence)*1.38)-.5));
    float counter=1.-smoothstep(.25,.29,abs(v-.84));
    float back=wall.x-side*.97/incidence;
    float panel=1.-smoothstep(.27,.32,abs(fract(back*.57)-.5));
    float decor;
    if(bay<1.5){
      float shelf=1.-smoothstep(.035,.11,abs(fract(v*(1.32+.29*bay))-.5));
      decor=.29*shelf*smoothstep(.6,.75,v)+.21*counter+.12*panel;
    }else if(bay<2.5){
      decor=.58*panel*(1.-smoothstep(.54,.61,abs(v-1.72)))+.12*counter;
    }else{
      float lamp=abs(fract(u*.53)-.5);
      decor=.78*(1.-smoothstep(.07,.14,lamp))*(1.-smoothstep(.09,.18,abs(v-2.16)))+.27*counter;
    }
    float glow=(.23+.025*bay+.33*ceiling+mix(.16,decor,detail))
               *(1.-mix(.10,slats*(bay==4.?.73:.48),detail));
    col=mix(vec3(.035,.064,.117),C*glow,.47+.48*night);
    col+=horizon*(.09+.29*sq(1.-incidence));
    // Suspended glass pendants behind the shopfront, with light on the counter.
    if(detail>.01 && bay<3.){
      float dx=abs(fract(u*.46)-.5)*2.174;
      float level=2.13+.16*bay;
      float dy=v-level;
      float cord=(1.-smoothstep(.011,.033,dx))*smoothstep(.07,.14,dy);
      float globe=1.-smoothstep(.118,.153,length(vec2(dx,dy)));
      vec3 bulb=mix(vec3(1.,.61,.22),vec3(.56,.87,1.),step(1.5,bay));
      float spill=exp(-sq(dx*2.)-sq((v-.99)*7.));
      col*=1.-.84*cord*detail;
      col+=detail*bulb*(.64+.52*night)*(globe+.39*exp(-11.*(dx*dx+dy*dy))+.25*spill);
    }
    // Brass display plinths and pairs of silhouetted pots in warm windows.
    if(bay<2. && detail>.01){
      vec2 q=vec2(fract(back*.68)-.5,v-1.11);
      float pot=(1.-smoothstep(.09,.112,abs(q.x)-.09*q.y))*(1.-smoothstep(.13,.16,abs(q.y)));
      float foliage=1.-smoothstep(.92,1.08,length(vec2(q.x*6.,(q.y-.31)*4.6)));
      col=mix(col,mix(vec3(.54,.26,.105),vec3(.06,.24,.16),foliage),detail*max(pot,foliage));
      col+=vec3(.54,.29,.08)*detail*exp(-sq((v-.94)*26.));
    }
    // Soft overhead pools broken by the framing of each display.
    float cone=1.-smoothstep(.05,.46,abs(fract(wall.x*.33)-.5)*(.66+.38*P.y));
    col+=C*night*.26*cone*smoothstep(.3,2.55,P.y);
    col*=.67+.33*smoothstep(.31,1.09,P.y);
    if(P.y>3.05)col*=.36;
  }
  if(M==18.){
    vec2 q=vec2(driver.x*15.,P.y*24.);
    vec2 d=abs(fract(vec2(q.x+q.y,q.x-q.y))-.5);
    float wire=1.-smoothstep(.058,.15,min(d.x,d.y));
    float fade=1.-smoothstep(6.,15.,dist);
    col=mix(vec3(.028,.042,.061),vec3(.17,.21,.25),mix(.24,wire,fade)*(.94-.32*night));
  }
  if(M==11.)emit=.89+.65*mode.z;
  float opacity=1.;
  if(M==2.||M==6.||M==16.){
    float edge=pow(clamp(1.-dot(n,eye),0.,1.),3.);
    vec3 ref=reflect(-eye,n);
    bool scoutSurface=mode.x==0. || mirrorCar;
    // Pixel angle in the current pass, including the smaller wet mirror.
    float pixelAngle=2./(env.y*lens.y);
    float footprint=dist*pixelAngle/max(.12,dot(n,eye));
    if(scoutSurface)driver=wheel.xz;
    // Gentle door crown and hood camber. Stay inside the original silhouette.
    if(M==2. && scoutSurface){
      vec2 lateral=vec2(vehicle.w,-vehicle.z);
      vec3 bend=vec3(lateral.x,0.,lateral.y)*driver.x*n.y*.095;
      float shoulder=smoothstep(.52,.84,P.y);
      bend.y=((P.y-.61)*.55+.19*shoulder-.09*exp(-sq((P.y-.59)*15.)))*(1.-abs(n.y));
      // Blend the door and shoulder normals through the horizontal ring seam.
      float door=smoothstep(.74,.83,abs(driver.x))*(1.-smoothstep(1.38,1.72,abs(driver.y)));
      vec3 flankNormal=vec3(lateral.x,0.,lateral.y)*sign(driver.x);
      vec3 finish=normalize(mix(n,flankNormal,door*.89)+bend);
      ref=reflect(-eye,finish);
    }
    // Approximate reflected skyline varies with world direction and vehicle position.
    float angle=atan(ref.x,ref.z);
    float drift=dot(P.xz,vec2(.029,.018));
    float az=angle*4.+drift;
    vec3 envColor=mix(horizon,top,clamp(ref.y,0.,1.));
    float openSky;
    vec3 city=vec3(.055,.095,.14);
    if(scoutSurface){
      // Close the panorama exactly at +/- pi. Blend adjacent silhouettes,
      // not their heights, to keep the skyline's square corners.
      float u=angle*(25./6.2831853)+drift;
      float join=floor(u+.5);
      vec2 roofs=(.14+.54*vec2(hash(vec2(mod(join-1.,25.),1.)),
                                hash(vec2(mod(join,25.),1.))))*smoothstep(290.,380.,P.x);
      vec2 sky=smoothstep(roofs-.022,roofs+.022,vec2(ref.y));
      vec2 blur=pixelAngle*vec2(24./max(.025,length(ref.xz)),19.);
      blur+=footprint*(M==2.?vec2(5.,13.):vec2(1.));
      float fade=clamp(.33*blur.x,.023,.18);
      openSky=mix(sky.x,sky.y,smoothstep(-fade,fade,u-join));
      // Centre each mullion on a cell boundary so its two neighbours
      // change lighting only where their coverage has fallen to zero.
      vec2 gap=vec2(.105,.145);
      vec2 tile=vec2(6.*u,19.*ref.y)-gap;
      vec2 width=min(gap,.024+blur);
      vec2 bars=smoothstep(gap-width,gap+width,.5-abs(fract(tile)-.5));
      float lit=step(.71,hash(vec2(mod(floor(tile.x),150.),floor(tile.y))));
      float unresolved=smoothstep(.125,.51,max(blur.x,blur.y));
      float grid=bars.x*bars.y;
      vec2 coverage=mix(grid*vec2(1.,lit),(.79*.71)*vec2(1.,.29),unresolved);
      city+=coverage.x*vec3(.08,.15,.19)+night*coverage.y*vec3(.48,.35,.21);
    }else{
      float tower=hash(vec2(floor(az),1.));
      float roof=(.14+.54*tower)*smoothstep(290.,380.,P.x);
      openSky=smoothstep(roof-.022,roof+.022,ref.y);
      float grid=step(.21,fract(az*6.))*step(.29,fract(ref.y*19.));
      city+=grid*vec3(.08,.15,.19);
      city+=night*grid*step(.71,hash(vec2(floor(az*6.),floor(ref.y*19.))))*vec3(.48,.35,.21);
    }
    if(night>.5 && (mode.x==0. || mirrorCar)){
      // Soft bands of light from the commercial frontage in the city.
      float downtown=smoothstep(345.,392.,vehicle.x);
      float strip=1.-smoothstep(.0,.075,abs(ref.y-.205-.036*sin(az)));
      city*=.54;
      city+=mix(vec3(.31,.15,.05),vec3(.045,.32,.45),downtown)*strip;
    }
    vec3 shine=mix(city,envColor,openSky);
    shine*=.25+.75*smoothstep(-.31,.04,ref.y);
    vec3 coat=vec3(0.);
    if(night>.5 && (mode.x==0. || mirrorCar)){
      // Use the same six signed, fading fixtures as the visible lamp halos.
      for(int j=0;j<6;j++){
        vec3 l=vec3(lamps[j].x,7.53,lamps[j].y)-P;
        float r2=dot(l,l);
        vec3 dir=l*inversesqrt(max(.01,r2));
        float facingLight=max(0.,dot(n,dir));
        float gloss=max(0.,dot(ref,dir));
        float weight=abs(lamps[j].z)*105./(45.+r2);
        vec3 tint=mix(vec3(1.,.61,.27),vec3(.23,.78,1.),step(0.,lamps[j].z));
        float broad=sq(sq(sq(gloss)));
        float core=sq(sq(sq(broad)));
        coat+=weight*tint*facingLight*(.24*broad+.94*core+(M==2.?.46:0.)*base);
      }
    }
    if(M==16.){
      float border=1.-smoothstep(.002,.023,min(P.y-.98,1.46-P.y));
      // Clear front laminate, darker quarter glass and a graduated sun strip.
      float front=smoothstep(.21,.49,driver.y)*(1.-smoothstep(.47,.62,abs(driver.x)));
      float visor=smoothstep(1.269,1.39,P.y);
      float glancing=pow(1.-clamp(dot(n,eye),0.,1.),4.);
      float rim=max(border,smoothstep(.95,.999,abs(driver.x)/max(.44,.597-.314*(P.y-.97)))*front);
      vec3 tint=mix(vec3(.052,.115,.151),vec3(.021,.046,.065),visor);
      col=mix(tint+shine*(.39+.4*edge)+coat*.64,vec3(.033,.046,.066),rim);
      // Wet glass catches soft water trails in vehicle-local coordinates.
      // Fade away well before a pixel becomes smaller than a trail.
      float trails=1.-smoothstep(.012,.038,footprint);
      float streakPhase=driver.x*13.+.16*driver.y-.82*(P.y-.98);
      float streak=1.-smoothstep(.012,.062,abs(fract(streakPhase)-.5));
      float broken=smoothstep(.15,.48,sin(driver.x*31.+P.y*21.)*.5+.5);
      float rainGlint=wet*front*trails*streak*broken*(.07+.17*edge);
      col+=vec3(.45,.64,.76)*rainGlint*(1.-rim);
      opacity=mix(clamp(.41-.21*front+.26*visor+.51*glancing+.035*wet,.18,.9),1.,rim);
    }else if(M==6.){
      col=base*.24+shine*(.39+.47*edge)+coat;
      if(scoutSurface){
        float feather=clamp(footprint,.008,.026);
        col*=.32+.68*smoothstep(-feather,feather,min(P.y-1.01,1.398-P.y));
      }else if(P.y<1.01 || P.y>1.398)col*=.32;
    }else{
      col*=.61+.38*smoothstep(.21,.93,P.y);
      col+=shine*(.1+.47*edge)+base*night*.24+coat;
      col+=vec3(.94,.83,.68)*pow(max(0.,dot(ref,sun)),64.)*(1.-night);
      // Clear lacquer over copper pigment. Broad sky reflection above
      // the shoulder, narrower highlights on the hood and lower swage.
      if(scoutPaint){
        float flank=smoothstep(.52,.83,abs(driver.x));
        float belt=exp(-sq((P.y-.71-.026*driver.y)*19.))*flank;
        float hood=smoothstep(.96,1.33,driver.y)*smoothstep(.46,.82,P.y);
        float ridge=exp(-sq((abs(driver.x)-.45+.07*driver.y)*22.))*hood;
        float sky=smoothstep(-.19,.47,ref.y);
        float silk=pow(max(0.,dot(ref,sun)),17.);
        col*=.74+.27*sky+.10*belt-.14*flank*exp(-sq((P.y-.41)*11.));
        col+=mix(vec3(.85,.92,1.),vec3(.27,.65,.94),night)
            *(.083*sky+.102*belt+.094*ridge+.16*silk*(1.-night));
        // Copper base coat with fine body-locked flake, shaded lower doors
        // and a neutral lacquer reflection that follows the camera.
        vec2 flake=(driver+wheel.y*vec2(.31,.87))*1.49;
        float sparkle=texture2D(noiseTex,flake).r-.5;
        // Retain fine pigment in close-ups, then fade toward its mean
        // as a pixel spans multiple texels or the surface turns away.
        sparkle*=1.-smoothstep(.55,1.55,footprint*(128.*1.49));
        float band=exp(-sq((ref.y-.135)*8.));
        float grazing=pow(1.-clamp(dot(n,eye),0.,1.),2.);
        float envMix=.075+.19*grazing+.13*band;
        col*=mix(vec3(.94,.77,.59),vec3(.88,.94,.98),livery.w)*(.87+.13*sky);
        col+=mix(vec3(.131,.043,.011),livery.rgb*.105,livery.w)*(.26+sky)*(.65+.35*night);
        col+=shine*envMix+vec3(.99,.84,.56)*sparkle*.043*(.26+sky)*(1.-smoothstep(4.,8.,dist));
        col+=vec3(.65,.83,1.)*band*(.087+.096*night)*flank;
        col+=vec3(1.,.95,.85)*pow(max(0.,dot(ref,sun)),196.)*(1.-night)*.73;
      }
      if(scoutPaint){
        // Continuous hood shutline along each shoulder; soften both sides
        // to preserve the paint highlight across subpixel outlines.
        float feather=clamp(footprint,.003,.025);
        float hoodMask=smoothstep(.98,1.2,driver.y)*(1.-smoothstep(1.87,1.99,driver.y))*smoothstep(.77,.89,P.y)*smoothstep(.45,.86,n.y);
        float hoodGap=abs(abs(driver.x)-(.65-.13*smoothstep(1.2,1.98,driver.y)));
        float seam=1.-smoothstep(.007-feather,.007+feather,hoodGap);
        col*=1.-.58*hoodMask*seam;
        col+=vec3(.22,.125,.055)*hoodMask*exp(-abs(hoodGap-.026)*42.);
        // The small fuel door sits behind the right rear door, above the arch.
        float side=smoothstep(.78,.85,driver.x);
        float fuel=length(vec2((driver.y+1.51)/.085,(P.y-.867)/.048));
        float ring=1.-smoothstep(.032,.10+feather*5.,abs(fuel-1.));
        col*=1.-.61*side*ring*(1.-smoothstep(.01,.07,footprint));
        // A subtle shallow pressed rocker curve beneath the side doors.
        float rocker=exp(-sq((P.y-.47-.024*driver.y)*26.))*smoothstep(.72,.87,abs(driver.x))*(1.-smoothstep(.75,1.10,abs(driver.y)));
        col*=1.-.17*rocker;
      }
      if(abs(driver.x)>.77 && P.y>.26 && P.y<.98 && abs(driver.y)<1.65){
        float seam=min(abs(driver.y+.43),min(abs(driver.y-.765),abs(driver.y+1.21+.42*(.9-P.y))));
        float feather=max(.005,.58*footprint);
        float line=smoothstep(-feather,feather,seam+.009)-smoothstep(-feather,feather,seam-.009);
        col*=1.-.76*line;
        col+=vec3(.19,.13,.08)*exp(-abs(P.y-.876)*120.);
        col*=.67+.33*smoothstep(.29,.39,P.y);
      }
    }
  }
  if((M==3.||M==4.||M==8.||M==9.) && mode.x<.5) {
    bool sea=M==4.;
    if(M==8. && P.x>355.){
      vec2 tile=P.xz/vec2(1.35,1.8);
      vec2 slab=abs(fract(tile)-.5);
      float line=smoothstep(.475,.497,max(slab.x,slab.y));
      float fade=1.-smoothstep(11.,38.,dist);
      float stone=hash(floor(tile)+vec2(17.,31.));
      col*=.91+.17*mix(.5,stone,fade);
      col*=1.-.38*line*fade;
      col+=vec3(.08,.072,.052)*fade*smoothstep(.42,.46,max(slab.x,slab.y))*(1.-line);
      col*=.9+.18*noise2(P.xz*1.1);
    }
    vec2 grain=texture2D(noiseTex,P.xz*15./128.).rg-.5;
    float patches=noise2(P.xz*.64),film=0.,repair=0.,iron=0.;
    // Footprint approximates metres per pixel at a grazing ground angle.
    // Fine dry asphalt and worn paint fade as well as the wet film.
    float footprint=2.*dist/max(1.,env.y*lens.y*eye.y);
    if(!sea){
      grain*=1.-smoothstep(.025,.105,footprint);
      patches=mix(patches,.5,smoothstep(.6,2.45,footprint));
      if(M==3. && dist<73.){
        // World-locked, irregular resurfacing patches and access covers.
        // Sparse tiles are independent of road orientation, so intersections
        // do not introduce direction seams. Geometry and collision unchanged.
        vec2 tile=P.xz/vec2(8.7,11.3);
        vec2 cell=floor(tile);
        float seed=hash(cell);
        vec2 local=(fract(tile)-.5)*vec2(8.7,11.3);
        local-=vec2(seed-.5,fract(seed*7.31)-.5)*3.4;
        float fade=1.-smoothstep(34.,73.,dist);
        float soften=clamp(footprint*.48,.018,.26);
        float edge=max(abs(local.x)/(1.0+seed*.82),abs(local.y)/(1.38+fract(seed*5.9)*1.06));
        repair=step(.63,seed)*fade*(1.-smoothstep(1.-soften,1.+soften,edge));
        float scar=step(.63,seed)*fade*(1.-smoothstep(soften,soften+.035,abs(edge-1.)));
        float r=length(local);
        iron=step(.08,seed)*(1.-step(.22,seed))*fade*(1.-smoothstep(.34-soften,.34+soften,r));
        float rim=iron*smoothstep(.26,.3,r);
        float grate=.5+.5*cos(local.y*104.);
        grate=mix(grate,.5,smoothstep(.019,.045,footprint));
        // Tarmac tones remain grounded; seams and metal are subdued.
        col*=1.-.16*repair-.14*scar;
        col=mix(col,mix(vec3(.075,.087,.10),vec3(.16,.173,.18),grate*.55)*(1.-.45*rim),iron*.78);
        col+=grain.y*.032*(1.-wet*.85);
      }
      if(M==3.)col*=.91+.15*patches;
      if(M==9.)col*=.96+.09*grain.y;
      if(wet>.0){
        film=smoothstep(.29,.73,patches);
        film=mix(film,.67,repair*.62);
        film=mix(film,.93,iron);
        if(M==3.)col*=.89-.12*film;
      }
    }
    col+=grain.x*.055+(patches-.5)*.04;
    if(sea){
      // Two directional swell bands and an oblique wind chop. Filter high
      // frequency waves by projected ground footprint, even without mirror.
      // No new geometry or draw calls; movement follows simulation time.
      vec2 p=P.xz;
      float a=dot(p,vec2(.57,.23))-t*(768.*6.2831853/4096.);
      float b=dot(p,vec2(-.37,.83))-t*(1216.*6.2831853/4096.);
      float c=dot(p,vec2(2.1,-1.02))-t*(1856.*6.2831853/4096.);
      float longDetail=1.-smoothstep(.65,3.8,footprint);
      float chopDetail=1.-smoothstep(.12,1.35,footprint);
      float swell=.55*sin(a)+.31*sin(b);
      float chop=sin(c);
      vec2 slope=longDetail*(vec2(.065,.026)*cos(a)+vec2(-.041,.085)*cos(b));
      slope+=chopDetail*vec2(.065,-.032)*cos(c)*(1.+.65*wet);
      vec3 waveN=normalize(vec3(-slope.x,1.,-slope.y));
      float crest=.5+.5*(swell+.14*chop*chopDetail)*longDetail;
      vec3 deep=mix(vec3(.055,.195,.252),vec3(.019,.062,.101),night);
      vec3 shallow=mix(vec3(.14,.40,.44),vec3(.045,.135,.202),night);
      vec3 water=mix(deep,shallow,.27+.38*crest);
      float fresnel=.18+.63*pow(1.-clamp(eye.y,0.,1.),4.);
      vec3 bounce=reflect(-eye,waveN);
      vec3 sky=mix(mix(horizon,top,.38),top,smoothstep(.025,.84,max(.0,bounce.y)));
      if(mode.w>.5){
        vec2 ripple=slope*vec2(.085,.072)+grain*vec2(.008,.01)*chopDetail;
        vec3 reflected=texture2D(reflection,clamp(uv+ripple,vec2(.001),vec2(.999))).rgb;
        sky=mix(sky,reflected,.55);
      }
      vec3 source=night>.5?normalize(vec3(-.66,.41,.61)):sun;
      float glint=pow(max(0.,dot(bounce,source)),mix(14.,40.,1.-wet));
      float sparkle=smoothstep(.72,.93,crest)*chopDetail;
      vec3 glitter=mix(vec3(.87,.72,.46),vec3(.21,.37,.61),night);
      col=mix(water,sky,fresnel*.78)+glitter*glint*(.40-.26*wet)*(1.+.45*sparkle);
      col+=mix(vec3(.075,.115,.11),vec3(.026,.055,.075),night)*longDetail*max(0.,swell)*(.35+.65*wet);
      // Occasional broken whitecaps in rough weather stay near resolved
      // waves, not high-frequency sparkles at the far fog line.
      float whitecap=smoothstep(.79,.91,crest)*smoothstep(.2,.68,grain.x+.5);
      col=mix(col,mix(vec3(.64,.76,.79),vec3(.24,.34,.46),night),whitecap*chopDetail*(.08+.25*wet));
    }else if(mode.w>.5 && wet>.0){
      vec2 ripple;
      float shine;
      {
        // Smoother pools reflect more clearly than damp, textured asphalt.
        ripple=grain*vec2(.0035,.012)*(1.-.72*film);
        if(M==3.){
          // Centimetre grain disappears first. Decimetre roughness breaks
          // up the mirror until the ground footprint outgrows that scale.
          vec2 rough=texture2D(noiseTex,P.xz*4./128.).gb-.5;
          rough*=1.-smoothstep(.09,.36,footprint);
          float pool=smoothstep(.14,1.,film+.24*rough.x);
          pool=mix(pool,.42,smoothstep(.12,.81,footprint));
          ripple+=(1.-.84*pool)*rough*vec2(.006,.03);
          shine=.092+.189*pool;
        }else shine=(.19+.215*film)*(M==9.?.6:.43);
        // The nearer a reflected point is to the road, the less a small
        // surface slope displaces it. Anchor the wheel images at the tread.
        vec2 offset=abs(driver)-vec2(.81,1.277);
        ripple*=smoothstep(.012,.34,dot(offset,offset));
      }
      vec3 reflected=texture2D(reflection,uv+ripple).rgb;
      col=mix(col,reflected,shine*(1.-.64*eye.y));
    }
    if(!sea){
      float shade=texture2D(shadows,(P.xz+vec2(50.))/vec2(768.,512.)).r;
      col*=mix(vec3(1.),vec3(.58,.69,.82),shade*(1.-night));
      if(night>.5){
        vec2 pool=texture2D(pavement,(P.xz+vec2(50.))/vec2(768.,512.)).ra*2.55;
        col+=(vec3(.38,.217,.06)*pool.x+vec3(.053,.245,.293)*pool.y)
            *(1.-.75*smoothstep(48.,125.,dist));
      }
      float reach=max(0.,driver.y-1.9);
      float headlights=smoothstep(.1,1.45,reach)*(1.-smoothstep(9.,27.,reach))/(1.+.085*reach);
      col+=vec3(.58,.65,.71)*night*headlights*(.68*exp(-sq((abs(driver.x)-.54)/(.39+.14*reach)))+.25*exp(-sq(driver.x/(.85+.25*reach))));
      col+=vec3(.67,.025,.006)*(.3+mode.z)*night*max(0.,1.-sq((abs(driver.x)-.55)*1.6)-sq((driver.y+2.)*.53));
      // Broken reflections of the two rear lamps on wet pavement.
      float trail=-driver.y-2.04;
      float lateral=abs(driver.x)-.55+.09*(patches-.5);
      float smear=max(0.,1.-abs(lateral)/(.21+.08*max(0.,trail)));
      col+=vec3(1.,.042,.016)*wet*night*(.21+.34*mode.z)*smear*smear
          *smoothstep(0.,.29,trail)*(1.-smoothstep(.35,2.65,trail))*(.45+.85*patches);
      float daylight=(1.-night)*(1.-wet)*(1.-shade);
      col*=carShade(driver,vehicle.zw,axle,footprint,daylight);
      // Up to three race-only contact shadows and dim head/tail pools.
      // No rival calculations in free roam or the original lesson path.
      if(rivalInfo.w>.5){
        for(int i=0;i<3;i++){
          if(float(i)<rivalInfo.w){
            vec4 r=rivalPos[i];
            vec2 q=mat2(r.w,r.z,-r.z,r.w)*(P.xz-r.xy);
            // Rival uniforms carry yaw but no steering. Keep their small
            // contact footprints aligned to the body at both detail levels.
            col*=carShade(q,r.zw,vec2(0.,1.),footprint,daylight);
            float ahead=max(0.,q.y-1.9);
            float beam=smoothstep(.2,1.45,ahead)*(1.-smoothstep(8.,23.,ahead))/ (1.+.11*ahead);
            col+=vec3(.42,.51,.61)*night*beam*.62*exp(-sq((abs(q.x)-.54)/(.39+.14*ahead)));
            float rear=max(0.,-q.y-2.04);
            float streak=max(0.,1.-abs(abs(q.x)-.55)/(.21+.08*rear));
            col+=vec3(.78,.034,.013)*wet*night*(.19+.32*rivalInfo[i])*streak*streak
                  *smoothstep(0.,.29,rear)*(1.-smoothstep(.35,2.65,rear))*(.45+.85*patches);
          }
        }
      }
    }
  }
  col=mix(col,base*emit,min(emit,1.));
  if(M==12.){
    // Local tyre coordinates follow both steering and spin. Fade fine grooves at distance.
    float radius=length(wheel.xy);
    float detail=1.-smoothstep(5.,10.,dist);
    float a=atan(wheel.y,wheel.x+.00001);
    if(radius>.238){
      float rib=abs(fract((wheel.z-.81)*21.)-.5);
      float cut=abs(fract(a*7.63944+abs(wheel.z-.81)*7.)-.5);
      float sole=smoothstep(.319,.343,radius);
      float groove=max(1.-smoothstep(.04,.15,rib),1.-smoothstep(.05,.19,cut));
      float emboss=exp(-sq((radius-.303)*142.))+exp(-sq((radius-.265)*172.));
      col=(col*.76+vec3(.037,.042,.052)*(.45+.55*night))*(1.-.77*sole*groove*detail);
      col+=vec3(.08,.09,.11)*detail*(emboss*.68+.39*sole*(1.-groove));
      col*=.54+.46*smoothstep(.01,.19,P.y);
    }else if(radius>.104 && radius<.18 && wheel.z<.886){
      float vent=abs(fract(a*3.81972+radius*13.)-.5);
      col+=vec3(.15,.155,.16)*(.66+.34*cos(radius*305.));
      col*=1.-detail*.82*(1.-smoothstep(.04,.14,vent));
      // Upper fixed caliper behind the spinning spokes.
      col=mix(col,vec3(.92,.16,.042),smoothstep(.119,.133,wheel.w));
    }else{
      vec3 reflected=reflect(-eye,n);
      float glint=smoothstep(.14,.7,reflected.y);
      col+=C*(.065+.24*night+.28*glint);
      if(radius<.03)col=vec3(.12,.20,.25)+vec3(.88,.55,.15)*smoothstep(.018,.023,radius);
    }
  }
  if(M==11.)col+=vec3(.21,.12,.045)*mode.z;
  if(mode.x==0. && driver.y< -1.94 && P.y>.28){
    vec2 gap=vec2(max(abs(driver.x)-.69,0.),P.y-.79);
    col+=vec3(.48,.018,.005)*night*(.42+mode.z)/(1.+dot(gap,gap)*94.);
  }
  if(night>.5 && M<13. && mode.x<.5) {
    for(int i=0;i<6;i++){
      vec3 delta=vec3(lamps[i].x,7.53,lamps[i].y)-camera.xyz;
      float nearest=dot(-eye,delta);
      if(nearest>0. && nearest<dist+1.) {
        vec3 error=delta+eye*nearest;
        col+=mix(vec3(1.,.55,.14),vec3(.1,.81,1.),step(0.,lamps[i].z))*abs(lamps[i].z)*.66/(1.+dot(error,error)*2.);
      }
    }
  }
  // Rain haze is denser by the water than on the upper floors.
  // Keep the full ground falloff over the road and at marker height.
  float density=.0038+wet*(.0019-.00165*smoothstep(3.,49.,P.y));
  float fog=1.-exp(-sq(dist*density));
  if(M==13. || M==14.)fog*=.17;
  gl_FragColor=vec4(mix(col,horizon,fog),opacity);
}`
// Only share complete 40-byte records within one cell. Probe by hash, then
// compare all ten words (including signed zeros) before reusing an index.
// Keep first-use order. Never quantize, change a triangle, or need Uint32 GL
// indices. An oversized or unprofitable cell keeps the original drawArrays.
export function indexBuildingGeometry(data){
  if(!(data instanceof Float32Array)||data.length%30)throw new RangeError('Invalid building triangles')
  const count=data.length/10,words=new Uint32Array(data.buffer,data.byteOffset,data.length)
  const indices=new Uint16Array(count)
  let size=1,unique=0
  while(size<2*Math.min(count,65536))size*=2
  const slots=new Uint32Array(size),mask=size-1
  for(let i=0;i<count;i++){
    const start=i*10
    let h=2166136261
    for(let j=0;j<10;j++)h=Math.imul(h^words[start+j],16777619)
    let slot=(h^(h>>>16))&mask
    while(slots[slot]){
      const prior=slots[slot]-1
      let j=0
      while(j<10&&words[prior*10+j]===words[start+j])j++
      if(j===10)break
      slot=(slot+1)&mask
    }
    if(slots[slot])indices[i]=indices[slots[slot]-1]
    else {
      if(unique===65536)return {data}
      slots[slot]=i+1
      indices[i]=unique++
    }
  }
  if(unique*40+indices.byteLength>=data.byteLength)return {data}
  // Allocate an exact-size buffer, with no retained view of the input.
  const compact=new Uint32Array(unique*10)
  for(let i=0,next=0;i<count;i++)if(indices[i]===next){
    for(let j=0;j<10;j++)compact[next*10+j]=words[i*10+j]
    next++
  }
  return {data:new Float32Array(compact.buffer),indices}
}

// Optional streaming layout. Keep the six position and normal words, then
// an exact reference to one of 64 Float32 (tint,kind) records.
// An explicit uniform selects this layout. Keep an existing cell
// intact if it cannot profit, needs more entries or lacks a Uint16 EBO.
export function paletteBuildingGeometry(cell){
  if(!cell.indices)return cell
  const {data,indices}=cell,n=data.length/10
  const words=new Uint32Array(data.buffer,data.byteOffset,data.length)
  const table=new Uint32Array(64*4),slots=new Uint8Array(128)
  const packed=new Float32Array(n*7),bits=new Uint32Array(packed.buffer)
  let count=0
  for(let i=0;i<n;i++){
    const at=10*i+6
    let h=2166136261
    for(let j=0;j<4;j++)h=Math.imul(h^words[at+j],16777619)
    let slot=(h^(h>>>16))&127
    while(slots[slot]){
      const prior=4*(slots[slot]-1)
      let j=0
      while(j<4&&table[prior+j]===words[at+j])j++
      if(j===4)break
      slot=(slot+1)&127
    }
    if(!slots[slot]){
      if(count===64)return cell
      for(let j=0;j<4;j++)table[4*count+j]=words[at+j]
      slots[slot]=++count
    }
    for(let j=0;j<6;j++)bits[7*i+j]=words[10*i+j]
    packed[7*i+6]=slots[slot]-1
  }
  if(packed.byteLength+16*count>=data.byteLength)return cell
  return {data:packed,indices,palette:new Float32Array(table.slice(0,4*count).buffer)}
}

// An opt-in vertex variant only. Resolve the entire original attribute
// before any material-dependent transform. Keep the fragment stage intact.
function paletteVertex(){
  return VERTEX.replace('attribute float kind;', 'attribute float code; uniform vec4 swatches[64]; uniform bool paletteActive;')
    .replace('C=tint;material=kind;',`
  float kind=code;
  C=tint;
  if(paletteActive){
    vec4 entry=swatches[int(code)];
    C=entry.rgb;
    kind=entry.a;
  }
  material=kind;`)
}

// Opt-in local counters only. The byte proxy covers live geometry payloads
// passed to bufferData. No driver memory, GPU timing or frame-rate measurement.
function submissionProfile(now,indexedBuildings){
  function clock(){
    try { if(typeof now==='function')return now() } catch {}
  }
  const start=clock(),created={},live={}
  const vertexBytes={total:0,ground:0,street:0,buildings:0,scoutDistant:0,scoutBody:0,
    scoutGlass:0,harborBody:0,harborGlass:0,gate:0,screen:0}
  let indexBytes=0
  const drawn=new Set()
  const counters=()=>({drawCalls:0,triangles:0,drawnChunks:0})
  let startupCpuMs=null,frames=0,lastFrame=null,frame,pass
  return {
    disposed:false,width:0,height:0,
    ready(){
      const end=clock()
      if(Number.isFinite(start)&&Number.isFinite(end)&&end>=start&&Number.isFinite(end-start))
        startupCpuMs=end-start
    },
    allocate(kind){
      created[kind]=(created[kind]||0)+1
      live[kind]=(live[kind]||0)+1
    },
    release(kind){live[kind]--},
    uploaded(category,bytes,indices=0){
      indexBytes+=indices
      vertexBytes[category]=(vertexBytes[category]||0)+bytes
      vertexBytes.total+=bytes
      return ()=>{vertexBytes[category]-=bytes;vertexBytes.total-=bytes;indexBytes-=indices}
    },
    begin(quality,selectedChunks){
      drawn.clear()
      frame={quality,selectedChunks,main:counters(),mirror:counters()}
      pass=frame.mirror
    },
    main(){pass=frame.main},
    submit(n,chunk){
      pass.drawCalls++
      pass.triangles+=n/3
      // The unlimited bridge in drawRanges submits at most once per block
      // per pass. Count a block appearing in both passes once in the union.
      if(chunk){pass.drawnChunks++;drawn.add(chunk)}
    },
    finish(){
      const {main,mirror}=frame
      lastFrame={...frame,drawCalls:main.drawCalls+mirror.drawCalls,
        triangles:main.triangles+mirror.triangles,drawnChunks:drawn.size}
      frames++
    },
    snapshot(canvas,gl,reflect,residentChunks){
      const {disposed,width,height}=this
      const size=n=>Number.isSafeInteger(n)&&n>=0?n:null
      return {kind:'local-webgl-submissions',startupCpuMs,disposed,
        allocations:{created:{...created},live:{...live}},vertexBytes:{...vertexBytes},
        ...(indexedBuildings&&{indexBytes:{total:indexBytes,buildings:indexBytes},
          geometryBytes:{total:vertexBytes.total+indexBytes,buildings:vertexBytes.buildings+indexBytes}}),
        residentChunks:disposed?0:residentChunks,
        canvas:{clientWidth:size(canvas.clientWidth),clientHeight:size(canvas.clientHeight),
          width:size(canvas.width),height:size(canvas.height),
          drawingBufferWidth:size(gl.drawingBufferWidth),drawingBufferHeight:size(gl.drawingBufferHeight)},
        reflection:{enabled:!disposed&&reflect,width:disposed?0:width,height:disposed?0:height},
        frames,lastFrame:lastFrame&&{...lastFrame,main:{...lastFrame.main},mirror:{...lastFrame.mirror}}}
    }
  }
}
// Build the optional shared table transactionally. No cell changes until
// every record fits. Integer words retain signed zeros and NaN payloads.
function shareBuildingPalette(blocks){
  if(blocks.length<2||blocks.some(p=>!p.palette))return 0
  const slots=new Map(),words=new Uint32Array(64*4),maps=[]
  let bytes=0
  for(const {palette} of blocks){
    const bits=new Uint32Array(palette.buffer,palette.byteOffset,palette.length)
    const map=new Uint8Array(bits.length/4)
    for(let i=0;i<bits.length;i+=4){
      const record=bits.subarray(i,i+4),key=record.join(',')
      if(!slots.has(key)){
        if(slots.size===64)return 0
        words.set(record,4*slots.size)
        slots.set(key,slots.size)
      }
      map[i/4]=slots.get(key)
    }
    bytes+=palette.byteLength
    maps.push(map)
  }
  if(slots.size*16>=bytes)return 0
  const shared=new Float32Array(words.slice(0,4*slots.size).buffer)
  for(const [i,p] of blocks.entries()){
    for(let j=6;j<p.data.length;j+=7)p.data[j]=maps[i][p.data[j]]
    p.byteLength-=p.palette.byteLength
    p.palette=shared
  }
  return shared.byteLength
}

// RAM-backed static building cells only. Map insertion order is LRU. A cold
// view (including a teleport) must synchronously load its entire draw set.
// If that alone exceeds the target, admit it and evict everything else.
function buildingCache(blocks,budgetBytes,upload,now,sharedBytes=0){
  const live=new Map(),totalChunks=blocks.length
  let cpuBytes=blocks.reduce((n,p)=>n+p.byteLength,sharedBytes),residentBytes=0,lastFrame=null
  // The shared table is charged on first admission and removed on last
  // eviction. Uniform transfers are measured separately from residency.
  const hasTables=blocks.some(p=>p.palette)
  let residentPaletteBytes=0,paletteTransferBytes=0
  const totals={uploads:0,uploadedBytes:0,prefetches:0,prefetchHits:0,evictions:0,failures:0}
  function clock(){
    try {return now?.()} catch {}
  }
  function drop(p){
    live.get(p).release()
    live.delete(p)
    const shared=live.size===0?sharedBytes:0
    residentBytes-=p.byteLength+shared
    if(p.palette)residentPaletteBytes-=sharedBytes?shared:p.palette.byteLength
  }
  function makeRoom(required,extra){
    for(const p of live.keys()){
      if(residentBytes+extra<=budgetBytes)break
      if(!required.has(p)){drop(p);totals.evictions++}
    }
  }
  function load(p,prefetched){
    let entry
    try {entry=upload(p)} catch(error){totals.failures++;throw error}
    entry.prefetched=prefetched
    live.set(p,entry)
    const shared=live.size===1?sharedBytes:0
    residentBytes+=p.byteLength+shared
    if(p.palette)residentPaletteBytes+=sharedBytes?shared:p.palette.byteLength
    totals.uploadedBytes+=p.byteLength+shared
    totals.uploads++
    if(prefetched)totals.prefetches++
  }
  return {
    dispose(){
      for(const p of live.keys())drop(p)
      blocks.length=cpuBytes=0
    },
    sentPalette(bytes){paletteTransferBytes+=bytes},
    snapshot(){
      return {budgetBytes,totalChunks,cpuBytes,residentBytes,residentChunks:live.size,
        ...totals,...(sharedBytes&&{sharedPaletteBytes:sharedBytes}),...(hasTables&&{residentPaletteBytes,paletteTransferBytes}),lastFrame:lastFrame&&{...lastFrame}}
    },
    prepare(visible,main,mirror,predict){
      const start=clock(),before={...totals},required=new Set()
      let requiredBytes=0,extra=0
      // Resolve the exact first/last span in each pass once. Preserve cell
      // order within each pass and pin the union through both submissions.
      function plan(test){
        const list=[]
        if(test)for(const p of visible)if(test(p.bounds)){
          drawRanges(p.spans,test,(first,count)=>{
            list.push([p,first,count])
            if(!required.has(p)){
              required.add(p)
              requiredBytes+=p.byteLength
              if(!live.has(p))extra+=p.byteLength
            }
          },Infinity)
        }
        return list
      }
      const passes=[plan(main),plan(mirror)]
      if(required.size)requiredBytes+=sharedBytes
      makeRoom(required,extra)
      const added=[]
      try {
        for(const p of required)if(!live.has(p)){
          load(p,false)
          added.push(p)
        }
      }catch(error){
        for(const p of added)drop(p)
        throw error
      }
      for(const p of required){
        const entry=live.get(p)
        if(entry.prefetched){totals.prefetchHits++;entry.prefetched=false}
        live.delete(p)
        live.set(p,entry)
      }
      // Aim for one future cell. Holding that target steady also avoids
      // cycling through optional cells every frame at a tight budget.
      const space=budgetBytes-(required.size?requiredBytes:sharedBytes)
      if(predict&&space>0){
        const p=predict(required,space)
        if(p&&!live.has(p)){
          makeRoom(required,p.byteLength)
          try {load(p,true)} catch {} // Optional. Count failure and draw the pinned set.
        }
      }
      const end=clock()
      const frame={requiredChunks:required.size,requiredBytes,essentialUploads:added.length,
        prefetches:totals.prefetches-before.prefetches,prefetchHits:totals.prefetchHits-before.prefetchHits,
        evictions:totals.evictions-before.evictions,uploadedBytes:totals.uploadedBytes-before.uploadedBytes,
        overBudgetBytes:max(0,residentBytes-budgetBytes),
        prepareCpuMs:Number.isFinite(start)&&Number.isFinite(end)&&end>=start&&Number.isFinite(end-start)?end-start:null}
      return {
        draw(mirrored){
          for(const [p,first,count] of passes[+mirrored]){
            live.get(p).draw(first,count)
          }
        },
        finish(){lastFrame=frame}
      }
    }
  }
}
export function createRenderer(canvas,world,options={}) {
  const stream=options?.stream===true
  const cinema=options?.cinematic===true
  const customStreet=cinema&&options?.streetCustomization===true
  const indexedBuildings=options?.indexedBuildings===true
  let paletteBuildings=stream&&indexedBuildings&&options?.paletteBuildings===true
  const budgetBytes=stream&&options.streamBudgetBytes!==undefined?options.streamBudgetBytes:8*1024*1024
  if(!Number.isSafeInteger(budgetBytes)||budgetBytes<1)throw new RangeError('Invalid streamBudgetBytes')
  const stats=options?.profile===true?submissionProfile(options.now,indexedBuildings):null
  const gl=canvas.getContext('webgl',{alpha:false,antialias:true,powerPreference:'high-performance',failIfMajorPerformanceCaveat:true})
  if(!gl)throw new Error('WebGL is unavailable. Enable hardware acceleration or use a WebGL-capable browser.')
  // Software rasterizers get a dedicated, bounded render budget. Never store adapter identifiers.
  let software=false;
  try { const ext=gl.getExtension('WEBGL_debug_renderer_info'); const name=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):''; software=/swiftshader|llvmpipe|softpipe|software rasterizer/i.test(String(name)); } catch {}
  const cleanup=[]
  const track=(kind,...args)=>{
    const obj=gl['create'+kind](...args)
    if(!obj)throw new Error('GPU allocation failed for '+kind)
    stats?.allocate(kind)
    cleanup.push(()=>{gl['delete'+kind](obj);stats?.release(kind)})
    return obj
  }
  const dispose=()=>{
    while(cleanup.length)cleanup.pop()()
    if(stats)stats.disposed=true
  }
  try {
    const fragment=cinema?cinematicFragment(FRAGMENT):FRAGMENT;
    const activeFragment=customStreet?streetFxFragment(fragment):fragment;
    function link(vertex){
      const program=track('Program')
      for(const [type,text] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,activeFragment]]){
        const shader=track('Shader',type)
        gl.shaderSource(shader,text);gl.compileShader(shader)
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader)||'WebGL shader compilation unavailable')
        gl.attachShader(program,shader)
      }
      gl.linkProgram(program)
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program)||'WebGL shader linking unavailable')
      return program
    }
    let program,swatches,paletteActive,usingPalette=false
    if(paletteBuildings){
      try{
        program=link(paletteVertex())
        swatches=gl.getUniformLocation(program,'swatches[0]')
        paletteActive=gl.getUniformLocation(program,'paletteActive')
        if(swatches==null||paletteActive==null)throw Error('Palette uniforms unavailable')
      }catch{
        // If this shader variant is unavailable, release its resources and
        // use the original indexed program before any cells are encoded.
        while(cleanup.length)cleanup.pop()()
        paletteBuildings=false
      }
    }
    if(!paletteBuildings)program=link(VERTEX)
    gl.useProgram(program)
    const loc=name=>gl.getUniformLocation(program,name)
    const [camera,lens,vehicle,object,mode,env,lamps]=['camera','lens','vehicle','object','mode','env','lamps[0]'].map(loc)
    const facing=loc('facing'), axle=loc('axle')
    const livery=loc('livery'),rivalInfo=loc('rivalInfo')
    const streetFx=customStreet?loc('streetFx'):null
    const rivalPos=Array.from({length:3},(_,i)=>loc('rivalPos['+i+']'))
    const attributes=['position','normal','tint',paletteBuildings?'code':'kind'].map(k=>gl.getAttribLocation(program,k))
    for(const attr of attributes)gl.enableVertexAttribArray(attr)
    let sharedSent=false
    function bind(buffer,palette){
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
      if(paletteBuildings&&usingPalette!==!!palette){
        gl.uniform1i(paletteActive,+!!palette)
        usingPalette=!!palette
      }
      if(palette){
        // Alias the unused tint input to position, still fully in range.
        attributes.forEach((a,i)=>gl.vertexAttribPointer(a,i===3?1:3,gl.FLOAT,false,28,[0,12,0,24][i]))
        // Every packed buffer references the same immutable table in shared
        // mode. No other path writes swatches or switches programs.
        if(!sharedSent){
          gl.uniform4fv(swatches,palette)
          if(sharedBytes)sharedSent=true
          if(stats)cache.sentPalette(palette.byteLength)
        }
      }else attributes.forEach((a,i)=>gl.vertexAttribPointer(a,i===3?1:3,gl.FLOAT,false,40,i*12))
    }
    const edgeTriangles=12,groupTriangles=10*edgeTriangles
    function upload(category,m,spans,bridgeTriangles=0,edges) {
      const buffer=track('Buffer'), count=m.data.length/10
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.data),gl.STATIC_DRAW)
      if(stats)cleanup.push(stats.uploaded(category,m.data.length*Float32Array.BYTES_PER_ELEMENT))
      m.data.length=0
      const draw=(start,n)=>{
        gl.drawArrays(gl.TRIANGLES,start,n)
        stats?.submit(n,category==='buildings'?draw:null)
      }
      return visible=>{
        bind(buffer)
        // Street groups keep the original batching. Trim each resulting
        // run from both ends at finer, aligned boundaries, never splitting
        // it or reordering geometry. The final subgroup may be partial.
        if(edges)drawRanges(spans,visible,(start,n)=>{
          const stride=3*edgeTriangles
          let first=start/stride,last=ceil((start+n)/stride)-1
          while(first<=last&&!visible(edges[first]))first++
          if(first>last)return
          while(first<last&&!visible(edges[last]))last--
          draw(edges[first].start,edges[last].end-edges[first].start)
        },bridgeTriangles)
        else if(spans)drawRanges(spans,visible,draw,bridgeTriangles)
        else draw(0,count)
      }
    }
    // Cache ownership ends on eviction. Never append per-load closures to
    // the renderer-wide cleanup stack, even on a failed allocation.
    function uploadTransient({data,indices,bounds,palette},category='buildings',label=category==='buildings'?'building cell':'parking marker'){
      const buffer=gl.createBuffer()
      if(!buffer)throw new Error('GPU allocation failed for '+label)
      stats?.allocate('Buffer')
      let element,uncount
      function release(){
        if(element){gl.deleteBuffer(element);stats?.release('Buffer')}
        gl.deleteBuffer(buffer)
        stats?.release('Buffer')
        uncount?.()
      }
      try {
        gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
        gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
        if(indices){
          element=gl.createBuffer()
          if(!element)throw new Error('GPU allocation failed for '+label+' indices')
          stats?.allocate('Buffer')
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,element)
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
        }
        if(typeof gl.NO_ERROR==='number'&&gl.getError()!==gl.NO_ERROR)
          throw new Error('GPU upload failed for '+label)
        uncount=stats?.uploaded(category,data.byteLength,indices?.byteLength)
      }catch(error){release();throw error}
      return {release,draw(first,count){
        bind(buffer,palette)
        if(element){
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,element)
          gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,first*Uint16Array.BYTES_PER_ELEMENT)
        }else gl.drawArrays(gl.TRIANGLES,first,count)
        stats?.submit(count,bounds)
      }}
    }
    const g=mesh(),s=mesh(),lights=[],r=random(177)
    streets(g,s,world,lights,customStreet)
    const atlas=shadowAtlas();atlas.raster(s.data)
    // Ground and building cells retain at most one draw each. The ground
    // uses the same frustum as the main street pass and no mirror pass.
    const ground=upload('ground',g,ranges(g.data,edgeTriangles),Infinity)
    const street=upload('street',s,ranges(s.data,groupTriangles),14*groupTriangles,ranges(s.data,edgeTriangles))
    const chunks=new Map()
    for(const b of world.buildings){
      const x=(floor(b.x/96)+.5)*96,z=(floor(b.z/96)+.5)*96,key=x+':'+z
      if(!chunks.has(key))chunks.set(key,{x,z,m:mesh()})
      building(chunks.get(key).m,b,r,cinema,customStreet)
    }
    for(const {m} of chunks.values())atlas.raster(m.data)
    // Keep the coarse cell test and at most one draw per retained cell.
    const blocks=Array.from(chunks.values(),({x,z,m})=>{
      const bounds=ranges(m.data)[0],spans=ranges(m.data,groupTriangles/2)
      if(!stream&&!indexedBuildings)return {x,z,bounds,draw:upload('buildings',m,spans,Infinity)}
      const source=new Float32Array(m.data)
      m.data.length=0
      const cell=indexedBuildings?indexBuildingGeometry(source):{data:source}
      const {data,indices,palette}=paletteBuildings?paletteBuildingGeometry(cell):cell
      if(!stream){
        const gpu=uploadTransient({data,indices,bounds})
        cleanup.push(gpu.release)
        return {x,z,bounds,draw:test=>drawRanges(spans,test,gpu.draw,Infinity)}
      }
      // Count all payloads for CPU retention, LRU and prediction.
      const byteLength=data.byteLength+(indices?.byteLength??0)+(palette?.byteLength??0)
      return {x,z,bounds,spans,data,indices,palette,byteLength}
    })
    const sharedBytes=paletteBuildings&&options.sharedPalette===true?shareBuildingPalette(blocks):0
    const cache=stream?buildingCache(blocks,budgetBytes,uploadTransient,stats?options.now:null,sharedBytes):null
    if(cache)cleanup.push(cache.dispose)
    const panes=mesh()
    s.frame(0,0,0);scout(s,null,true,cinema,customStreet);sculpt(s.data)
    const distantCar=upload('scoutDistant',s)
    scout(s,panes,false,cinema,customStreet);sculpt(s.data);sculpt(panes.data)
    const car=upload('scoutBody',s),glass=upload('scoutGlass',panes)
    // Harbor has its own shell and glazing. Build the pair only on first use.
    // Both Scout LODs share the glass upload. Defer Harbor until needed.
    let harborModel,customHarbor
    cleanup.push(()=>customHarbor?.gpu.release())
    function loadHarbor(style){
      if(!harborModel){
        const body=mesh(),windows=mesh(),start=cleanup.length
        harbor(body,windows,undefined,cinema,customStreet)
        try {
          harborModel={body:upload('harborBody',body),glass:upload('harborGlass',windows)}
        }catch(error){
          while(cleanup.length>start)cleanup.pop()()
          throw error
        }
      }
      if(style.id==='factory'){
        if(customHarbor){customHarbor.gpu.release();customHarbor=undefined}
        return harborModel
      }
      // Keep only one custom body buffer resident; stock glass is shared.
      if(customHarbor?.id!==style.id){
        const body=mesh(),unusedGlass=mesh()
        harbor(body,unusedGlass,style.rgb.slice(0,3),cinema,customStreet)
        const gpu=uploadTransient({data:new Float32Array(body.data)},'harborBody','custom paint')
        customHarbor?.gpu.release()
        customHarbor={id:style.id,gpu,count:body.data.length/10}
      }
      return {body:()=>customHarbor.gpu.draw(0,customHarbor.count),glass:harborModel.glass}
    }
    marker(s)
    const gate=upload('gate',s)
    // One lazy buffer, two draw ranges. Alignment changes never re-upload.
    // Reuse the gate byte counter and the transactional cell upload path.
    let bay
    cleanup.push(()=>bay?.gpu.release())
    function drawBay({x,z,parking:{heading,halfWidth:w,halfLength:d}},aligned){
      if(!bay || w!==bay.w || d!==bay.d){
        const m=mesh()
        for(const ink of [0xffc043,AQUA])parkingMarker(m,w,d,ink)
        const gpu=uploadTransient({data:new Float32Array(m.data)},'gate')
        bay?.gpu.release()
        bay={w,d,gpu,count:m.data.length/20}
      }
      gl.uniform4f(object,x,z,sin(heading),cos(heading))
      gl.uniform4f(mode,0,1,0,+reflect)
      bay.gpu.draw(aligned?bay.count:0,bay.count)
    }
    let signs
    cleanup.push(()=>signs?.gpu.release())
    function drawContacts(contacts,x,z,cx,cz,height,view,pitch,zoom){
      const inView=viewTest(cx,height,cz,view,pitch,zoom*H/W,zoom,false)
      const a=sin(view),b=cos(view)
      function draw(id,x,z,sa,ca){
        if(!signs){
          const m=contactMesh()
          signs={gpu:uploadTransient(m,'gate','career contact'),ranges:m.ranges}
        }
        gl.uniform4f(object,x,z,sa,ca)
        gl.uniform4f(mode,0,1,0,+reflect)
        const {start,count}=signs.ranges[id]
        signs.gpu.draw(start,count)
      }
      // Current catalogue has four distinct starts, all level intersections.
      // Anchor badges inside the northeast arc and face the chase camera.
      for(let i=0;i<min(4,contacts.length);i++){
        const c=contacts[i]
        if(!Number.isFinite(c?.x)||!Number.isFinite(c.z)||hypot(c.x-x,c.z-z)>136)continue
        if(c.status==='locked'||(c.status==='completed'&&!c.repeatable))continue
        if(inView({x:c.x,z:c.z,y:.054,w:9,h:.01,d:9}))draw(0,c.x,c.z,0,1)
        const sx=c.x+5.9,sz=c.z+5.9,scale=max(1,hypot(sx-x,sz-z)/53)
        if((sx-cx)*a+(sz-cz)*b>10 && inView({x:sx,z:sz,y:3.5+.8*scale,
          w:1.05*scale,h:.8*scale,d:1.05*scale}))
          draw(1+(c.eligible?2:0)+(c.pinned?1:0),sx,sz,a,b)
      }
    }
    s.face([[-1,-1,0],[3,-1,0],[-1,3,0]],0xffffff)
    const screen=upload('screen',s)
    const noise=track('Texture'),mirror=track('Texture'),fb=track('Framebuffer'),depth=track('Renderbuffer')
    gl.uniform1i(loc('noiseTex'),0);gl.uniform1i(loc('reflection'),1)
    const setTexture=(texture,w,h,data)=>{
      gl.bindTexture(gl.TEXTURE_2D,texture)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
      const wrap=data?gl.REPEAT:gl.CLAMP_TO_EDGE
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,data)
    }
    gl.activeTexture(gl.TEXTURE0)
    setTexture(noise,128,128,Uint8Array.from({length:65536},()=>floor(256*r())))
    gl.activeTexture(gl.TEXTURE2)
    gl.uniform1i(loc('shadows'),2)
    gl.bindTexture(gl.TEXTURE_2D,track('Texture'))
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,1536,1024,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,atlas.data)
    const halos=new Float32Array(18),lampDistances=new Float64Array(lights.length)
    gl.activeTexture(gl.TEXTURE3)
    gl.uniform1i(loc('pavement'),3)
    gl.bindTexture(gl.TEXTURE_2D,track('Texture'))
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE_ALPHA,lightWidth,lightHeight,0,gl.LUMINANCE_ALPHA,gl.UNSIGNED_BYTE,pavementAtlas(lights,customStreet))
    gl.activeTexture(gl.TEXTURE1)
    const resolution=adaptiveResolution()
    let preset=software?softwarePreset:quality.balanced,W=0,H=0,rw=0,rh=0,reflect=false
    function resetAfterFailure(){
      // A performance retry skips the mirror pass entirely. Restore the
      // canvas and unwind any interrupted glass or rain state now.
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)
      gl.viewport(0,0,W,H)
      gl.cullFace(gl.BACK)
      gl.disable(gl.CULL_FACE)
      gl.disable(gl.BLEND)
      gl.disable(gl.DEPTH_TEST)
      gl.bindTexture(gl.TEXTURE_2D,noise)
    }
    function resize() {
      if(!cleanup.length)throw new Error('Renderer disposed')
      const w=canvas.clientWidth||canvas.width,h=canvas.clientHeight||canvas.height
      const scale=resolution.scale*min(globalThis.devicePixelRatio||1,preset[0],Math.sqrt(preset[1]/max(1,w*h)))
      const width=max(1,floor(w*scale)),height=max(1,floor(h*scale))
      // Keep a disabled mirror distinct from a real 1×1 attachment.
      const sw=preset[2]?max(1,floor(width*preset[2])):0
      const sh=preset[2]?max(1,floor(height*preset[2])):0
      if(W===width && H===height && sw===rw && sh===rh)return
      canvas.width=W=width;canvas.height=H=height;rw=sw;rh=sh
      reflect=preset[2]>0
      if(!reflect)return
      try {
        setTexture(mirror,rw,rh,null)
        gl.bindRenderbuffer(gl.RENDERBUFFER,depth)
        gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,rw,rh)
        // A disabled mirror keeps its last color and depth storage until disposal.
        if(stats){stats.width=rw;stats.height=rh}
        gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,mirror,0)
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth)
        reflect=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE
        gl.bindFramebuffer(gl.FRAMEBUFFER,null)
      }catch(error){
        // Retry the full attachment setup even at the same dimensions.
        rw=rh=0
        reflect=false
        resetAfterFailure()
        throw error
      }
    }
    const follow=createChase([...world.buildings,...world.roadside,...(world.quayFixtures||[])])
    const driftFx=createDriftEffects()
    let fxBuffer,fxUncount
    cleanup.push(()=>{fxUncount?.();driftFx.reset()})
    function prepareEffects(state,settings,view,cx,cz){
      driftFx.advance(state,!Number.isFinite(settings.inspectAngle)&&settings.driftEffects!==false)
      const fx=driftFx.geometry(view,cx,cz,(preset===quality.performance||preset===softwarePreset))
      if(!fx.data.length)return fx
      if(!fxBuffer)fxBuffer=track('Buffer')
      gl.bindBuffer(gl.ARRAY_BUFFER,fxBuffer)
      gl.bufferData(gl.ARRAY_BUFFER,fx.data,gl.DYNAMIC_DRAW)
      fxUncount?.()
      fxUncount=stats?.uploaded('driftFx',fx.data.byteLength)
      return fx
    }
    function drawEffects(first,count){
      if(!count)return
      gl.uniform4f(object,0,0,0,1)
      gl.uniform4f(mode,0,0,0,+reflect)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
      gl.depthMask(false)
      try{
        bind(fxBuffer)
        gl.drawArrays(gl.TRIANGLES,first,count)
        stats?.submit(count)
      }finally{
        gl.depthMask(true)
        gl.disable(gl.BLEND)
      }
    }
    const distantIds=new Set()
    let ferryDraw,exhaustDraw
    function render(state,settings={},frameGapMs) {
      if(!cleanup.length)throw new Error('Renderer disposed')
      // Bound reuse to one render, even on interrupted mirror/main passes.
      sharedSent=false
      const key=settings.quality
      const nextPreset=software?softwarePreset:typeof key==='string' && Object.prototype.hasOwnProperty.call(quality,key)
        ?quality[key]:quality.balanced
      const adaptive=nextPreset===quality.balanced||nextPreset===quality.performance
      resolution.sample(adaptive?frameGapMs:undefined,preset!==nextPreset)
      if(preset!==nextPreset||!state.opponents?.length)distantIds.clear()
      preset=nextPreset
      resize()
      const {x,z,heading,speed=0,time=0,checkpoint}=state
      const night=+(settings.time==='night'),wet=+(settings.weather==='rain')
      const exhaustActive=customStreet&&state.turboActive===true&&speed>5&&!state.brake&&
        !Number.isFinite(settings.inspectAngle)&&settings.driftEffects!==false;
      if(customStreet)gl.uniform4f(streetFx,...neonStyle(state.neonId).rgb,+exhaustActive);

      const a=sin(heading),b=cos(heading)
      const angle=heading+settings.inspectAngle
      // Reserve space for inspection controls on short landscape screens.
      // Use CSS height so high-DPI and budget scaling keep the same framing.
      const fit=settings.inspectFit===true
        ?min((W/H)/1.5,.76+.24*max(0,min(1,((canvas.clientHeight||H)-320)/220))):1
      const {cx,cz,height,pitch,zoom,view}=Number.isFinite(settings.inspectAngle)
        ? {cx:x-4.4*sin(angle),cz:z-4.4*cos(angle),height:settings.inspectCabin?1.63:1.37,pitch:settings.inspectCabin?.135:.145,zoom:(settings.inspectCabin?5.25:1.96)*fit,view:angle}
        : follow(state,W/H)
      gl.uniform2f(facing,sin(view),cos(view))
      const roll=state.wheelAngle||0
      const palette={'AI 1':[.065,.57,.65,1],'AI 2':[.17,.31,.83,1],'AI 3':[.72,.75,.78,1]}
      const style=paintStyle(state.paintId)
      if(state.carId!=='CAR-002'&&customHarbor){customHarbor.gpu.release();customHarbor=undefined}
      const model=state.carId==='CAR-002'?loadHarbor(style):{body:car,glass}
      const player={state,paint:state.carId==='CAR-002'?[0,0,0,0]:style.rgb,...model}
      // At 720p / zoom 1.96 a 1.5 m body projects to about 66/59/53 px
      // at 16/18/20 m. Push the switch out for taller buffers and tighter
      // lenses. Return 2 m closer to avoid toggling in a close pursuit.
      const cutoff=preset[4]*max(1,H*zoom/(720*1.96))
      const seenRivals=new Set()
      const rivals=(Array.isArray(state.opponents)?state.opponents:[]).filter(o=>{
        if(typeof o?.id!=='string'||!Object.prototype.hasOwnProperty.call(palette,o.id)||
           seenRivals.has(o.id)||![o.x,o.z,o.heading].every(Number.isFinite))return false
        seenRivals.add(o.id)
        return true
      }).map(state=>{
        const distance=hypot(state.x-cx,state.z-cz)
        const distant=distance>=cutoff-(distantIds.has(state.id)?2:0)
        if(distant)distantIds.add(state.id)
        else distantIds.delete(state.id)
        return {state,distance,paint:palette[state.id],body:distant?distantCar:car,glass}
      })
      for(const id of distantIds)if(!seenRivals.has(id))distantIds.delete(id)
      // Rasterize road contacts only for nearby opponents, independently
      // of visibility (a car just outside the view can still cast a light pool).
      const nearby=rivals.filter(v=>hypot(v.state.x-x,v.state.z-z)<90)
      gl.uniform4f(rivalInfo,...Array.from({length:3},(_,i)=>+!!nearby[i]?.state.brake),nearby.length)
      for(let i=0;i<nearby.length;i++){
        const p=nearby[i].state
        gl.uniform4f(rivalPos[i],p.x,p.z,sin(p.heading),cos(p.heading))
      }
      // Only consecutive poses can reuse the uniform array. An intervening
      // rival can reorder equidistant fixtures, even for a stationary player.
      let haloX=NaN,haloZ=NaN
      function carPose(v,k){
        const p=v.state,sa=sin(p.heading),ca=cos(p.heading)
        const turn=.47*max(-1,min(1,p.steer||0))/(1+min(1,abs(p.speed||0)/40)*1.8)
        gl.uniform2f(axle,sin(turn),cos(turn))
        gl.uniform4f(vehicle,p.x,p.z,sa,ca)
        gl.uniform4f(object,p.x,p.z,sa,ca)
        gl.uniform4f(livery,...v.paint)
        gl.uniform4f(mode,k,p.wheelAngle||0,+!!p.brake,+reflect)
        if(night){
          if(haloX!==p.x||haloZ!==p.z){
            haloUniforms(lights,p.x,p.z,halos,lampDistances)
            haloX=p.x
            haloZ=p.z
          }
          gl.uniform3fv(lamps,halos)
        }
      }
      gl.uniform4f(camera,cx,height,cz,time%4096)
      gl.uniform4f(lens,zoom*H/W,zoom,sin(pitch),cos(pitch))
      carPose(player,0)
      const visible=blocks.filter(p=>hypot(x-p.x,z-p.z)<preset[3]+74 && (p.x-cx)*sin(view)+(p.z-cz)*cos(view)>-108)
      // Approximate the view two seconds ahead (up to 64 m), including
      // reverse travel. The prediction never changes current visibility.
      function predict(required,space){
        const lead=max(-64,min(64,speed*2)),dx=lead*a,dz=lead*b
        const test=viewTest(cx+dx,height,cz+dz,view,pitch,zoom*H/W,zoom,false)
        let best,distance=preset[3]+74
        for(const p of blocks){
          if(required.has(p)||p.byteLength>space)continue
          const d=hypot(x+dx-p.x,z+dz-p.z)
          if(d<distance&&(p.x-cx-dx)*sin(view)+(p.z-cz-dz)*cos(view)>-108&&test(p.bounds)&&p.spans.some(test)){
            best=p
            distance=d
          }
        }
        return best
      }
      const plan=cache?.prepare(visible,viewTest(cx,height,cz,view,pitch,zoom*H/W,zoom,false),
        reflect&&viewTest(cx,height,cz,view,pitch,zoom*H/W,zoom,true),abs(speed)>.5&&predict)
      const pass=k=>gl.uniform4f(mode,k,roll,+!!state.brake,+reflect)
      const ferry=settings.coastalAmbience===true&&!Number.isFinite(settings.inspectAngle)?coastalFerryPose(world,time):null
      function drawFerry(inView){
        if(!ferry||hypot(ferry.x-cx,ferry.z-cz)>preset[3]+44||
           !inView({x:ferry.x,z:ferry.z,y:2.6,w:12,h:3.3,d:12}))return
        if(!ferryDraw)ferryDraw=upload('coastalFerry',ferryMesh())
        gl.uniform4f(object,ferry.x,ferry.z,sin(ferry.heading),cos(ferry.heading))
        ferryDraw()
        gl.uniform4f(object,0,0,0,1)
      }
      function scenery(mirrored=false){
        const inView=viewTest(cx,height,cz,view,pitch,zoom*H/W,zoom,mirrored)
        gl.uniform4f(object,0,0,0,1)
        street(inView)
        if(plan)plan.draw(mirrored)
        else for(const p of visible)if(inView(p.bounds))p.draw(inView)
        drawFerry(inView)
        return inView
      }
      function carsInView(mirrored=false){
        const rivalView=viewTest(cx,height,cz,view,pitch,zoom*H/W,zoom,mirrored)
        // Broad conservative world-axis bounds cover every heading/steering.
        return [player,...rivals.filter(v=>{
          const p=v.state
          return v.distance<preset[5] && rivalView({x:p.x,y:.75,z:p.z,w:2.36,h:.8,d:2.36})
        })]
      }
      function opaqueCars(list,k){
        for(const v of list){carPose(v,k);v.body()}
      }
      function glazedCars(list,k,mirrored=false){
        gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
        gl.enable(gl.CULL_FACE)
        const ordered=[...list].sort((u,v)=>hypot(v.state.x-cx,v.state.z-cz)-hypot(u.state.x-cx,u.state.z-cz))
        for(const v of ordered){
          carPose(v,k)
          gl.cullFace(mirrored?gl.FRONT:gl.BACK);v.glass()
          gl.cullFace(mirrored?gl.BACK:gl.FRONT);v.glass()
        }
        gl.cullFace(gl.BACK);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND)
        carPose(player,k)
      }
      function drawExhaust(k){
        if(!exhaustActive)return;
        if(!exhaustDraw)exhaustDraw=upload('exhaustFx',exhaustMesh());
        carPose(player,k);
        gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        try{exhaustDraw()}finally{gl.depthMask(true);gl.disable(gl.BLEND)}
      }
      stats?.begin(preset===quality.high?'high':preset===quality.performance?'performance':'balanced',visible.length)
      try {
        gl.bindTexture(gl.TEXTURE_2D,noise)
        if(reflect){
          gl.enable(gl.DEPTH_TEST)
          gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,rw,rh)
          gl.clearColor(...(night?[.12,.17,.32]:[.54,.73,.87]),1)
          gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
          gl.uniform4f(env,rw,rh,night,wet)
          pass(1);scenery(true)
          // Draw the moving vehicle into the existing wet planar mirror.
          // Mirror reverses winding; preserve the original glass ordering.
          if(wet){
            const mirrored=carsInView(true)
            opaqueCars(mirrored,1.25)
            glazedCars(mirrored,1.25,true)
            drawExhaust(1.25)
          }
          gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,mirror)
        }
        stats?.main()
        gl.viewport(0,0,W,H)
        gl.clear(gl.DEPTH_BUFFER_BIT)
        gl.uniform4f(env,W,H,night,wet)
        gl.disable(gl.DEPTH_TEST);pass(2);screen()
        gl.enable(gl.DEPTH_TEST);pass(-1)
        const mainView=scenery()
        pass(0);ground(mainView)
        const fx=prepareEffects(state,settings,view,cx,cz)
        drawEffects(0,fx.marksCount)
        const cars=carsInView()
        opaqueCars(cars,0)
        carPose(player,0)
        if(checkpoint?.parking)drawBay(checkpoint,state.mission?.aligned)
        else if(checkpoint) {
          gl.uniform4f(object,checkpoint.x,checkpoint.z,a,b)
          gl.uniform4f(mode,0,checkpoint.radius||11,0,+reflect);gate()
        }
        else if(!state.mission&&!Number.isFinite(settings.inspectAngle)&&Array.isArray(settings.contacts)&&settings.contacts.length)
          drawContacts(settings.contacts,x,z,cx,cz,height,view,pitch,zoom)
        // Convex glazing, +Z projection. Far CCW panes first, near CW last.
        // Opaque seats, dashboard, pillars and markers are already depth-tested.
        glazedCars(cars,0)
        drawExhaust(0)
        drawEffects(fx.marksCount,fx.smokeCount)
        if(wet){
          gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND)
          gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);pass(3);screen()
          gl.disable(gl.BLEND)
        }
      }catch(error){
        resetAfterFailure()
        throw error
      }
      stats?.finish()
      plan?.finish()
    }
    function diagnostics(){
      if(!stats)return null
      const status=cache?.snapshot()
      const result=stats.snapshot(canvas,gl,reflect,status?.residentChunks??blocks.length)
      result.resolutionScale=resolution.scale
      if(status)result.stream=status
      return result
    }
    stats?.ready()
    return {render,resize,dispose,diagnostics,mode:software?'software':'webgl'}
  }catch(error){dispose();throw error}
}
