// Original private practice destination; all coordinates in metres. The two
// districts share the normal driving model but no coastal career contracts.
export function createMeridianWorld(atRoad) {
  const nodes=[
    ['HB-1','Pulse Gate',0,0],['HB-2','Prism Avenue',0,150],
    ['HB-3','Helix Plaza',0,328],['HB-4','Skyline Bend',264,328],
    ['HB-5','Nova Junction',264,150],['HB-6','Circuit Garage',264,0],
    ['DT-1','Aurora Gateway',394,150],['DT-2','Spectrum Square',394,328],
    ['DT-3','Zenith Towers',690,328],['DT-4','Photon Boulevard',690,150],
    ['DT-5','Ion Plaza',690,0],['DT-6','Arc Station',394,0],
  ].map(([id,name,x,z])=>({id,name,x,z,district:id.slice(0,2)}));
  const bounds={minX:-72,maxX:760,minZ:-65,maxZ:410},roads=[];
  const street=(id,a,b,width,from=null,to=null)=>roads.push({id,a,b,width,from,to});
  const connect=(from,to,width)=> {
    const a=nodes.find(n=>n.id===from),b=nodes.find(n=>n.id===to);
    street(from+'/'+to,[a.x,a.z],[b.x,b.z],width,from,to);
  };
  for(const district of ['HB','DT'])for(let i=1;i<=6;i++)connect(district+'-'+i,district+'-'+(i%6+1),26);
  connect('HB-5','DT-1',30);
  street('pulse-express',[0,150],[264,150],26);
  street('prism-axis',[132,0],[132,328],24);
  street('helix-link',[0,240],[132,240],20);
  street('nova-link',[132,80],[264,80],20);
  street('aurora-diagonal',[394,0],[690,328],26);
  street('ion-diagonal',[394,328],[690,0],24);
  street('spectrum-express',[394,150],[690,150],28);
  const buildings=[],roadside=[];
  // Conservative clearance accounts for the entire rectangular tower base,
  // not just the centre. Every tower leaves a pavement margin beyond roads.
  const add=(x,z,w,d,h,variant)=>{
    if(x-w/2<bounds.minX+3||x+w/2>bounds.maxX-3||z-d/2<bounds.minZ+3||z+d/2>bounds.maxZ-3)return;
    if(atRoad(roads,x,z,Math.hypot(w,d)/2+3))return;
    if(buildings.some(b=>Math.abs(x-b.x)<(w+b.w)/2+3&&Math.abs(z-b.z)<(d+b.d)/2+3))return;
    buildings.push({kind:'future',x,z,w,d,h,variant,color:['#24364e','#303951','#284653','#414267'][variant%4]});
  };
  // Signature avenue: deliberately arranged towers in distinct silhouettes.
  for(let k=0;k<8;k++){
    add(-42,16+k*48,37,35,[57,82,105,62,112,77,93,65][k],k%4);
    add(37,37+k*44,34,34,[84,56,102,70,96,54,114,70][k],(k+1)%4);
  }
  for(let j=0;j<10;j++)for(let i=0;i<17;i++){
    const x=32+i*43,z=-36+j*43,seed=(i*11+j*19)%23;
    add(x,z,25+(seed%3)*4,26+(seed%4)*3,25+seed*4,(seed+i)%4);
  }
  // Smaller arcades and podiums occupy the gaps between the high towers.
  // The 2-pass placement fills each half without crowding every intersection.
  for(let j=0;j<18;j++)for(let i=0;i<33;i++){
    const x=-47+i*24,z=-42+j*24,seed=(i*13+j*7)%17;
    if(seed%3===0||buildings.length>=92)continue;
    add(x,z,17+seed%3*2,17+seed%4*2,13+seed%6*4,seed%4);
  }
  for(const {a,b,width} of roads){
    const yaw=Math.atan2(b[0]-a[0],b[1]-a[1]),L=Math.hypot(b[0]-a[0],b[1]-a[1]);
    for(const side of [-1,1])for(let k=side===-1?21:33;k<L-15;k+=38){
      const x=a[0]+Math.sin(yaw)*k+Math.cos(yaw)*side*(width/2+1.3);
      const z=a[1]+Math.cos(yaw)*k-Math.sin(yaw)*side*(width/2+1.3);
      if(atRoad(roads,x,z,.8)||[...buildings,...roadside].some(o=>Math.abs(x-o.x)<o.w/2+1&&Math.abs(z-o.z)<o.d/2+1))continue;
      roadside.push({kind:'lamp',x,z,w:.45,d:.45,yaw,side});
    }
  }
  // High-clearance illuminated landmark gateways. Exact post footprints live
  // in the same roadside collision list; the span clears all cars/cameras.
  const gates=[];
  for(const candidate of [{x:0,z:110,yaw:0},{x:198,z:328,yaw:Math.PI/2},{x:690,z:242,yaw:0}]){
    const {x,z,yaw}=candidate,span=17.8;
    const feet=[-1,1].map(side=>({kind:'gate-foot',x:x+Math.cos(yaw)*span*side,z:z-Math.sin(yaw)*span*side,w:1.15,d:1.15,yaw,side}));
    if(feet.some(p=>atRoad(roads,p.x,p.z,1)||[...buildings,...roadside].some(b=>Math.abs(p.x-b.x)<b.w/2+1.4&&Math.abs(p.z-b.z)<b.d/2+1.4)))continue;
    gates.push({...candidate,span});
    roadside.push(...feet);
  }
  return {cityId:'meridian',cityName:'Neon Meridian',practiceRaceTitle:'Meridian Circuit',
    districtNames:{HB:'Pulse District',DT:'Aurora Quarter'},
    nodes,roads,buildings,roadside,bounds,gates,water:[],quayFixtures:[]};
}
