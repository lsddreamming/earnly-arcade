// Unranked offline Pier Loop. All four Scouts use the same road physics,
// barriers and 120 Hz controls. Rivals are non-contact, including at the grid.
// The practice build has no progression, class selection, rewards or saves.
import {createGame,practiceCars} from './street-racing-gameplay.js';
export {practiceCars};

const HZ = 120, LAPS = 2, LIMIT = 240;
const ID = 'RACE-HB-01';
const RING = ['HB-1','HB-2','HB-3','HB-4','HB-5','HB-6'];
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);

function circuit(world) {
  const ring = RING.map(id => world.nodes.find(n => n.id === id));
  for (const [i,a] of ring.entries()) {
    const b = ring[(i+1)%ring.length];
    if (!a || !b || !world.roads.some(r =>
      r.from === a.id && r.to === b.id && r.a[0] === a.x && r.a[1] === a.z &&
      r.b[0] === b.x && r.b[1] === b.z && r.width >= 16)) {
      throw new Error('Pier Loop requires a connected Harbor ring.');
    }
  }
  // The grid is laid out across the +z straight at Dock Gate.
  if (ring[0].x !== ring[1].x || ring[1].z <= ring[0].z) {
    throw new Error('Invalid Pier Loop grid.');
  }
  return Array.from({length:LAPS*ring.length+1}, (_,i) =>
    ({...ring[i%ring.length],radius:11,requiresStop:false}));
}

// Unit tangent for each incoming leg. The active standings use distance
// to the width of the gate so driving abreast gives equal progress. Past
// the gate or beyond its sides, the distance grows again. Only valid
// circular entries below advance an index or record a finish time.
function incoming(route) {
  return route.map((to,i) => {
    if (!i) return null;
    const from = route[i-1], length = distance(from,to);
    if (!(length>0 && Number.isFinite(length))) throw new Error('Invalid Pier Loop leg.');
    const dx = (to.x-from.x)/length, dz = (to.z-from.z)/length;
    return {
      gap(s) {
        const x = s.x-to.x, z = s.z-to.z;
        const outside = Math.max(0, Math.abs(x*dz-z*dx)-to.radius);
        return Math.hypot(x*dx+z*dz,outside);
      },
      line(offset) { return {dx,dz,offset,length,x:to.x+dz*offset,z:to.z-dx*offset}; },
    };
  });
}

function grid(world,driver,playerOptions,legs) {
  return [0,-1,1,2].map((lane,i) => {
    const offset = lane*2.8;
    // Aim at each gate in the same lane relative to the incoming road.
    // Finished rivals freeze at their crossing. Separate lines keep them
    // from piling up at the finish and leave the centre open on launch.
    // These offsets steer the pilots only. Gate checks use the true route.
    const nodes = world.nodes.map(n => n.id === 'HB-1' || n.id === 'HB-2'
      ? {...n,x:n.x+offset} : n);
    return {
      id:i ? 'AI '+i : 'Player', game:i ? createGame({...world,nodes}) : driver ?? createGame(world,playerOptions),
      // A wider finish leaves room for small steering corrections beside
      // stopped rivals. The outer aim is 6.4 m from the centre of the road.
      targets:i ? legs.map((leg,j) => leg?.line(j===legs.length-1 ? lane*3.2 : offset)) : null,
      cap:[0,19,16.5,14][i], index:1, aim:1, finish:null,
    };
  });
}

function pilot(car,route) {
  const s = car.game.state;
  // Hold the apex after entering a marker before aiming along the exit.
  if (car.aim < car.index && distance(s,car.targets[car.aim]) < 5) car.aim++;
  const target = car.targets[car.aim];
  let x = target.x-s.x, z = target.z-s.z;
  // After the last bend the outside car can drift down the centre for
  // most of the home straight. Once aligned, steer a second ahead into
  // the clear outside shoulder and taper back to the usual finish line.
  // The middle rival has a shallower exit. Give it a longer preview
  // and hold its regular 2.8 m lane through the finish. The far inside
  // car already has a separate line and retains its original target.
  if (!route[car.aim+1] && target.offset <= 3.2) {
    const {dx,dz} = target;
    const along = x*dx+z*dz;
    const ahead = target.offset < 0 ? Math.max(16,s.speed*1.2) : 48;
    const trim = Math.max(0,along-ahead);
    if ((trim || target.offset > 0) && along < target.length-8) {
      const wide = target.offset > 0 ? target.offset-2.8 : 1.4*Math.min(1,trim/60);
      x -= trim*dx+wide*dz;
      z -= trim*dz-wide*dx;
    }
  }
  const angle = Math.atan2(x,z)-s.heading;
  const error = Math.atan2(Math.sin(angle),Math.cos(angle));
  const prev = route[car.aim-1], next = route[car.aim+1];
  const straight = !next || prev.x === next.x || prev.z === next.z;
  const limit = straight ? car.cap : Math.sqrt(49+16*Math.max(0,distance(s,target)-4));
  const speed = Math.min(car.cap,limit,Math.abs(error) > .35 ? 7 : Infinity);
  return {
    steer:2.5*error, throttle:Math.max(0,speed-s.speed),
    brake:Math.max(0,.6*(s.speed-speed)),
  };
}

function validApproach(s,x,z,from,to) {
  const dx = to.x-from.x, dz = to.z-from.z;
  const vx = s.x-x, vz = s.z-z;
  return !s.offroad && !s.collision && s.speed > 0 && (to.x-x)*dx+(to.z-z)*dz > 0 &&
    vx*dx+vz*dz > .5*Math.hypot(dx,dz)*Math.hypot(vx,vz);
}

// A snapshot exposes poses for the renderer and radar, never writable handles
// to the simulation. All times are seconds. Only actual finishers get a time.
// Standings freeze at the player's finish. Same-tick finishes share a place.
export function createRace(world,playerOptions) {
  return pierLoop(world,undefined,playerOptions);
}

// Only the career controller supplies its actual driver. The competition
// never accepts a place, time, reward, or result from the shell.
export function createCareerRace(world,driver) {
  return pierLoop(world,driver);
}

function pierLoop(world,driver,playerOptions) {
  const route = circuit(world), legs = incoming(route);
  let cars, player, ticks, remainder, result, snapshot, reentry;
  let firstLapTick;
  const origin = driver ? Math.round(driver.state.time*HZ) : 0;

  function standings() {
    const rows = cars.map(({id,index,game,finish}) => ({
      id, index, elapsed:finish,
      gap:finish === null ? legs[index].gap(game.state) : 0,
    }));
    rows.sort((a,b) => b.index-a.index || a.elapsed-b.elapsed || a.gap-b.gap);
    let place = 1;
    return rows.map(({id,index,elapsed,gap},i) => {
      const prev = rows[i-1];
      if (i && (index !== prev.index || elapsed !== prev.elapsed || gap !== prev.gap)) place = i+1;
      return {id,place,elapsed};
    });
  }

  function publish() {
    const rows = standings();
    const placeOf = car => rows.find(r => r.id === car.id).place;
    const place = placeOf(player), index = player.index;
    const cp = result ? null : route[index];
    const status = !result ? 'active' : player.finish !== null ? 'complete' : 'failed';
    const lap = Math.min(LAPS,1+Math.floor((index-1)/RING.length));
    // Capture the split at the accepted crossing, never at the next render
    // frame. Subtract whole ticks before rounding each lap for the result.
    const splits = player.finish === null ? '' :
      ' Lap 1 '+(firstLapTick/HZ).toFixed(2)+'s · Lap 2 '+((ticks-firstLapTick)/HZ).toFixed(2)+'s.';
    const instruction = cp ? reentry || 'Drive through '+cp.name : {
      win:'You won.'+splits, loss:'Both laps complete.'+splits,
      invalid:driver ? 'Run invalidated. Return to Dock Gate.' : 'Reset invalidated the run. Retry from the grid.',
      dnf:driver ? 'Time expired. Return to Dock Gate.' : 'Time expired. Retry from the grid.',
      cancelled:driver ? 'Race cancelled.' : 'Practice cancelled.',
    }[result];
    snapshot = {
      ...player.game.state, checkpoint:cp ? {...cp} : null,
      mission:{
        kind:'race', id:ID, title:world.practiceRaceTitle||'Pier Loop', contact:'Lap '+lap+'/'+LAPS,
        elapsed:ticks/HZ, status, result, instruction, lap, laps:LAPS, place,
        reentry:cp ? reentry : null,
        index, total:route.length, targetId:cp?.id ?? null, targetName:cp?.name ?? null,
        nextId:cp ? route[index+1]?.id ?? null : null, requiresStop:false, hold:0,
      },
      opponents:cars.slice(1).map(car => ({
        ...car.game.state,id:car.id,place:placeOf(car),index:car.index,elapsed:car.finish,
      })),
      standings:rows,
    };
    if (driver) {
      Object.assign(snapshot.mission,{contract:true,limit:LIMIT});
      // A zero-duration step can return the last snapshot. Never let a
      // caller change that snapshot into a fabricated result between frames.
      Object.freeze(snapshot.mission);
      Object.freeze(snapshot.checkpoint);
      for (const group of [snapshot.opponents,snapshot.standings]) {
        group.forEach(Object.freeze);
        Object.freeze(group);
      }
      Object.freeze(snapshot);
    }
    return snapshot;
  }

  function retry() {
    cars = grid(world,driver,playerOptions,legs);
    player = cars[0];
    // Validate each rival's spot before moving the player's actual car.
    if (driver && ![...cars.slice(1),player].every(car => car.game.alignPierGrid())) return null;
    ticks = remainder = 0;
    result = reentry = firstLapTick = null;
    return publish();
  }

  function tick(input) {
    ++ticks;
    for (const car of cars) {
      if (car.finish !== null) continue;
      const {x,z} = car.game.state;
      const s = car.game.step(1/HZ,car === player ? input : pilot(car,route));
      if (s.time !== ((car === player ? origin : 0)+ticks)/HZ) {
        result = 'invalid';
        return;
      }
      // Turning inside the circle after a sideways entry cannot count.
      const from = route[car.index-1], to = route[car.index];
      if (distance(s,to) > to.radius || Math.hypot(x-to.x,z-to.z) <= to.radius) continue;
      if (!validApproach(s,x,z,from,to)) {
        const side = from.x < to.x ? 'west' : from.x > to.x ? 'east' :
          from.z < to.z ? 'south' : 'north';
        if (car === player) reentry = 'Re-enter from the '+side;
        continue;
      }
      if (car === player) {
        reentry = null;
        if (car.index === RING.length) firstLapTick = ticks;
      }
      if (++car.index === route.length) car.finish = ticks/HZ;
    }
    if (player.finish !== null) {
      result = cars.some(c => c.finish !== null && c.finish < player.finish) ? 'loss' : 'win';
    } else if (ticks >= LIMIT*HZ) result = 'dnf';
  }

  function step(dt,input={}) {
    if (result || !Number.isFinite(dt) || dt <= 0) return snapshot;
    remainder += Math.min(dt,.25)*HZ;
    while (!result && remainder >= 1-1e-9) {
      remainder--;
      tick(input);
    }
    return publish();
  }
  function end(reason) {
    result ??= reason;
    return publish();
  }
  if (!retry()) return null;
  if (driver) return {
    get state() { return snapshot; },
    step, reset:() => end('invalid'), cancel:() => end('cancelled'),
  };
  return {
    get state() { return snapshot; },
    step, retry, reset:() => end('invalid'), cancel:() => end('cancelled'),
    // Release the driver's existing physics only once this race is terminal.
    leave() { end('cancelled'); return player.game; },
  };
}

// Optional shell adapter. Lessons and free roam stay in the existing game.
// Retry via startMission(id). Reset invalidates an active race for review.
export function createPracticeGame(world, options) {
  let game = createGame(world,options), race = null;
  function selectCar(carId) {
    // A result still belongs to its run. Leave for free roam before changing.
    if (race || game.state.mission || !practiceCars.some(c => c.id === carId)) return false;
    if (carId !== game.state.carId) game = createGame(world,{carId});
    return true;
  }
  function cancelMission() {
    if (race) game = race.leave();
    race = null;
    game.cancelMission();
  }
  function startMission(id, missionOptions) {
    if(world.cityId==='meridian'&&id!==ID)return false;
    if (id === ID) {
      // No mixed-car grid until the second compact is race-balanced.
      if (game.state.carId !== 'CAR-001' && !options?.practiceTune) return false;
      if (race) race.retry();
      else race = createRace(world,{...options,carId:game.state.carId});
      return true;
    }
    if (!race) return game.startMission(id, missionOptions);
    const next = createGame(world,options?.practiceTune?{carId:game.state.carId,practiceTune:options.practiceTune}:undefined);
    if (!next.startMission(id)) return false;
    race.cancel();
    race = null;
    game = next;
    return true;
  }
  return {
    get state() { return (race ?? game).state; },
    selectCar, startMission, cancelMission,
    reset:options => (race ?? game).reset(options),
    step:(dt,input) => (race ?? game).step(dt,input),
  };
}
