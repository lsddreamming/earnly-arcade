// The two lessons follow the directed district rings. Recovery can use any
// street in either direction, including crossings without a named landmark.
const cache = new WeakMap();
const distance = (a,b) => Math.hypot(b.x-a.x,b.z-a.z);
const position = ({x,z}) => ({x,z});
const bearing = (a,b) => Math.atan2(b.x-a.x,b.z-a.z);
const wrap = a => Math.atan2(Math.sin(a),Math.cos(a));
const clamp = (x,a,b) => Math.max(Math.min(a,b),Math.min(x,Math.max(a,b)));

// A one-nanometre tolerance merges roundoff at multi-street junctions.
const epsilon = 1e-9;
const cross = (x,z,u,v) => x*v-z*u;
function project(p,a,b) {
  const dx=b.x-a.x, dz=b.z-a.z;
  if (!dx || !dz) return {x:clamp(p.x,a.x,b.x),z:clamp(p.z,a.z,b.z)};
  const t=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz),0,1);
  return {x:a.x+t*dx,z:a.z+t*dz};
}

function network(roads) {
  if (cache.has(roads)) return cache.get(roads);
  const vertices = new Map(), edges = [];
  function vertex(x,z) {
    const key = x+','+z;
    if (!vertices.has(key)) vertices.set(key,{x,z,links:[]});
    return vertices.get(key);
  }
  // Every road endpoint, including T junctions and collinear overlaps.
  for (const {a,b} of roads) {
    vertex(...a);
    vertex(...b);
  }
  // Add interior crossings only where both finite centre lines meet.
  for (let i=0;i<roads.length;i++) {
    const {a,b}=roads[i], dx=b[0]-a[0], dz=b[1]-a[1];
    for (let j=0;j<i;j++) {
      const {a:c,b:d}=roads[j], ex=d[0]-c[0], ez=d[1]-c[1];
      const det=cross(dx,dz,ex,ez);
      if (!det) continue;
      const x=c[0]-a[0], z=c[1]-a[1];
      const t=cross(x,z,ex,ez)/det, u=cross(x,z,dx,dz)/det;
      if (t<=0 || t>=1 || u<=0 || u>=1) continue;
      const point = {x:a[0]+t*dx,z:a[1]+t*dz};
      if (![...vertices.values()].some(v=>distance(v,point)<epsilon)) vertex(point.x,point.z);
    }
  }
  for (const {a,b,width} of roads) {
    const start={x:a[0],z:a[1]}, end={x:b[0],z:b[1]};
    const axis = a[0] === b[0] ? 'z' : 'x';
    const line = [...vertices.values()].filter(v=>distance(v,project(v,start,end))<epsilon);
    // Ascending coordinates preserve the previous tie order at grid junctions.
    line.sort((v,w)=>v[axis]-w[axis]);
    let last;
    for (const v of line) {
      if (last) {
        last.links.push(v);
        v.links.push(last);
        edges.push({a:last,b:v,width});
      }
      last = v;
    }
  }
  // One shortest-distance table per destination, reused across HUD frames.
  function costs(cp) {
    const goal = vertices.get(cp.x+','+cp.z);
    if (!goal) return null;
    if (goal.costs) return goal.costs;
    const cost = new Map([[goal,0]]), queue = [goal];
    for (let i=0; i<queue.length; i++) {
      const v = queue[i];
      for (const u of v.links) {
        const d = cost.get(v) + distance(v,u);
        if (d < (cost.get(u) ?? Infinity)) {
          cost.set(u,d);
          queue.push(u);
        }
      }
    }
    return goal.costs = cost;
  }
  const graph = {edges,costs,vertices};
  cache.set(roads,graph);
  return graph;
}

function streetPath(state,cp,roads) {
  const graph = network(roads), cost = graph.costs(cp);
  if (!cost) return null;
  let gap = Infinity, start, via, offroad = true, onDiagonal = false;
  for (const edge of graph.edges) {
    const {a,b} = edge;
    const p = project(state,a,b);
    const d = distance(p,state);
    // At a junction a nearer, narrower street may end short of the car.
    const outside = d > edge.width/2 + epsilon;
    if (!outside && a.x!==b.x && a.z!==b.z) onDiagonal = true;
    if (!cost.has(a) || (outside === offroad ? d >= gap : outside)) continue;
    offroad = outside;
    gap = d < epsilon ? 0 : d;
    start = gap ? p : position(state);
    via = distance(p,a)+cost.get(a) <= distance(p,b)+cost.get(b) ? a : b;
  }
  if (!start) return null;
  const path = [start];
  while (via) {
    const last = path.at(-1);
    if (distance(last,via) > epsilon) {
      const prev = path.at(-2);
      if (prev && distance(last,project(last,prev,via)) < epsilon) path.pop();
      path.push(position(via));
    }
    via = via.links.find(u => cost.get(u)+distance(via,u) === cost.get(via));
  }
  return {path,gap,offroad,onDiagonal};
}

function cue(state,cp,[a,b,c],next,offroad,d,missed,onDiagonal) {
  if (cp.requiresStop && d <= cp.radius) {
    // Brake/Rev has priority over Gas. Continuing to hold reverse drives
    // straight through the marker even when the stop timer briefly starts.
    if (state.speed < -.35) return state.brake ? 'Release Rev, then tap Gas' : 'Tap Gas to stop reversing';
    if (state.speed < 0 && state.brake) return 'Release Rev';
    return state.mission.hold > 0 ? 'Hold still' : 'Stop inside the marker';
  }
  if (missed) {
    if (state.speed > 0) return 'Brake to a stop';
    if (state.speed === 0 && state.brake) return 'Release Brake to reverse';
    return 'Reverse to the marker';
  }
  if (offroad) return 'Return to the road';
  if (!b) return 'Drive through the marker';
  const course = bearing(a,b), delta = wrap(course-state.heading);
  if (Math.abs(delta) > 2.4) return 'Wrong way · turn around';
  // Meridian's shallow forks turn 42–48 degrees. Keep the turn cue as the
  // aim swings to the exit instead of prematurely calling it straight.
  if (Math.abs(delta) > (onDiagonal ? .5 : .85)) return delta > 0 ? 'Turn right now' : 'Turn left now';
  if (state.speed < -.35) return 'Drive forward';
  const after = c || next;
  const turn = after ? wrap(bearing(b,after)-course) : 0;
  const side = turn > 0 ? 'right' : 'left';
  if (c) return distance(a,b) <= 26 ? 'Turn '+side+' now' : 'Turn '+side+' ahead';
  if (cp.requiresStop) {
    const v = state.speed;
    // Integrate full service braking plus road drag (.9 + .004 v²).
    // Keep the stock margin, but account for shorter Sport Brakes stops.
    const deceleration = (state.brakeDeceleration ?? 15) + .9;
    const braking = 125*Math.log1p(.004*v*v/deceleration);
    if (v > 1 && d <= .8*cp.radius + braking) return 'Brake for the stop';
    if (Math.abs(turn) > .5 && Math.abs(turn) < 2.4) return 'Stop, then turn '+side;
    return 'Stop at the marker';
  }
  if (Math.abs(turn) > 2.4) return 'Turn around at the marker';
  return Math.abs(turn) > .5 ? 'Turn '+side+' at the marker' : 'Straight through the marker';
}

// Near a named Bayglass junction give a slow U-turn a side and a short
// exit target. The distant checkpoint alone offers no reliable turn side.
function turnBack(state,world,path) {
  if (world.cityId==='meridian' || !(state.speed>=0 && state.speed<12)) return;
  const junction=world.nodes.find(n=>distance(n,state)<12);
  if (!junction) return;
  const exit=distance(junction,path[1])<epsilon ? path[2] : path[1];
  if (!exit) return;
  const dx=Math.sign(exit.x-junction.x), dz=Math.sign(exit.z-junction.z);
  if (dx && dz) return;
  const vertex=network(world.roads).vertices.get(junction.x+','+junction.z);
  for (const side of vertex?.links || []) {
    const x=Math.sign(side.x-junction.x), z=Math.sign(side.z-junction.z);
    const sign=dx*z-dz*x;
    if (!sign || (x && z)) continue;
    // At low speed full lock turns on a ~4.5 m circle. Match its centre
    // to the side street so the arrow follows the turn without a latch.
    const cx=state.x+4.5*sign*Math.cos(state.heading);
    const cz=state.z-4.5*sign*Math.sin(state.heading);
    const error=Math.hypot(cx-junction.x-4.5*x,cz-junction.z-4.5*z);
    const lateral=(state.x-junction.x)*x+(state.z-junction.z)*z;
    if ((error>2.5 || state.speed>8) && lateral<6) continue;
    const fade=Math.max((error-2.5)/2,(state.speed-8)/4,0);
    if (fade>=1) continue;
    const aim={x:junction.x+12*dx+2*x,z:junction.z+12*dz+2*z};
    const delta=sign*wrap(bearing(state,aim)-state.heading);
    if (delta<-.5) continue;
    const reverse=Math.abs(wrap(bearing(junction,exit)-state.heading))>2.4;
    const direction=sign>0?'right':'left';
    const text=reverse ? 'Slow U-turn '+direction : delta>.75 ? 'Turn '+direction+' now' : null;
    // Ease back to the normal bearing as the driver accelerates out.
    const scale=fade*distance(state,aim)/distance(state,exit);
    aim.x+=(exit.x-state.x)*scale-(aim.x-state.x)*fade;
    aim.z+=(exit.z-state.z)*scale-(aim.z-state.z)*fade;
    return {aim,text,exit};
  }
}

export function guidance(state,world) {
  const {checkpoint:cp,mission:m} = state;
  if (!cp || m?.status !== 'active') return null;
  const route = streetPath(state,cp,world.roads);
  if (!route) return {text:m.instruction,points:[],aim:position(cp)};
  const {path,gap,offroad} = route;
  const next = world.nodes.find(n => n.id === m.nextId);
  const d = distance(state,cp);
  const back = !offroad && !state.offroad && !cp.parking && d>35 && path[1] && turnBack(state,world,path);
  // Once inside a junction, aim down the exit street instead of at its centre.
  const ahead = path.length > 2 && (distance(path[0],path[1]) <= 10 || back?.exit===path[2]) ? path.slice(1) : path;
  const missed = d > cp.radius && d <= 35 && Math.abs(wrap(bearing(state,cp)-state.heading)) > 2.4;
  const text = back?.text || cue(state,cp,ahead,next,offroad,d,missed,route.onDiagonal);
  // While backing into a stop, the closest street can be outside the marker.
  const stop = cp.requiresStop && (missed || d <= cp.radius);
  const aim = stop ? position(cp) : offroad ? path[0] : back?.aim || ahead[1] || position(cp);
  // On a straight final approach a wide line leaves very little of the
  // stop circle in the car's path. Point out the existing bearing early,
  // before the braking instruction takes priority. Never change its timing.
  const align = cp.requiresStop && !cp.parking && !offroad && path.length===2 &&
    gap > cp.radius*.5 && d <= 120 && state.speed > 1 && !state.brake &&
    Math.abs(wrap(bearing(path[0],path[1])-state.heading)) < .3 &&
    (text==='Stop at the marker' || text.startsWith('Stop, then turn'));
  // Off the pavement a straight connector could run through a building.
  if (gap && !offroad) path.unshift(position(state));
  // Exclude the preview beyond the gold checkpoint from the distance.
  const metres = path.reduce((sum,p,i)=>i ? sum+distance(path[i-1],p) : sum,offroad ? gap : 0);
  if (next) path.push(position(next));
  return {text,points:path,aim,metres,...(align ? {alignment:'Aim for the ring center'} : {})};
}
