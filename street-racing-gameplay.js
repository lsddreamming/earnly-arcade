// Offline, in-memory driving. No progression, reward or identity authority.
const HZ = 120;
const STEP = 1 / HZ;
const STOP_TICKS = HZ * 0.75;
// Shared compact envelope in metres. Include bumpers, mirrors and low
// façade trim beyond the nominal map boxes.
const HALF_WIDTH = 1.08, HALF_LENGTH = 2.14, TRIM = .38;
// Reduce forward rolling resistance on roadside surfaces, not service braking
// or deliberate reverse. The road still offers full speed and better grip.
const OFFROAD_FORWARD_DRAG = .20, OFFROAD_BRAKE_DRAG = 1.2;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const analog = (v, lo = 0) => Number.isFinite(+v) ? clamp(+v, lo, 1) : 0;
const angleTo = (a,b) => Math.atan2(b.x - a.x, b.z - a.z);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// Two local models. Handling and geometry live here, ownership in career.
function compact(id, name, stats) {
  return Object.freeze({id, name, tier:'F', stats:Object.freeze(stats),
    speedLimit:42 + .5*(stats.speed-40)});
}
export const practiceCars = Object.freeze([
  compact('CAR-001','Bayline Scout',
    {speed:40, acceleration:44, handling:59, braking:66, offroad_traction:48}),
  compact('CAR-002','Bayline Harbor',
    {speed:43, acceleration:46, handling:64, braking:67, offroad_traction:50}),
]);

// Practice bypasses career unlocks. Use the actual Dock Gate and warehouse
// landmarks in the objective, not the catalog's schematic node numbers.
const freight = {
  id:'MIS-HB-02', title:'First Freight', contact:'Mara Vale',
  route:['HB-6','HB-1','HB-2','HB-3'], stops:[1,3], limit:60, radius:9,
  tasks:[null,'Load crate','Protect cargo','Unload crate'],
};
// Meet Theo at the end of City Welcome. Follow actual Downtown streets.
const market = {
  id:'MIS-DT-02', title:'Market Morning', contact:'Theo Cross',
  route:['DT-1','DT-2','DT-3','DT-4','DT-5'], stops:[1,4], limit:75, radius:9,
  tasks:[null,'Load market boxes','Cross Skybridge','Pass Neon Avenue','Deliver fresh boxes'],
};
// Three distinct collections lead back to the actual Pier Garage (HB-6).
const pickup = {
  id:'MIS-HB-03', title:'Pier Pickup', contact:'Mara Vale',
  route:['HB-2','HB-3','HB-4','HB-5','HB-6'], stops:[1,2,3,4], limit:75, radius:9,
  tasks:[null,'Collect parcel 1/3','Collect parcel 2/3','Collect parcel 3/3','Hand in parcels'],
};
// Scenic mission: two unique discovery locations in a prescribed order.
// No time pressure; both discoveries require an actual stopped visit on road.
const discovery = {
  id:'MIS-HB-05', title:'Shoreline Discovery', contact:'Mara Vale',
  route:['HB-3','HB-4','HB-5'], stops:[1,2], radius:9,
  tasks:[null,'Discover Seawall Lookout','Discover Ferry Plaza'],
};
// Closed-course bays centred on two real junctions, approached along the
// waterfront and then the eastbound dock road. Radius is for guidance only.
const parking = {
  id:'MIS-HB-04', title:'Crane Row Precision', contact:'Mara Vale',
  route:['HB-1','HB-2','HB-5'], stops:[1,2], limit:90, radius:9,
  tasks:[null,'Park at Crane Row','Park at Ferry Plaza'],
  headings:[0,Math.PI/2], halfWidth:2, halfLength:3.75,
};

function parkingCue(s,cp,near,braking) {
  const b = cp.parking, m = s.mission;
  const angle = Math.abs(wrap(s.heading-b.heading));
  const sin = Math.sin(b.heading), cos = Math.cos(b.heading);
  const dx = s.x-cp.x, dz = s.z-cp.z;
  const lateral = dx*cos-dz*sin, forward = dx*sin+dz*cos;
  // Project the entire collision envelope onto both bay axes. A mirror
  // or bumper across the line invalidates the pose even with a centred axle.
  const c = Math.abs(Math.cos(angle)), a = Math.abs(Math.sin(angle));
  // Subtracting 180 m or 228 m can round exact contact just outside the line.
  const roundoff = 1e-12;
  const fitsWidth = Math.abs(lateral)+c*HALF_WIDTH+a*HALF_LENGTH <= b.halfWidth+roundoff;
  const fitsLength = Math.abs(forward)+c*HALF_LENGTH+a*HALF_WIDTH <= b.halfLength+roundoff;
  const facing = angle <= Math.PI/15+roundoff; // 12 degrees along the arrow
  m.aligned = facing && fitsWidth && fitsLength;
  if (!near) return parking.tasks[m.index];
  if (!facing) return 'Face the arrow';
  if (!fitsWidth) return lateral > 0 ? 'Move left inside bay' : 'Move right inside bay';
  // The bay only accepts a fully contained, stationary car. A short
  // corrective run can use up the entire bay before the driver brakes.
  // Aim at centre with service braking plus a short response allowance.
  if (!fitsLength && s.speed>0) {
    const stop = 125*Math.log1p(.004*s.speed*s.speed/(braking+.9));
    // While rolling in, allow more time to react. Bound the extra lead
    // by the bumper clearance so a prompt brake still reaches the bay.
    // Reserve one physics tick for discrete braking at low speed.
    const clearance = b.halfLength-c*HALF_LENGTH-a*HALF_WIDTH;
    const lead = Math.min(.25*s.speed, clearance/c - s.speed*STEP);
    if (s.brake || forward + c*(stop + Math.max(.15*s.speed,lead)) >= 0) return 'Brake to a stop';
    // Give the driver a chance to lift before the brake cue. Only suggest
    // coasting when road drag alone would still carry us past the centre.
    const coast = 125*Math.log1p(.004*s.speed*s.speed/.9);
    if (!s.offroad && forward + c*(coast-s.speed*STEP) >= 0) return 'Release Gas and coast';
  }
  // Recover from a forward overshoot while already reversing toward the bay.
  // Gas decelerates backwards travel at 12 m/s²; holding Rev instead
  // accelerates backwards. Offer the lift and stop cues before the bumper
  // crosses the near edge, without altering the actual car or hold rule.
  if (!fitsLength && forward>0 && s.speed<0) {
    const speed = -s.speed;
    const stop = 125*Math.log1p(.004*speed*speed/(12+.9));
    const clearance = b.halfLength-c*HALF_LENGTH-a*HALF_WIDTH;
    const lead = Math.min(.25*speed, clearance/c-speed*STEP);
    if (forward-c*(stop+Math.max(.15*speed,lead)) <= 0)
      return s.brake ? 'Release Rev, then tap Gas' : 'Tap Gas to stop';
    const coast = 125*Math.log1p(.004*speed*speed/.9);
    if (!s.offroad && forward-c*(coast-speed*STEP) <= 0) return 'Release Rev and coast';
  }
  if (!fitsLength) return forward > 0 ? 'Reverse into bay' : 'Roll forward into bay';
  return s.speed < 0 ? (s.brake ? 'Release Rev, then tap Gas' : 'Tap Gas to stop') : 'Brake to a stop';
}

const lessons = [
  {
    id: 'MIS-HB-01', title: 'Dockside Orientation', contact: 'Mara Vale',
    route: ['HB-1','HB-2','HB-3','HB-4','HB-5','HB-6','HB-1'],
    stops: [2,5,6],
  },
  {
    id: 'MIS-DT-01', title: 'City Welcome', contact: 'Theo Cross',
    route: ['DT-1','DT-2','DT-3','DT-4','DT-5','DT-6','DT-1'],
    stops: [1,4],
  },
  freight,
  market,
  pickup,
  parking,
  discovery,
];

function onRoad(roads, x, z) {
  for (const {a,b,width} of roads) {
    const dx = b[0]-a[0], dz = b[1]-a[1];
    const t = clamp(((x-a[0])*dx + (z-a[1])*dz)/(dx*dx+dz*dz),0,1);
    if ((x-a[0]-dx*t)**2 + (z-a[1]-dz*t)**2 <= width**2/4) return true;
  }
  return false;
}

// Street fixtures need a narrow-phase test: an angled car's world-axis
// bounding box includes large empty triangles next to its actual bumpers.
// Retain the conservative compact envelope, but orient it with the car.
function rectangle(x,z,yaw,w,d) {
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return [[-w,-d],[w,-d],[w,d],[-w,d]].map(([u,v])=>[x+u*c+v*s,z-u*s+v*c]);
}
function convexHull(points) {
  const ordered=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const half=list=>{
    const hull=[];
    for (const p of list) {
      while(hull.length>1 && cross(hull.at(-2),hull.at(-1),p)<=0) hull.pop();
      hull.push(p);
    }
    hull.pop();
    return hull;
  };
  return [...half(ordered),...half(ordered.reverse())];
}
// SAT over both polygons. The swept hull encloses the straight motion and
// the tiny rotational arc is enclosed by its sagitta (added to projections).
// A tangent contact without penetration is legal; no oversized post padding.
function sweptPostHits(old,x,z,heading,post,arc) {
  const hull=convexHull([
    ...rectangle(old.x,old.z,old.heading,HALF_WIDTH,HALF_LENGTH),
    ...rectangle(x,z,heading,HALF_WIDTH,HALF_LENGTH),
  ]);
  for (const poly of [hull,post]) for(let i=0;i<poly.length;i++) {
    const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dz=b[1]-a[1];
    const n=Math.hypot(dx,dz);
    if(n<1e-12) continue;
    const nx=-dz/n,nz=dx/n;
    const A=hull.map(p=>p[0]*nx+p[1]*nz),B=post.map(p=>p[0]*nx+p[1]*nz);
    if(Math.max(...A)+arc<=Math.min(...B) || Math.max(...B)+arc<=Math.min(...A))return false;
  }
  return true;
}

export function createGame(world, {carId='CAR-001', practiceTune} = {}) {
  // Only the private practice workshop supplies these fixed parts. Stock and
  // career callers do not change any driving coefficients.
  const turbo=practiceTune?.turbo===true, driftKit=practiceTune?.drift===true, brakeKit=practiceTune?.brakes===true;
  let speedLimit;
  let car, acceleration, braking, yawLimit, offroadGrip;
  // Both compacts share the collision envelope. Swapping their handling at
  // rest keeps pose, physics clock, wheel angle and sub-tick time intact.
  function fitCar(id) {
    const model = practiceCars.find(c => c.id === id);
    if (!model) return false;
    car = model;
    acceleration = 8.2 + .2*(car.stats.acceleration-44);
    braking = 15 + .15*(car.stats.braking-66) + (brakeKit?3:0);
    yawLimit = 1.95 + .02*(car.stats.handling-59) + (driftKit?.18:0);
    speedLimit=car.speedLimit+(turbo?7:0);
    offroadGrip = 9 + .25*(car.stats.offroad_traction-48);
    return true;
  }
  if (!fitCar(carId)) throw new RangeError('Unknown practice car');
  const {bounds, roads} = world;
  const nodes = new Map(world.nodes.map(n => [n.id, n]));
  const obstacles = [...world.buildings, ...world.water,...(world.roadside||[]),...(world.quayFixtures||[])].map(({x,z,w,d,kind,yaw},i) => {
    const pad = i < world.buildings.length ? TRIM : 0;
    // Use only the base footprints for posts and quay fixtures. Leave
    // overhead parts clear and keep the existing palm trunk footprint.
    const post = i>=world.buildings.length+world.water.length &&
      (kind==='lamp'||kind==='palm'||kind==='crane-foot'||kind==='bollard'||kind==='gate-foot')
      ? rectangle(x,z,yaw||0,w/2,d/2) : null;
    return post
      ? {left:Math.min(...post.map(p=>p[0])),right:Math.max(...post.map(p=>p[0])),
         min:Math.min(...post.map(p=>p[1])),max:Math.max(...post.map(p=>p[1])),post}
      : {left:x-w/2-pad,right:x+w/2+pad,min:z-d/2-pad,max:z+d/2+pad};
  });
  function blocked(x,z,heading,aligning=false) {
    // Sweep the projected body from the last accepted pose to the candidate.
    // Max angular step < .028 rad. Its corner arc deviates from the chord by
    // < .00024 m. Buildings/water retain the original conservative broad phase;
    // roadside poles use the swept oriented hull below.
    const a = Math.abs(Math.sin(state.heading)), b = Math.abs(Math.cos(state.heading));
    const c = Math.abs(Math.sin(heading)), d = Math.abs(Math.cos(heading));
    // The one grid adjustment can turn through any angle. Enclose the
    // whole swept car in a circle at each end of that short translation.
    const radius = aligning && Math.hypot(HALF_WIDTH,HALF_LENGTH);
    const oldX = radius || a*HALF_LENGTH + b*HALF_WIDTH, oldZ = radius || b*HALF_LENGTH + a*HALF_WIDTH;
    const newX = radius || c*HALF_LENGTH + d*HALF_WIDTH, newZ = radius || d*HALF_LENGTH + c*HALF_WIDTH;
    const left = Math.min(state.x-oldX,x-newX), right = Math.max(state.x+oldX,x+newX);
    const low = Math.min(state.z-oldZ,z-newZ), high = Math.max(state.z+oldZ,z+newZ);
    if (left < bounds.minX || right > bounds.maxX ||
        low < bounds.minZ || high > bounds.maxZ) return true;
    const arc = aligning ? 0 : Math.hypot(HALF_WIDTH,HALF_LENGTH) *
      (1-Math.cos(wrap(heading-state.heading)/2));
    for (const box of obstacles) {
      if (box.post && !aligning) {
        if (right+arc<=box.left || left-arc>=box.right || high+arc<=box.min || low-arc>=box.max) continue;
        if (sweptPostHits(state,x,z,heading,box.post,arc)) return true;
      } else if (right > box.left && left < box.right && high > box.min && low < box.max) return true;
    }
    return false;
  }

  const state = { time:0, mission:null, checkpoint:null };
  Object.defineProperty(state, 'carId', {get:() => car.id, enumerable:true});
  // Expose the fitted service brake strength to practice guidance only.
  // Workshop snapshots copy enumerable values, including the current car's tune.
  if (brakeKit) Object.defineProperty(state, 'brakeDeceleration', {get:() => braking, enumerable:true});
  function changeParkedCar(id) {
    return !state.mission && !state.offroad && !state.collision && state.speed === 0 && fitCar(id);
  }
  let ticks = 0, remainder = 0, impact = 0, reverseReady = true;
  let motionAngle = 0, lesson = null, startTick = 0, holdTicks = 0;
  let marketStage = 0, collected = 0, parked = 0, discovered = 0;
  let accelerated, steered, braked;
  function updateLocation() {
    state.district = state.x < 318 ? 'HB' : 'DT';
    state.offroad = !onRoad(roads,state.x,state.z);
  }

  function reset({stopInPlace=false} = {}) {
    if (state.mission?.status === 'active') {
      if (state.mission.contract)
        return finish('failed', 'Recovery ended the contract. Return to '+nodes.get(lesson.route[0]).name+'.');
      if (lesson === market) return finish('failed', 'Recovery ended Market Morning. Retry from Canal Plaza.');
      if (lesson === freight) return finish('failed', 'Recovery ended the delivery. Retry from Pier Garage.');
      if (lesson === pickup) return finish('failed', 'Recovery ended Pier Pickup. Retry from Crane Row.');
      if (lesson === parking) return finish('failed', 'Recovery ended parking. Retry from Dock Gate.');
      if (lesson === discovery) return finish('failed', 'Recovery ended discovery. Retry from Warehouse Yard.');
    }
    if (stopInPlace) {
      // Keep the collision-tested pose. Rotating here could sweep into a wall.
      state.speed = state.steer = state.drift = state.brake = 0;
      if(turbo)state.turboActive=false;
      motionAngle = state.heading;
      reverseReady = true;
      return;
    }
    spawnCar();
  }

  function spawnCar() {
    const active = state.mission?.status === 'active';
    const route = active ? lesson.route : lessons[0].route;
    const i = active ? state.mission.index : 1;
    const spawn = nodes.get(route[i-1]);
    motionAngle = angleTo(spawn, nodes.get(route[i]));
    Object.assign(state, {
      x:spawn.x, z:spawn.z, speed:0, steer:0, heading:motionAngle,
      brake:0, drift:0, collision:false, wheelAngle:0,
    });
    if(turbo)state.turboActive=false;
    impact = holdTicks = remainder = 0;
    reverseReady = true;
    updateLocation();
    if (active) {
      state.mission.hold = 0;
      describeTarget();
    }
  }

  // Only called on acceptance. Retain this car's physics clock and clear
  // its steering and sub-tick remainder for a simultaneous standing start.
  function alignPierGrid() {
    const dock = nodes.get('HB-1');
    if (state.mission || state.carId !== 'CAR-001' || state.speed !== 0 ||
        state.offroad || state.collision || Math.hypot(state.x-dock.x,state.z-dock.z) > 9 ||
        blocked(dock.x,dock.z,0,true)) return false;
    spawnCar();
    return true;
  }

  function describeTarget() {
    const m = state.mission;
    const node = nodes.get(lesson.route[m.index]);
    const requiresStop = lesson.stops.includes(m.index) ||
      (m.contract === true && m.index === lesson.route.length-1);
    state.checkpoint = { ...node, radius:lesson.radius ?? (requiresStop ? 11 : 15), requiresStop };
    if (lesson === parking) {
      m.aligned = false;
      state.checkpoint.parking = {
        heading:parking.headings[parked], halfWidth:parking.halfWidth, halfLength:parking.halfLength,
      };
    }
    Object.assign(m,{
      nextId:lesson.route[m.index+1] ?? null,
      targetId:node.id, targetName:node.name, requiresStop,
      instruction: lesson.tasks?.[m.index] ?? ((requiresStop ? 'Stop at ' : 'Drive through ') + node.name),
    });
  }

  function startMission(id, {preservePose=false} = {}) {
    const next = lessons.find(item => item.id === id);
    if (!next) return false;
    lesson = next;
    startTick = ticks;
    accelerated = steered = braked = false;
    // Practice stages the car. Career has already checked the first marker.
    state.mission = {
      id, title:lesson.title, contact:lesson.contact, status:'active',
      index:1, total:lesson.route.length, hold:0, elapsed:0,
    };
    if (lesson === market) marketStage = 1;
    if (lesson === freight || lesson === market) Object.assign(state.mission,{
      kind:'freight', limit:lesson.limit, cargo:'empty',
    });
    if (lesson === pickup) {
      collected = 0;
      Object.assign(state.mission,{kind:'parcel', limit:lesson.limit, parcels:collected});
    }
    if (lesson === discovery) {
      discovered = 0;
      Object.assign(state.mission,{kind:'discovery', discoveries:discovered});
    }
    if (lesson === parking) {
      parked = 0;
      Object.assign(state.mission,{kind:'parking', limit:lesson.limit, parked});
    }
    if (preservePose) {
      state.mission.contract = true;
      holdTicks = 0;
      describeTarget();
    } else spawnCar();
    return true;
  }

  function cancelMission() {
    lesson = state.checkpoint = state.mission = null;
    holdTicks = 0;
  }

  function finish(status, instruction) {
    if (lesson === parking) state.mission.aligned = false;
    Object.assign(state.mission,{
      status, instruction, nextId:null, targetId:null, targetName:null, requiresStop:false, hold:0,
    });
    state.checkpoint = null;
  }

  function checkObjective(throttle, brake) {
    const m = state.mission;
    const cp = state.checkpoint;
    m.elapsed = (ticks-startTick)/HZ;
    const delivery = lesson === freight || lesson === market, collecting = lesson === pickup;
    const precision = lesson === parking, exploring = lesson === discovery;
    const timed = delivery || collecting || precision;
    if (precision) {
      const expected = nodes.get(parking.route[parked+1]);
      if (m.id !== parking.id || m.kind !== 'parking' || m.limit !== parking.limit ||
          m.parked !== parked || m.index !== parked+1 || m.total !== parking.route.length ||
          m.hold !== holdTicks/STOP_TICKS || m.requiresStop !== true || m.targetId !== expected.id ||
          cp?.id !== expected.id || cp.x !== expected.x || cp.z !== expected.z ||
          cp.radius !== parking.radius || cp.requiresStop !== true ||
          cp.parking?.heading !== parking.headings[parked] ||
          cp.parking.halfWidth !== parking.halfWidth || cp.parking.halfLength !== parking.halfLength)
        return finish('failed', 'Invalid parking route. Retry from Dock Gate.');
    }
    if (collecting) {
      // The public HUD count and marker cannot substitute for recorded pickups.
      const expected = nodes.get(pickup.route[collected+1]);
      if (m.parcels !== collected || m.index !== collected+1 || m.total !== pickup.route.length ||
          !m.requiresStop || cp?.id !== expected.id || cp.x !== expected.x || cp.z !== expected.z ||
          cp.radius !== pickup.radius || m.targetId !== expected.id)
        return finish('failed', 'Invalid parcel route. Retry from Crane Row.');
    }
    if (exploring) {
      const expected = nodes.get(discovery.route[discovered+1]);
      if (m.id!==discovery.id || m.kind!=='discovery' || m.discoveries!==discovered ||
          m.index!==discovered+1 || m.total!==discovery.route.length || m.targetId!==expected?.id ||
          cp?.id!==expected?.id || cp.x!==expected.x || cp.z!==expected.z ||
          cp.radius!==discovery.radius || !cp.requiresStop || !m.requiresStop || m.hold!==holdTicks/STOP_TICKS)
        return finish('failed','Invalid discovery route. Retry from Warehouse Yard.');
    }
    if (lesson === market) {
      const expected = nodes.get(market.route[marketStage]);
      const stop = market.stops.includes(marketStage);
      if (m.id !== market.id || m.kind !== 'freight' || m.limit !== market.limit ||
          m.index !== marketStage || m.total !== market.route.length ||
          m.cargo !== (marketStage === 1 ? 'empty' : 'sealed') ||
          m.targetId !== expected.id || cp?.id !== expected.id ||
          cp.x !== expected.x || cp.z !== expected.z || cp.radius !== market.radius ||
          cp.requiresStop !== stop || m.requiresStop !== stop || m.hold !== holdTicks/STOP_TICKS)
        return finish('failed','Invalid market route. Retry from Canal Plaza.');
    }
    if (timed) {
      if (m.elapsed >= lesson.limit)
        return finish('failed', delivery ? 'Delivery time expired.' : lesson.title+' time expired.');
      if (delivery && m.index > 1 && state.collision) {
        m.cargo = 'damaged';
        return finish('failed', lesson === market ? 'Impact damaged the market boxes.' : 'Impact broke the crate seal.');
      }
    }
    if (timed || exploring) {
      // Allow backing up after an overshoot, but never skipping to a later marker.
      for (let i=m.index+1;i<lesson.route.length;i++) {
        const n = nodes.get(lesson.route[i]);
        if (Math.hypot(state.x-n.x,state.z-n.z) <= lesson.radius)
          return finish('failed', 'Missed '+cp.name+'. Retry from '+nodes.get(lesson.route[0]).name+'.');
      }
    }
    accelerated ||= throttle > .1 && state.speed > 1;
    steered ||= Math.abs(state.steer) > .1 && state.speed > 1;
    braked ||= brake > .1 && state.speed > 1;

    const inside = Math.hypot(state.x-cp.x, state.z-cp.z) <= cp.radius;
    if (m.requiresStop) {
      const instruction = precision ? parkingCue(state,cp,inside,braking) : lesson.tasks?.[m.index] ?? 'Stop at ' + cp.name;
      const stopped = inside && (!precision || m.aligned) && !state.collision &&
        (timed || exploring || m.contract ? state.speed === 0 && !state.offroad : Math.abs(state.speed) <= .35);
      holdTicks = stopped ? holdTicks + 1 : 0;
      m.hold = holdTicks / STOP_TICKS;
      m.instruction = stopped ? 'Hold still' : instruction;
      if (holdTicks < STOP_TICKS) return;
    } else if (!inside || state.collision || (delivery && state.offroad)) return;

    if (delivery) {
      if (m.index === 1) m.cargo = 'sealed';
      else if (m.cargo !== 'sealed') return finish('failed', 'No sealed crate.');
      else if (m.index === lesson.route.length-1) m.cargo = 'delivered';
      if (lesson === market) marketStage++;
    } else if (collecting) {
      if (m.index < m.total-1) m.parcels = ++collected;
    } else if (precision) {
      m.parked = ++parked;
    } else if (exploring) {
      m.discoveries = ++discovered;
    } else if (m.index === m.total-1 && !(accelerated && steered && braked)) {
      finish('failed', 'Retry and use the throttle, steering and brake.');
      return;
    }
    m.index++;
    m.hold = holdTicks = 0;
    if (m.index === m.total) finish('complete', lesson === market ? 'Fresh boxes delivered to Civic Circle.' : delivery ? 'Sealed crate delivered.' :
      collecting ? 'Three parcels delivered to Pier Garage.' :
      precision ? 'Parked in both bays.' : exploring ? 'Both shoreline landmarks discovered.' : 'Route complete');
    else describeTarget();
  }

  function tick(throttle, brake, steer, handbrake) {
    const s = state;
    if (![s.x,s.z,s.speed,s.heading,s.steer,s.drift].every(Number.isFinite)) {
      if (s.mission?.status === 'active') finish('failed', 'Invalid motion. Retry the route.');
      reset();
      return;
    }
    s.time = ++ticks / HZ;
    s.steer += (steer - s.steer) * (1 - Math.exp(-10 * STEP));
    s.brake = Math.max(brake,handbrake);
    // Only braking from forward motion requires release before reversing.
    // A coast or impact can stop the car later in this tick with Brake up.
    if (!brake) reverseReady = true;
    else if (s.speed > 0) reverseReady = false;
    let v = s.speed;
    const boost=turbo&&!brake&&throttle>0&&v>3?2.8*clamp((v-3)/8,0,1):0;
    if(turbo)s.turboActive=boost>.5;
    if (brake) {
      if (v > 0) v = Math.max(0, v-braking*brake*STEP);
      else if (reverseReady) v -= 5*brake*STEP;
    } else if (throttle) {
      if (v < 0) v = Math.min(0, v+12*throttle*STEP);
      else v += (acceleration+boost)*throttle*STEP;
    }
    const surfaceDrag = s.offroad
      ? (brake || v < 0 ? OFFROAD_BRAKE_DRAG : OFFROAD_FORWARD_DRAG)*Math.abs(v) : 0;
    const drag = 0.9 + v*v*.004 + surfaceDrag + (driftKit?4.1:6)*handbrake;
    s.speed = clamp(Math.sign(v)*Math.max(0,Math.abs(v) - drag*STEP), -9, speedLimit);
    const speed = Math.abs(s.speed);

    // Yaw is speed-limited. During a slide the travel vector trails the body.
    const slide = handbrake * clamp((speed-4)/7,0,1) * Math.abs(s.steer);
    s.drift += (slide-s.drift)*(1-Math.exp(-STEP*(slide>s.drift ? 9 : 4)));
    const yaw = Math.min(speed*.22, yawLimit/(1+speed*.035));
    const heading = wrap(s.heading + Math.sign(s.speed)*s.steer*yaw*(1+.7*s.drift)*STEP);
    const grip = (s.offroad ? offroadGrip : 20)/(1+8*s.drift);
    motionAngle += wrap(heading-motionAngle)*(1-Math.exp(-grip*STEP));
    motionAngle = wrap(motionAngle);

    const x = s.x + s.speed*Math.sin(motionAngle)*STEP;
    const z = s.z + s.speed*Math.cos(motionAngle)*STEP;
    if (blocked(x,z,heading)) {
      impact = HZ*.3;
      s.speed = 0;
      if(turbo)s.turboActive=false;
      s.drift = 0;
      motionAngle = s.heading;
    } else {
      // Roll only on accepted travel. Rendering frequency and pauses
      // must not change the position of the spokes.
      s.wheelAngle = (s.wheelAngle + s.speed*STEP/.345) % (2*Math.PI);
      s.heading = heading;
      s.x = x;
      s.z = z;
      if (impact > 0) impact--;
    }
    s.collision = impact > 0;
    updateLocation();
    if (s.mission?.status === 'active') checkObjective(throttle,brake);
  }

  function step(dt, input = {}) {
    if (!Number.isFinite(dt) || dt <= 0) return state;
    const throttle = analog(input.throttle), brake = analog(input.brake);
    const steer = analog(input.steer,-1), handbrake = analog(input.handbrake);
    // Limit catch-up after a suspended tab; caller can also pause by skipping step.
    remainder += Math.min(dt,.25)*HZ;
    while (remainder >= 1-1e-9) {
      remainder -= 1;
      tick(throttle,brake,steer,handbrake);
    }
    return state;
  }
  reset();
  return {state,step,reset,startMission,cancelMission,changeParkedCar,alignPierGrid};
}
