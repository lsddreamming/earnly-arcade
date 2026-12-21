import {createMeridianWorld} from './street-racing-meridian.js'
// Provisional Bayglass Coast blockout, metres. +x east, +z inland, +y up.
// IDs and both rings follow the 1.0 catalogue. Coordinates are local to this scene.
const nodes = [
  ['HB-1', 'Dock Gate',        0,   0],
  ['HB-2', 'Crane Row',        0, 180],
  ['HB-3', 'Warehouse Yard',   0, 360],
  ['HB-4', 'Seawall Lookout',228, 360],
  ['HB-5', 'Ferry Plaza',    228, 180],
  ['HB-6', 'Pier Garage',    228,   0],
  ['DT-1', 'Canal Plaza',    408, 180],
  ['DT-2', 'Market Square',  408, 360],
  ['DT-3', 'Skybridge',      636, 360],
  ['DT-4', 'Neon Avenue',    636, 180],
  ['DT-5', 'Civic Circle',   636,   0],
  ['DT-6', 'Central Garage', 408,   0],
].map(([id, name, x, z]) => ({ id, name, x, z, district: id.slice(0,2) }));

const bounds = { minX: -32, maxX: 690, minZ: -35, maxZ: 420 };
const roads = [];
function street(id, a, b, width = 14, from = null, to = null) {
  roads.push({ id, a, b, width, from, to });
}
function connect(from, to, width = 18) {
  const a = nodes.find(n => n.id === from);
  const b = nodes.find(n => n.id === to);
  street(from + '/' + to, [a.x,a.z], [b.x,b.z], width, from, to);
}
for (const district of ['HB', 'DT']) {
  for (let i = 1; i <= 6; ++i) connect(district + '-' + i, district + '-' + (i%6 + 1));
}
connect('HB-5','DT-1',22);
// Seawall Lookout to Market Square. Leave both original rings intact.
connect('HB-4','DT-2',18);
street('HB-foundry', [114,0], [114,360]);
street('HB-dock', [0,180], [228,180], 18);
street('HB-service', [0,90], [114,90]);
street('HB-depot', [114,270], [228,270]);
street('DT-tram', [522,0], [522,360], 20);
street('DT-market', [408,270], [636,270]);
street('DT-central', [408,180], [636,180], 18);
street('DT-plaza', [408,90], [636,90]);

// Rectangles use their centre and full extents. The two solid causeways divide
// three canal reaches so collision and rendering agree without vertical layers.
const water = [
  { x:-432, z:0, w:800, d:2200 },
  { x:768, z:-435, w:1600, d:800 },
  { x:318, z:62, w:72, d:194 },
  { x:318, z:270, w:72, d:138 },
  { x:318, z:410, w:72, d:58 },
  { x:234, z:407, w:96, d:58 },
];
const buildings = [];
function block(kind,x,z,w,d,h,color) {
  buildings.push({kind,x,z,w,d,h,color});
}
const slate = '#415966', brick = '#98513b', ochre = '#c58642', mist = '#8ca3a3';
const cargo = [brick, '#297079', ochre, '#465886', '#b04c35'];
function stack(x,z,count,offset) {
  for (let i=0;i<count;i++) {
    const index = i + offset;
    block('container', x+i*4, z, 3.2, 12, 2.9*(1 + index%3), cargo[index%cargo.length]);
  }
}

// Quay sheds and stacks, with open aprons at the starts of each block.
block('warehouse',44,50,52,48,12,slate);
stack(78,39,5,1);
stack(78,57,4,2);
block('warehouse',72,136,50,48,17,mist);
stack(20,126,5,3);
stack(20,149,5,1);
block('garage',178,32,67,33,9,brick);
block('warehouse',163,113,63,77,15,slate);
stack(203,136,3,0);
stack(136,62,6,2);
block('warehouse',49,233,64,65,13,'#786d61');
block('warehouse',63,306,63,62,19,'#55747a');
stack(18,295,3,0);
stack(86,223,4,1);
stack(136,211,8,2);
stack(136,237,6,3);
block('office',194,227,34,51,21,'#31596c');
block('warehouse',173,316,73,49,11,brick);
block('warehouse',43,397,72,34,18,slate);
block('warehouse',136,398,66,32,12,ochre);
block('office',254,275,21,65,15,'#6a8383');
block('shop',254,108,20,59,8,brick);

// Street walls alternate short shops and stepped-height buildings around
// the central boulevard. Lower perimeter blocks leave plaza sightlines open.
const glass = ['#375466','#507686','#42546f','#526077','#536b71','#487881'];
const faces = ['#a58b74','#748d9a','#bab29e','#95645e','#69737a'];
for (let row = 0; row < 4; row++) {
  for (let col = 0; col < 2; col++) {
    const x = 408 + col*114, z = row*90;
    const i = row*2 + col;
    const setback = (row+col)%2 ? 6 : 0;
    block('tower',x+37+setback,z+41,35,42, [36,72,51,88,106,55,47,82][i],glass[i%6]);
    block('shop',x+79,z+28,28,23,7+i%3*3,faces[i%5]);
    block(i%2?'tower':'office',x+81,z+60,26,25, [23,39,45,61,33,69,30,48][i],glass[(i+2)%6]);
  }
}
block('garage',382,27,27,48,10,ochre);
block('office',380,104,24,57,23,mist);
block('shop',380,233,22,42,8,brick);
block('tower',380,311,27,48,49,glass[1]);
block('shop',454,393,86,30,9,brick);
block('office',564,394,48,32,34,mist);
block('tower',619,396,37,37,72,glass[3]);
for (let i=0;i<4;i++) {
  block('office',667,45+i*90,29,48,[22,51,34,68][i],faces[(i+2)%5]);
}

const {min,max,hypot,cos,sin}=Math
export function atRoad(roads,x,z,extra) {
  return roads.some(({a,b,width})=>{
    const dx=b[0]-a[0],dz=b[1]-a[1]
    const u=max(0,min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)))
    return hypot(x-a[0]-u*dx,z-a[1]-u*dz)<width/2+extra
  })
}

// One placement list for visuals, physical barriers and camera clearance.
const roadside=[]
for(const road of roads){
  const {a,b,width}=road
  const yaw=Math.atan2(b[0]-a[0],b[1]-a[1])
  const L=hypot(b[0]-a[0],b[1]-a[1]), n=Math.ceil(L/5)
  for(const side of [-1,1])for(let t=side===1?2:6;t<n;t+=8){
    // Leave both inside approaches at Skybridge clear for the return
    // toward Seawall or Neon Avenue. Visuals and collisions share positions.
    const k=(t+.5)*L/n
    const inside=side===1 && ((road.id==='DT-2/DT-3' && L-k<20) ||
      (road.id==='DT-3/DT-4' && k<20))
    const setback=inside ? 1.6 : 1.1
    const lateral=side*(width/2+setback)
    const x=a[0]+sin(yaw)*k+cos(yaw)*lateral
    const z=a[1]+cos(yaw)*k-sin(yaw)*lateral
    const px=x-side*2*cos(yaw)
    function place(kind,X,Z,size){
      if(atRoad(roads,X,Z,.55))return
      if([...buildings,...water,...roadside].some(o=>Math.abs(X-o.x)<o.w/2+.65 && Math.abs(Z-o.z)<o.d/2+.65))return
      roadside.push({kind,x:X,z:Z,w:size,d:size,yaw,side})
    }
    place('lamp',x,z,.45)
    if(px>340 || (px<0&&t%3===0))place('palm',x+3*sin(yaw),z+3*cos(yaw),.64)
  }
}
// Ground-level solids drawn separately by streets() and crane() in the
// renderer. Leave the space under the gantry open. The bollard's widest
// visible band is .63 m across. Neither kind belongs in the lamp pass.
const quayFixtures=[]
for(const z of [42,120,230,315])for(const dx of [-5,5])for(const dz of [-4,4]){
  quayFixtures.push({kind:'crane-foot',x:bounds.minX+9+dx,z:z+dz,w:2,d:3})
}
for(let k=0;k<20;k++){
  quayFixtures.push({kind:'bollard',x:bounds.minX+3,z:20*k,w:.63,d:.63})
}
// Seawall causeway railings sit at the edge of the canal water footprint.
// Their physical bounds are already within the water barrier, so no new
// invisible collisions are introduced on the 18 m asphalt or its shoulders.
for (const z of [338.84,381.16]) for (let i=0;i<12;i++) {
  quayFixtures.push({kind:'causeway-rail',x:285+i*6,z,w:6,d:.32,h:1.05,end:i===11,reflector:i%2===0});
}
export const world={nodes,roads,buildings,water,bounds,roadside,quayFixtures}

export const meridianWorld=createMeridianWorld(atRoad)
