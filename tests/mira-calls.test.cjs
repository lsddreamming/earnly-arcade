const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync(require.resolve('../mira-calls.js'), 'utf8');
const flush = () => new Promise(resolve => setImmediate(resolve));

function cameraStream() {
  const track = {stopped: false, stop() { this.stopped = true; }};
  return {track, getTracks: () => [track], getVideoTracks: () => [track]};
}

function setup({respond, camera, unsupported, play} = {}) {
  const tasks = [], spoken = [], turns = [], states = [], colors = [], catalog = [];
  const timers = new Map(), intervals = new Map();
  const stream = cameraStream();
  const video = {play: play || (async () => {}), pause() {}, readyState: 2, srcObject: null};
  const synth = Object.assign(new EventTarget(), {
    getVoices: () => [{voiceURI: 'cielo', name: 'Cielo', lang: 'es-MX'}],
    speak(utterance) { spoken.push(utterance); },
    cancel() {
      const last = spoken.at(-1);
      if (last) { last.cancelled = true; last.onerror(); }
    }
  });
  const document = Object.assign(new EventTarget(), {
    hidden: false,
    createElement() {
      return {getContext: () => ({drawImage() {}, getImageData: () => ({data: [175, 131, 84, 255]})})};
    }
  });
  const window = Object.assign(new EventTarget(), {
    document, navigator: {mediaDevices: {getUserMedia: camera || (async () => stream)}},
    speechSynthesis: synth,
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    webkitSpeechRecognition: unsupported ? undefined : class {
      start() { tasks.push(this); this.onstart(); }
      abort() { this.aborted = true; this.onend(); }
      result(transcript) { this.onresult({results: [[{transcript}]]}); }
    }
  });
  vm.runInNewContext(source, {
    window,
    setTimeout(fn, ms) { timers.set(fn, ms); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
    setInterval(fn, ms) { intervals.set(fn, ms); return fn; },
    clearInterval(fn) { intervals.delete(fn); }
  });
  const controller = window.RealmsCalls.create({
    video,
    onText(text, local) {
      turns.push([text, local]);
      return respond ? respond(text, local) : Promise.resolve(local || 'Hello!');
    },
    onState: state => states.push(state),
    onCamera: color => colors.push(color),
    onVoices: list => catalog.push(list)
  });
  const advance = () => {
    assert.equal(timers.size, 1);
    const fire = [...timers.keys()][0];
    timers.delete(fire);
    fire();
  };
  return {controller, tasks, spoken, turns, states, colors, catalog, timers, intervals, advance,
    window, stream, video, mode: () => states.at(-1).mode};
}

test('one-shot dictation inserts a single phrase, never speaks or reopens the mic', async () => {
  const c = setup();
  c.controller.start('dictate');
  assert.equal(c.mode(), 'dictate');
  c.tasks[0].result('  first words  ');
  c.tasks[0].result('duplicated');
  await flush();
  assert.deepEqual(c.turns, [['first words', undefined]]);
  assert.equal(c.tasks.length, 1);
  assert.equal(c.mode(), 'off');
  assert.equal(c.spoken.length, 0);
  assert.equal(c.timers.size, 0);
});

test('voice alternates listening and playback, speaks selected language, ignores stale events', async () => {
  const c = setup();
  await flush();
  assert.equal(c.catalog[0][0].name, 'Cielo');
  c.controller.configure({lang: 'es', voice: 'cielo'});
  c.controller.start('voice');
  assert.equal(c.tasks[0].lang, 'es-ES');
  c.tasks[0].result('hola');
  assert.ok(c.tasks[0].aborted);
  await flush();
  assert.equal(c.spoken[0].lang, 'es-MX');
  assert.equal(c.spoken[0].voice.name, 'Cielo');
  assert.ok(c.states.at(-1).speaking);
  assert.equal(c.tasks.length, 1);
  c.spoken[0].onend();
  c.advance();
  assert.equal(c.tasks.length, 2);
  assert.ok(!c.states.at(-1).speaking);
  c.tasks[0].onerror({error: 'network'});
  c.spoken[0].onerror();
  assert.equal(c.mode(), 'voice');
  c.tasks[1].result('cuelga');
  assert.equal(c.mode(), 'off');
  assert.equal(c.turns.length, 1);
});

test('a safety stop within onText cancels the whole call before playback', async () => {
  const c = setup({respond() { c.controller.stop(); return Promise.resolve('never play'); }});
  c.controller.start('video');
  c.tasks[0].result('stop this session via callback');
  await flush();
  assert.equal(c.turns.length, 1);
  assert.equal(c.mode(), 'off');
  assert.equal(c.spoken.length, 0);
  assert.ok(c.stream.track.stopped);
  assert.equal(c.video.srcObject, null);
  assert.equal(c.intervals.size + c.timers.size, 0);
});

test('a late assistant turn neither speaks nor disturbs a newer call', async () => {
  let resolve;
  const c = setup({respond: () => new Promise(done => { resolve = done; })});
  c.controller.start('voice');
  c.tasks[0].result('hello');
  c.controller.stop();
  c.controller.start('dictate');
  resolve('late answer');
  await flush();
  assert.equal(c.mode(), 'dictate');
  assert.equal(c.spoken.length, 0);
  assert.ok(!c.tasks[1].aborted);
});

test('video samples only a local lighting summary and releases camera and audio on hide', async () => {
  const c = setup();
  c.controller.start('video');
  c.tasks[0].result('What can you see?');
  await flush();
  assert.equal(c.video.srcObject, c.stream);
  assert.ok(c.video.muted && c.video.playsInline);
  assert.equal(c.colors.at(-1), 'Soft light · warm tones');
  assert.match(c.turns[0][1], /Soft light/);
  assert.equal(c.spoken[0].text, c.turns[0][1]);
  c.window.document.hidden = true;
  c.window.document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(c.video.srcObject, null);
  assert.ok(c.stream.track.stopped);
  assert.equal(c.colors.at(-1), '');
  assert.ok(c.spoken[0].cancelled);
  c.spoken[0].onend();
  assert.equal(c.mode(), 'off');
  assert.equal(c.intervals.size + c.timers.size, 0);
});

test('pending camera access never forwards a transcript, even when late permission arrives', async () => {
  let grant;
  const c = setup({camera: () => new Promise(resolve => { grant = resolve; })});
  c.controller.start('video');
  c.tasks[0].result('pending');
  c.controller.stop();
  c.controller.start('voice');
  grant(c.stream);
  await flush();
  assert.ok(c.stream.track.stopped);
  assert.equal(c.mode(), 'voice');
  assert.equal(c.turns.length, 0);
  assert.equal(c.video.srcObject, null);
  assert.equal(c.intervals.size, 0);
});

test('denied camera, denied microphone, and unplayable preview each fail closed', async () => {
  for (const props of [
    {camera: async () => { throw Error('denied'); }},
    {play: async () => { throw Error('play failed'); }},
    {}
  ]) {
    const c = setup(props);
    c.controller.start('video');
    if (!props.play && !props.camera) c.tasks[0].onerror({error: 'not-allowed'});
    await flush();
    assert.equal(c.mode(), 'off');
    assert.ok(c.states.at(-1).status.length > 0);
    assert.ok(c.tasks[0].aborted);
    if (!props.camera) assert.ok(c.stream.track.stopped);
    assert.equal(c.video.srcObject, null);
    assert.equal(c.intervals.size + c.timers.size, 0);
  }
});

test('camera ended, pagehide, timeout and destroy all close an active video call', async () => {
  for (const end of [
    c => c.stream.track.onended(),
    c => c.window.dispatchEvent(new Event('pagehide')),
    c => c.advance(),
    c => c.controller.destroy()
  ]) {
    const c = setup();
    c.controller.start('video');
    await flush();
    end(c);
    assert.ok(c.tasks[0].aborted && c.stream.track.stopped);
    assert.equal(c.video.srcObject, null);
    assert.equal(c.mode(), 'off');
    assert.equal(c.intervals.size + c.timers.size, 0);
  }
});

test('no-speech retries once and then shuts off, unsupported speech never opens camera', () => {
  const c = setup();
  c.controller.start('voice');
  c.tasks[0].onerror({error: 'no-speech'});
  c.advance();
  c.tasks[1].onend();
  assert.equal(c.mode(), 'off');
  assert.equal(c.timers.size, 0);
  const unavailable = setup({unsupported: true, camera: () => assert.fail('unexpected camera')});
  unavailable.controller.start('video');
  assert.equal(unavailable.mode(), 'off');
  assert.match(unavailable.states.at(-1).status, /Safari/);
});

test('speak cancellation in a call restores listening, standalone cancellation never opens the mic', async () => {
  const c = setup();
  c.controller.start('voice');
  c.tasks[0].result('hi');
  await flush();
  c.controller.speak('');
  assert.ok(c.spoken[0].cancelled);
  c.advance();
  assert.equal(c.tasks.length, 2);
  c.controller.speak('voice preview');
  assert.ok(c.tasks[1].aborted);
  assert.ok(c.states.at(-1).speaking);
  c.controller.speak('');
  assert.equal(c.mode(), 'off');
  assert.equal(c.timers.size, 0);
  c.controller.destroy();
  c.controller.start('voice');
  assert.equal(c.tasks.length, 2);
});
