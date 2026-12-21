// Driving sound. Read simulation snapshots only. The pitch
// curves and pulse patterns are sound design, not drivetrain specifications.
const HZ = 24000, REV = HZ / 50, TURN = Math.PI * 2;
const finite = (n, fallback = 0) => Number.isFinite(n) ? n : fallback;
const unit = n => Math.max(0, Math.min(1, finite(n)));
const speedOf = s => Math.min(44, Math.abs(finite(s.speed)));
const volumeOf = settings => settings.volume == null ? .65 : unit(Number(settings.volume));

// One distant motor bed tracks the audible group. Finished or distant racers
// drop out. Distance weighting avoids a pitch jump on nearest-car changes.
function rivals(s) {
  let weight = 0, speed = 0;
  for (const car of s.opponents || []) {
    if (car.elapsed != null) continue;
    const near = unit(1 - Math.hypot(car.x - s.x, car.z - s.z) / 38) ** 2;
    weight += near;
    speed += near * speedOf(car);
  }
  const motion = weight ? unit(speed / weight / 20) : 0;
  return {gain:unit(weight) * (.026 + .034 * motion), rate:.36 + 1.08 * motion};
}

const scoutGears = [[11,250],[21,170],[32,133]];
const harborGears = [[12,222],[23,152],[34,121]];

export function driveMix(state = {}, input = {}, settings = {}) {
  const harbor = state.carId === 'CAR-002';
  const speed = speedOf(state), motion = unit(speed / 43), rolling = Math.sqrt(motion);
  const brake = unit(Number(input.brake));
  const load = state.speed < 0 ? brake : brake ? 0 : unit(Number(input.throttle));
  const slip = unit(.9 * unit(state.drift) + .42 * unit(Number(input.handbrake)) +
    .29 * (state.speed > 0 ? brake : 0) + .23 * motion * unit(Math.abs(state.steer)));
  const wet = settings.weather === 'rain';
  // Acoustic ratios only. Blend across a narrow speed band to avoid
  // abrupt pitch jumps on either side of a shift. Reverse has one gear.
  const reverse = state.speed < 0;
  const idle = harbor ? 840 : 960;
  let ratio = harbor ? 380 : 415, cut = 0;
  const gears = harbor ? harborGears : scoutGears;
  if (!reverse) for (const [threshold, next] of gears) {
    const phase = unit((speed - threshold) / 1.45);
    if (!phase) break;
    const blend = phase * phase * (3 - 2 * phase);
    ratio += (next - ratio) * blend;
    cut += 4 * blend * (1 - blend);
  }
  const clutch = unit(speed / 5);
  const revs = idle + speed * ratio + load * (1050 - 840 * clutch) +
    620 * unit(state.drift) - cut * 180;
  const rate = Math.min(2.2, revs / 3000);
  const body = (.098 + .042 * motion + .092 * load) * (1 - .31 * cut * load);
  const intake = .006 + (.095 + (state.turboActive ? .035 : 0)) * load * (1 - .72 * cut);
  const volume = settings.muted || settings.sound === 'off' || settings.sound === false ||
    settings.paused || settings.hidden || settings.inspecting || settings.inspectAngle != null
    ? 0 : volumeOf(settings);
  return {volume, voices:{
    scout:{gain:harbor ? 0 : body, rate},
    harbor:{gain:harbor ? body : 0, rate},
    intake:{gain:intake, rate},
    road:{gain:rolling * (wet ? .079 : .059), rate:.55 + .87 * motion},
    grit:{gain:state.offroad ? .105 * unit(speed / 8) : 0, rate:.51 + .88 * rolling},
    scrub:{gain:.118 * slip * unit(speed / 6) * (state.offroad ? .4 : 1),
      rate:.76 + .33 * motion + .16 * slip},
    wind:{gain:.081 * motion ** 1.4, rate:.78 + .37 * motion},
    rain:{gain:wet ? .078 : 0, rate:1},
    rival:rivals(state),
  }};
}

// Fixed mono sample budget independent of device sample rate. Rival shares
// the Scout buffer. No external recordings, decoders or per-frame synthesis.
const lengths = {
  scout:REV * 32, harbor:REV * 32, intake:REV * 32, road:48000, grit:45600,
  scrub:38400, wind:76800, rain:96000, impact:5760,
};
function synthesize(ctx, name) {
  const count = lengths[name], buffer = ctx.createBuffer(1, count, HZ);
  const data = buffer.getChannelData(0);
  let seed = count + name.charCodeAt(0);
  function noise() {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed / 2147483648;
  }
  let low = 0, mid = 0, rumble = 0, pulse = 0;
  // Two independently damped resonances per texture, baked into its loop.
  // The radius sets the decay, and the angle sets the frequency at 1x.
  function resonance(radius) {
    let current = 0, previous = 0;
    return (hz, excitation) => {
      const next = 2 * radius * Math.cos(TURN * hz / HZ) * current -
        radius * radius * previous + excitation;
      previous = current;
      current = next;
      return next;
    };
  }
  const first = resonance(.986), second = resonance(.978);
  let wander = 0, flutter = 0;
  // Overlap the tail into the first 42 ms. The loop boundary then joins
  // adjacent samples of the same filtered signal, including the noise beds.
  const overlap = name === 'impact' ? 0 : 1024;
  for (let i = 0; i < count + overlap; i++) {
    const n = noise(), t = i / HZ;
    low += .074 * (n - low);
    mid += .44 * (n - mid);
    rumble += .037 * (low - rumble);
    let v;
    switch (name) {
      case 'scout':
      case 'harbor':
      case 'intake': {
        const cycle = TURN * i / count;
        // One firing pulse per cylinder every two revolutions. A little
        // unevenness and two damped exhaust resonances give the motors
        // different timbres without more audio nodes or per-frame synthesis.
        const deep = name === 'harbor';
        const crank = TURN*i/REV + .052*Math.sin(3*cycle) + .018*Math.sin(13*cycle);
        const beat = crank * (deep ? 1.5 : 2);
        const phase = beat / TURN - Math.floor(beat / TURN);
        const firing = Math.exp(-11*phase) * (1 - Math.exp(-90*phase));
        const pressure = firing * (1 + .1*Math.cos(crank/2) + .12*mid);
        if (name === 'intake') {
          const breath = .5 + .5*Math.cos(crank);
          v = Math.tanh((.45 + breath) * (1.35*(mid-low) +
            first(970,.055*n) + second(1760,.09*n)));
        } else {
          const exhaust = first(deep ? 155 : 215, .016*pressure) +
            second(deep ? 376 : 545, .052*pressure);
          const harmonics = Math.sin(beat) + .46*Math.sin(2*beat-.8) +
            .29*Math.sin(3*beat-1.2) + .18*Math.sin(crank);
          v = Math.tanh(.72*harmonics + exhaust + .8*firing*(mid-low));
        }
        break;
      }
      case 'road': v = low + .42 * mid; break;
      case 'wind': v = rumble + .32 * low; break;
      case 'grit':
        pulse = noise() > .989 ? 1 : .976 * pulse;
        v = .53 * low + pulse * (.45 * n + low);
        break;
      case 'rain': {
        // Sparse larger drops excite a muted roof tap and a shorter bright
        // tick. Keep the continuous wash behind the individual strikes.
        const drop = noise();
        pulse = drop > .996 ? 1 : .981 * pulse;
        const strike = drop > .998 ? n : 0;
        // Soften coincident peaks so normalization preserves the quieter wash.
        v = Math.tanh((.36 + .64 * pulse) * (mid - low + .22 * n) +
          first(460, .052 * strike) + second(2230, .17 * strike));
        break;
      }
      case 'scrub': {
        // Tire squeal wanders within two bands even at a steady slide.
        // Smooth the seeded fluctuations independently from the skid noise.
        wander += .001 * (noise() - wander);
        flutter += .004 * (noise() - flutter);
        const lower = 965 + 125 * Math.tanh(56 * wander);
        const upper = 1510 + 160 * Math.tanh(28 * flutter);
        v = first(lower, .028 * n) + second(upper, .046 * noise()) + .34 * (mid - low);
        break;
      }
      case 'impact':
        v = Math.min(1, t * 600) * Math.exp(-23 * t) * (1 - i / (count - 1)) *
          (Math.sin(TURN * (114 * t - 143 * t * t)) + 1.15 * n * Math.exp(-31 * t));
        break;
    }
    if (i < count) data[i] = v;
    else {
      const j = i - count;
      data[j] = v + (data[j] - v) * j / overlap;
    }
  }
  // Remove the constant offset from the combustion pulses.
  let mean = 0;
  if (name === 'scout' || name === 'harbor') {
    for (const value of data) mean += value / count;
    for (let i = 0; i < count; i++) data[i] -= mean;
  }
  let peak = 0;
  for (let i = 0; i < count; i++) peak = Math.max(peak, Math.abs(data[i]));
  for (let i = 0; i < count; i++) data[i] *= .94 / peak;
  return buffer;
}

function reset(param, now, value = 0) {
  param.cancelScheduledValues(now);
  param.setValueAtTime(value, now);
}
function disconnect(source) {
  if (!source) return;
  try { source.stop(); } catch { /* already ended */ }
  source.disconnect();
}

function createGraph(ctx) {
  const master = ctx.createGain(), hit = ctx.createGain(), loops = [];
  master.gain.value = hit.gain.value = 0;
  master.connect(ctx.destination);
  hit.connect(master);
  const buffers = {};
  let previous, speed = 0, collided = false, impact;
  function silence() {
    if (!previous) return;
    const now = ctx.currentTime;
    reset(master.gain, now);
    for (const voice of loops) reset(voice.level.gain, now);
    disconnect(impact);
    impact = previous = undefined;
    speed = 0;
    collided = false;
  }
  function dispose() {
    master.disconnect();
    hit.disconnect();
    disconnect(impact);
    for (const voice of loops) {
      disconnect(voice.source);
      voice.level.disconnect();
    }
  }
  try {
    for (const name of Object.keys(lengths)) buffers[name] = synthesize(ctx, name);
    buffers.rival = buffers.scout;
    for (const [name, buffer] of Object.entries(buffers)) {
      if (name === 'impact') continue;
      const source = ctx.createBufferSource(), level = ctx.createGain();
      loops.push({name, source, level});
      source.buffer = buffer;
      source.loop = true;
      source.connect(level);
      level.gain.value = 0;
      level.connect(master);
    }
    // Start together to keep the motor layers phase aligned.
    const start = ctx.currentTime;
    for (const {source} of loops) source.start(start);
  } catch (error) {
    dispose();
    throw error;
  }
  function apply(mix, state) {
    if (!mix.volume) return silence();
    const now = ctx.currentTime;
    for (const {name, source, level} of loops) {
      const {rate, gain} = mix.voices[name], last = previous?.voices[name];
      if (!last) reset(source.playbackRate, now, rate);
      else if (rate !== last.rate) source.playbackRate.setTargetAtTime(rate, now, .067);
      if (gain !== last?.gain) level.gain.setTargetAtTime(gain, now, .034);
    }
    if (previous?.volume !== mix.volume) master.gain.setTargetAtTime(mix.volume, now, .019);
    // A wall can keep collision true across many frames. Fire just once on
    // entry using pre-impact speed. Replacement keeps at most one hit active.
    if (state.collision && !collided && speed > 1) {
      disconnect(impact);
      impact = ctx.createBufferSource();
      impact.buffer = buffers.impact;
      hit.gain.value = .035 + .085 * unit(speed / 23);
      impact.connect(hit);
      impact.start(now);
    }
    collided = !!state.collision;
    speed = speedOf(state);
    previous = mix;
  }
  return {silence, apply, dispose};
}

function browserContext() {
  const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
  return Audio ? new Audio() : null;
}

// Only a user gesture should call enable(). A successful gesture authorizes
// subsequent driving frames. silence() invalidates any still-pending gesture
// and zeroes an existing mix until the next active frame. No automatic resume.
export function createDriveAudio({contextFactory = browserContext, initialContext} = {}) {
  let ctx = initialContext, graph, pending, enabled = false, disposed = false;
  function close() {
    enabled = false;
    try { graph?.dispose(); } catch { /* closed or partially available API */ }
    try { ctx?.close()?.catch(() => {}); } catch { /* safely stay muted */ }
    graph = ctx = undefined;
  }
  function silence() {
    if (pending) {
      // A browser can leave resume() unresolved. Resolve the public request
      // immediately and isolate late completion from any new context.
      pending.resolve(false);
      pending = undefined;
      close();
    } else {
      try { graph?.silence(); } catch { close(); }
    }
  }
  function enable() {
    if (disposed) return Promise.resolve(false);
    if (pending) return pending.promise;
    if (enabled && ctx.state === 'running') return Promise.resolve(true);
    enabled = false;
    const request = {};
    request.promise = new Promise(resolve => { request.resolve = resolve; });
    pending = request;
    function finish(ok) {
      if (request !== pending) return;
      pending = undefined;
      if (!ok) close();
      enabled = ok;
      request.resolve(ok);
    }
    try {
      if (ctx?.state === 'closed') close();
      // A browser may interrupt between frames. Clear the previous driving
      // mix before the gesture resumes an interrupted context in a menu.
      graph?.silence();
      ctx ??= contextFactory();
      if (!ctx) finish(false);
      else {
        // Call resume synchronously inside the original gesture.
        const resumed = ctx.state === 'running' ? undefined : ctx.resume();
        Promise.resolve(resumed).then(() => {
          if (request !== pending) return;
          if (ctx.state !== 'running') return finish(false);
          graph ??= createGraph(ctx);
          finish(true);
        }).catch(() => finish(false));
      }
    } catch { finish(false); }
    return request.promise;
  }
  // True means ready, including an intentionally muted mix. Unavailable
  // audio must never stop the game or call resume() from a render frame.
  function update(state, input, settings) {
    if (!enabled) return false;
    try {
      if (ctx.state !== 'running') {
        enabled = false;
        silence();
        return false;
      }
      if (!state || globalThis.document?.hidden) silence();
      else graph.apply(driveMix(state, input, settings), state);
      return enabled;
    } catch {
      close();
      return false;
    }
  }
  function dispose() {
    disposed = true;
    silence();
    close();
  }
  return {enable, update, silence, dispose};
}
