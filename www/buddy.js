// Earnly Buddy: naming, chat, memory and settings. Everything personal stays on this device.
import {createRobot, COLORS} from './buddy-robot.js?v=5';
import {canPlace, placeInRoom} from './buddy-ar.js?v=1';

const $ = id => document.getElementById(id);
const KEY = 'earnlyBuddy';
const API = (window.EarnlyWorldConfig?.endpoint || '').replace(/^wss:/, 'https:').replace(/\/world$/, '/buddy');
const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
const state = {name:'', you:'', color:0, age:'', notes:[], turns:[], careUntil:0, voice:false, tone:'mid', ...saved};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private browsing */ } };
const pick = list => list[Math.random() * list.length | 0];

let robot = null;
try { robot = createRobot($('robot'), {onTap:tickle}); robot.color(state.color); }
catch (error) { $('stage').classList.add('flat'); $('stage').dataset.why = error.message; }
const play = (move, hold) => robot?.play(move, hold);

/* ---------- speech bubble ---------- */
function say(text, move, {hold = false} = {}) {
  const bubble = $('say');
  bubble.textContent = text;
  bubble.classList.toggle('long', text.length > 130);
  bubble.classList.remove('dots');
  bubble.scrollTop = 0;
  robot?.gap(bubble.offsetHeight + 34);
  if (!speak(text)) robot?.talk(text);
  if (move) play(move, hold);
}
function thinking() {
  const bubble = $('say');
  bubble.textContent = 'Thinking';
  bubble.classList.add('dots');
  bubble.classList.remove('long');
  robot?.gap(bubble.offsetHeight + 34);
  play('think', true);
}
const TICKLES = ['Whoa! You found the ticklish spot.', 'Hey! My antenna felt that.', 'Boop received.', 'Ha! Do it again. Actually don’t. Actually do.', 'That’s my button. Well, one of 212.'];
function tickle() {
  if (busy || caring()) return;
  if (state.age) say(pick(TICKLES), pick(['surprise', 'laugh', 'wave', 'spin']));
  else play('laugh');
}
const caring = () => Date.now() < state.careUntil;

/* ---------- his voice: the one built into the phone or browser, so it is free ---------- */
const synth = window.speechSynthesis, TONES = {low:.75, mid:1.25, high:1.75};
let voices = [], line = 0;
const loadVoices = () => { voices = synth?.getVoices?.() || []; };
loadVoices(); synth?.addEventListener?.('voiceschanged', loadVoices);
function bestVoice() {
  const lang = (navigator.language || 'en-US').toLowerCase(), base = lang.slice(0, 2);
  const score = v => {
    const l = v.lang.replace('_', '-').toLowerCase();
    if (!l.startsWith(base)) return -1;
    return (l === lang ? 4 : 0) + (/premium|enhanced|natural|neural/i.test(v.name) ? 6 : 0) + (v.localService ? 2 : 0) + (v.default ? 1 : 0) - (/bells|bad news|cello|organ|trinoids|zarvox|whisper|wobble|boing|bubbles|jester|superstar|albert|fred|junior|ralph|kathy|eloquence/i.test(v.name + v.voiceURI) ? 9 : 0);
  };
  return voices.map(v => [score(v), v]).filter(([s]) => s >= 0).sort((a, b) => b[0] - a[0])[0]?.[1] || null;
}
function speak(text) {
  if (!synth) return false;
  synth.cancel(); line++;
  if (!state.voice || !text) return false;
  const mine = line, u = new SpeechSynthesisUtterance(text.replace(/findahelpline\.com/g, 'find a helpline dot com').replace(/\b988\b/g, '9 8 8').replace(/\b911\b/g, '9 1 1'));
  const voice = bestVoice();
  if (voice) { u.voice = voice; u.lang = voice.lang; }
  u.pitch = caring() ? 1 : TONES[state.tone] || 1.25;
  u.rate = caring() ? .95 : 1.05;
  // Phones do not report each word reliably, so his mouth simply moves until the voice stops.
  let beat = 0;
  u.onstart = () => { if (mine === line) { robot?.talk('x'.repeat(30)); beat = setInterval(() => robot?.talk('x'.repeat(16)), 600); } };
  u.onend = u.onerror = () => { clearInterval(beat); if (mine === line) robot?.talk(''); };
  synth.speak(u);
  return true;
}
/* iPhones only allow sound that starts from a tap, so each tap to send quietly opens the way. */
function unlockVoice() { if (state.voice && synth && !synth.speaking) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); } }
document.addEventListener('visibilitychange', () => { if (document.hidden) { synth?.cancel(); hearing?.abort(); } });
addEventListener('pagehide', () => synth?.cancel());

/* ---------- first meeting ---------- */
function show(step) {
  $('nameForm').hidden = step !== 'name';
  $('agePick').hidden = step !== 'age';
  $('chat').hidden = step !== 'chat';
  $('menuOpen').hidden = step !== 'chat';
  $('app').classList.toggle('setup', step !== 'chat');
  $('title').textContent = state.name || 'Earnly Buddy';
}
$('nameForm').addEventListener('submit', event => {
  event.preventDefault();
  const name = $('nameInput').value.trim();
  if (!name) return;
  state.name = name; save();
  $('nameInput').blur();
  show('age');
  say(`${name}. ${name}! I love it. That’s me now.`, 'dance');
});
$('agePick').addEventListener('click', event => {
  const age = event.target.closest('button')?.dataset.age;
  if (!age) return;
  state.age = age; save();
  begin(true);
});

const MOVES = [['wave','Wave'],['dance','Dance'],['spin','Spin'],['laugh','Laugh'],['surprise','Tickle'],['sleepy','Nap']];
const STARTERS = ['Tell me about yourself', 'I’m bored', 'Would you rather?', 'Tell me a joke', 'Guess what happened today', 'Play twenty questions', 'Cheer me up'];
const MOVE_LINES = {wave:'Hi hi hi!', dance:'My knees don’t bend, but watch this.', spin:'Wheee! Now the room is spinning.', laugh:'Okay, that got me.', surprise:'Ticklish! Very ticklish!', sleepy:'Five more minutes. I’m charging.'};
function chips() {
  const kid = state.age === 'kid', items = kid ? MOVES : state.turns.length ? [] : STARTERS.slice().sort(() => Math.random() - .5).slice(0, 3).map(t => ['', t]);
  $('chips').replaceChildren(...items.map(([move, label]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label;
    b.onclick = () => move ? say(MOVE_LINES[move], move) : send(label);
    return b;
  }));
  $('chatForm').hidden = kid;
}
function begin(first) {
  show('chat'); chips();
  const last = state.turns.at(-1);
  if (state.age === 'kid') { say('Chatting is for ages 13 and up, but we can still play! Tap a button, or tap me.', 'wave'); return; }
  wake();
  if (caring()) say('Hey. I’m glad you’re here. How are you doing right now?', 'caring', {hold:true});
  else if (first) say('Okay! I’m an AI robot, so no lunch for me, but I’m all ears. Well, two ears. What’s your name?', 'wave');
  else if (last) say(state.you ? pick([`${state.you}! You’re back.`, `Hey ${state.you}. What’s new?`, `There you are, ${state.you}.`]) : pick(['You’re back! What’s new?', 'Oh good, it’s you.', 'Hey, you. How’s today going?']), 'wave');
  else say('Hi! What’s on your mind?', 'wave');
}

/* ---------- waking the server up ---------- */
let awake = null, isAwake = false;
function wake() {
  return awake ||= (async () => {
    for (let i = 0; i < 24; i++) {
      try {
        const r = await fetch(API, {signal:AbortSignal.timeout(15000)});
        if (r.ok) { isAwake = true; return (await r.json()).on !== false; }
      } catch { /* still starting */ }
      await new Promise(done => setTimeout(done, 3000));
    }
    awake = null;
    return false;
  })();
}

/* ---------- chat ---------- */
let busy = false, started = 0, breaks = 0;
const LIMITS = {
  resting:'My battery is empty for today. I’ll be charged up again tomorrow. You can still tap me!',
  player_limit:'We talked a LOT today and my battery needs a rest. Same time tomorrow?',
  slow_down:'Whoa, my antenna is spinning. Give me a few seconds.',
  busy:'My gears got stuck. Try that again?',
  off:'I can’t chat right now, but I’m still very pokeable.',
  sign_in:'That was my free battery for today. Make a free Earnly account and we can keep talking.'
};
async function token() {
  try { return (await window.EarnlyCloud?.session?.())?.access_token || ''; } catch { return ''; }
}
async function ask(text) {
  const key = await token();
  const r = await fetch(API, {
    method:'POST', signal:AbortSignal.timeout(45000),
    headers:{'Content-Type':'application/json', ...(key && {Authorization:'Bearer ' + key})},
    body:JSON.stringify({text, name:state.name, you:state.you, notes:state.notes, turns:state.turns.slice(-14), teen:state.age === 'teen', care:caring()})
  });
  return r.json();
}
async function send(raw) {
  const text = raw.trim().slice(0, 500);
  if (!text || busy || state.age === 'kid') return;
  busy = true;
  unlockVoice();
  $('text').value = ''; grow();
  $('chips').replaceChildren();
  $('mine').textContent = text; $('mine').hidden = false;
  $('chat').classList.add('waiting');
  let answer = null;
  try {
    if (!isAwake) {
      say('Hang on, I’m just waking up. This can take a minute.', 'sleepy', {hold:true});
      if (!await wake()) answer = {limit:'off'};
      else say('Okay! I’m up. Let me think.', 'happy');
    }
    if (!answer) { thinking(); answer = await ask(text); }
    if (answer?.limit === 'busy') { await new Promise(done => setTimeout(done, 4500)); answer = await ask(text); }
  } catch { answer = {limit:'busy'}; }
  $('chat').classList.remove('waiting');
  busy = false;
  if (!answer?.say) return limited(answer?.limit, text);
  if (answer.care) state.careUntil = Date.now() + 864e5;
  state.turns.push({who:'me', text}, {who:'buddy', text:answer.say.slice(0, 900)});
  state.turns = state.turns.slice(-60);
  learnName(text);
  for (const note of answer.remember || []) if (!state.notes.includes(note)) state.notes.push(note);
  state.notes = state.notes.slice(-24);
  save();
  say(answer.say, answer.mood, {hold:answer.mood === 'caring'});
  offerVoice();
  takeABreak();
}
/* Once, a few messages in: people do not go looking for a voice in a menu. */
function offerVoice() {
  if (!synth || state.voice || state.offered || caring() || state.turns.length < 4) return;
  state.offered = true; save();
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = 'Hear my voice';
  b.onclick = () => { state.voice = true; save(); $('chips').replaceChildren(); speak($('say').textContent); };
  $('chips').replaceChildren(b);
}
function limited(limit, text) {
  say(LIMITS[limit] || LIMITS.busy, ['resting', 'player_limit'].includes(limit) ? 'sleepy' : 'curious', {hold:['resting', 'player_limit'].includes(limit)});
  if (!['resting', 'player_limit', 'sign_in'].includes(limit) && !$('text').value) { $('text').value = text; grow(); $('mine').hidden = true; }
  if (limit === 'sign_in') {
    const a = document.createElement('a');
    a.href = 'account.html#create-account'; a.textContent = 'Make a free account';
    $('chips').replaceChildren(a);
  }
}
/* The very first answer is usually a name, so remember it even when it is a single word. */
function learnName(text) {
  const words = text.match(/^(?:(?:hi|hey|hello)[,! ]+)?(?:i[’']?m|i am|my name is|my name[’']?s|call me|it[’']?s)\s+([\p{L}][\p{L}’'-]{1,19})[.!]*$/iu) || (state.turns.length === 2 && text.match(/^([\p{L}][\p{L}’'-]{1,19})[.!]*$/u));
  const word = words?.[1];
  if (!word || /^(bored|good|fine|ok|okay|tired|sad|happy|hungry|back|here|sorry|not|hi|hey|hello|yes|no|nope|yeah|great|lonely|sick|busy|nothing|idk|lol|why|what|who|you|nobody|mad|angry|scared|done|well)$/i.test(word)) return;
  state.you = word[0].toUpperCase() + word.slice(1);
}
/* A nudge to take a break after a long stretch, and a reminder of what I am. */
function takeABreak() {
  const now = Date.now();
  started ||= now;
  const every = state.age === 'teen' ? 36e5 : 72e5;
  if (caring() || now - started < every * (breaks + 1)) return;
  breaks++;
  setTimeout(() => { if (!busy) say('Quick robot reminder: I’m an AI, and we’ve been at this a while. Stretch, drink some water, go find a human. I’ll be right here.', 'happy'); }, 9000);
}
const box = $('text');
function grow() { box.style.height = 'auto'; box.style.height = Math.min(box.scrollHeight, 110) + 'px'; }
box.addEventListener('input', grow);
box.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); send(box.value); } });
$('chatForm').addEventListener('submit', event => { event.preventDefault(); send(box.value); });

/* ---------- talking to him ---------- */
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let hearing = null;
if (Recognition) {
  const mic = $('mic');
  mic.hidden = false;
  mic.onclick = () => {
    if (hearing) { hearing.stop(); return; }
    if (busy) return;
    synth?.cancel(); unlockVoice();
    let heard = '', problem = '';
    const r = hearing = new Recognition();
    r.lang = navigator.language || 'en-US'; r.interimResults = true; r.maxAlternatives = 1;
    r.onresult = event => { heard = [...event.results].map(x => x[0].transcript).join(' ').trim(); box.value = heard; grow(); };
    r.onerror = event => { problem = event.error; };
    r.onend = () => {
      hearing = null; mic.setAttribute('aria-pressed', 'false'); mic.setAttribute('aria-label', 'Talk instead of typing');
      if (heard && problem !== 'aborted') send(heard);
      else if (/not-allowed|service-not-allowed/.test(problem)) say('I can’t hear you yet. Allow the microphone in your browser settings, or just type.', 'curious');
      else if (problem !== 'aborted') say('I didn’t catch that. Tap the microphone and try again?', 'curious');
    };
    try { r.start(); } catch { hearing = null; return; }
    mic.setAttribute('aria-pressed', 'true'); mic.setAttribute('aria-label', 'Stop listening');
    $('say').textContent = 'I’m listening…'; play('curious', true);
  };
}

/* Keep the text box above the phone keyboard. */
const view = window.visualViewport;
if (view) {
  const fit = () => { $('app').style.height = view.height + 'px'; $('app').style.transform = `translateY(${view.offsetTop}px)`; };
  view.addEventListener('resize', fit); view.addEventListener('scroll', fit); fit();
}

/* ---------- menu ---------- */
const open = id => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); fill(); $(id).showModal(); };
$('menuOpen').onclick = () => open('menu');
document.addEventListener('click', event => {
  const target = event.target.closest('[data-open],[data-close]');
  if (target?.dataset.open) open(target.dataset.open);
  else if (target) target.closest('dialog').close();
  else if (event.target.tagName === 'DIALOG') event.target.close();
});
const paintVoice = () => {
  $('voice').hidden = !synth; $('voice').setAttribute('aria-checked', state.voice);
  $('tones').hidden = !synth || !state.voice;
  for (const b of $('tones').children) b.setAttribute('aria-pressed', b.dataset.tone === state.tone);
};
$('voice').onclick = () => { state.voice = !state.voice; save(); paintVoice(); if (state.turns.length) $('chips').replaceChildren(); if (state.voice) speak('Hey! This is what I sound like.'); else synth?.cancel(); };
$('tones').onclick = event => { const tone = event.target.closest('button')?.dataset.tone; if (tone) { state.tone = tone; save(); paintVoice(); speak(pick(['How about this?', 'Testing, testing. Boop.', 'This one feels like me.'])); } };
function fill() {
  paintVoice();
  $('rename').value = state.name;
  $('noteCount').textContent = state.notes.length + (state.you ? 1 : 0) || '';
  $('logList').replaceChildren(...(state.turns.length ? state.turns.map(turn => {
    const p = document.createElement('p');
    p.className = turn.who; p.textContent = turn.text;
    return p;
  }) : [Object.assign(document.createElement('p'), {textContent:'Nothing yet. Say hi!'})]));
  const facts = [...(state.you ? [['you', 'Your name is ' + state.you]] : []), ...state.notes.map((note, i) => [i, note])];
  $('notes').replaceChildren(...(facts.length ? facts.map(([key, note]) => {
    const li = document.createElement('li'), b = document.createElement('button');
    li.append(note, b);
    b.type = 'button'; b.textContent = 'Forget'; b.setAttribute('aria-label', 'Forget: ' + note);
    b.onclick = () => { if (key === 'you') state.you = ''; else state.notes.splice(key, 1); save(); fill(); };
    return li;
  }) : [Object.assign(document.createElement('li'), {textContent:'Nothing yet. Tell me something about you!'})]));
}
$('rename').addEventListener('change', event => {
  const name = event.target.value.trim();
  if (!name) { event.target.value = state.name; return; }
  state.name = name; save(); $('title').textContent = name;
});
$('colors').replaceChildren(...COLORS.map(([label, color], i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.style.background = color;
  b.setAttribute('aria-label', label); b.setAttribute('aria-pressed', i === state.color);
  b.onclick = () => { state.color = i; save(); robot?.color(i); [...$('colors').children].forEach((x, j) => x.setAttribute('aria-pressed', i === j)); };
  return b;
}));
/* Two taps to erase, so nothing goes by accident. */
function twice(button, act) {
  const label = button.textContent; let timer;
  button.onclick = () => {
    if (button.dataset.sure) { clearTimeout(timer); delete button.dataset.sure; button.textContent = label; act(); return; }
    button.dataset.sure = 1; button.textContent = 'Tap again to erase';
    timer = setTimeout(() => { delete button.dataset.sure; button.textContent = label; }, 4000);
  };
}
twice($('clearLog'), () => { state.turns = []; save(); fill(); $('mine').hidden = true; chips(); });
twice($('forget'), () => { try { localStorage.removeItem(KEY); } catch { /* nothing saved */ } location.reload(); });

/* ---------- a picture of your room (it never leaves the device) ---------- */
let roomUrl = '';
$('roomPick').addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); $('roomPhoto').click(); } });
$('roomPhoto').addEventListener('change', event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  URL.revokeObjectURL(roomUrl);
  roomUrl = URL.createObjectURL(file);
  $('app').style.backgroundImage = `url(${roomUrl})`;
  $('app').classList.add('room');
  $('roomBar').hidden = false;
  $('menu').close();
  robot?.photo(true);
  say('Nice place! Drag me wherever you want.', 'wave');
});
$('roomSize').addEventListener('input', event => robot?.size(event.target.value / 100));
$('roomDone').onclick = () => {
  URL.revokeObjectURL(roomUrl); roomUrl = '';
  $('app').style.backgroundImage = '';
  $('app').classList.remove('room');
  $('roomBar').hidden = true;
  robot?.photo(false);
  say('Back home. My spot’s still warm.', 'happy');
};

/* Real AR where the phone has it; everywhere else the same button uses a picture of the room. */
$('ar').hidden = !robot;
$('ar').onclick = () => {
  if (!canPlace()) { $('roomPhoto').click(); return; }
  try { placeInRoom(robot.parts); } catch { $('roomPhoto').click(); }
};

if (!state.name) { show('name'); say('Oh! Hi! You found me. I don’t have a name yet.', 'wave'); }
else if (!state.age) { show('age'); say(`It’s me, ${state.name}! One quick question.`, 'wave'); }
else begin(false);
