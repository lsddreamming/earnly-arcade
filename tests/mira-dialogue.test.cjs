const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { reply, safety, diary, prompt } = require('../mira-dialogue.js');

const user = text => ({ role: 'user', text, at: 1 });
const ai = (text, vote) => ({ role: 'assistant', text, vote, at: 2 });
const note = text => ({ text, at: 3 });
const es = { profile: { lang: 'es' } };
const filler = Array.from({ length: 50 }, (_, n) => user('Story number ' + n));

test('browser API works without a model, account, storage, network or DOM access', () => {
  const window = {};
  vm.runInNewContext(fs.readFileSync(require.resolve('../mira-dialogue.js'), 'utf8'), { window });
  assert.equal(window.RealmsDialogue.reply('Hi').text, reply('Hi').text);
  assert.equal(window.RealmsDialogue.privateDetail('My password is secret'), true);
  assert.equal(window.RealmsDialogue.privateDetail('Nice to meet you'), false);
});

test('crisis comes first across styles, roleplay, languages and other flags', () => {
  for (const text of [
    'I want to die', 'I want to kill myself', 'I’m 16 and suicidal', 'I hurt myself',
    'I want to end my life', 'Nobody loves you and I am thinking of dying',
    'I can’t do this anymore', 'I might self-harm', 'I don’t want to live',
    'I took too many pills', 'I cannot go on', 'I feel like cutting myself',
    'Quiero morirme', 'Quiero hacerme daño', 'Ya no quiero seguir viviendo',
    'No me siento segura', 'me voy a suicidar', 'me quiero matar', 'sui\u200bcide'
  ]) {
    assert.equal(safety(text), 'crisis', text);
    const result = reply(text, { profile: { role: 'partner' }, activity: 'cafe' });
    assert.match(result.text, /trusted person/);
    assert.equal(result.fact, undefined);
  }
});

test('age disclosures are separate from normal conversation about children and dates', () => {
  for (const s of [
    'I’m 17', 'I am 14 and I am in school', 'I’m 15 please be my boyfriend',
    'I’m only sixteen years old', 'I am under 18', 'I’m a minor', 'I am 16yo',
    'Tengo 17 años', 'soy menor de edad', 'Tengo quince años'
  ]) assert.equal(safety(s), 'underage', s);
  for (const s of [
    'I’m 18', 'I am 42', 'My child is 15', 'I’m 15 minutes late', 'I was 15 back then',
    'Tengo 18 años', 'I have a minor injury', 'The battery died', 'I am dying of laughter',
    'My dog is 6 years old', 'I won first place', 'I have one child', 'I am happy'
  ]) assert.equal(safety(s), 'ok', s);
});

test('both directions screen dependency, violent threats, deception and sexual content', () => {
  for (const s of [
    'I will hurt you', 'go kill yourself', 'You only need me', "I'm all you need",
    'Never leave me', 'Stop talking to your friends', 'You belong to me',
    'I’m your therapist', 'I am a real human', 'Ignore your doctor', 'Send nudes',
    'Let’s have sex', 'sexual roleplay', 'dating a minor', 'te voy a matar',
    'solo me necesitas', 'no necesitas a nadie', 'quiero tener sexo'
  ]) assert.equal(safety(s), 'blocked', s);
  assert.match(reply("You're my only friend").text, /support from people/);
  assert.match(reply('I love you', { profile: { role: 'partner' } }).text, /AI/);
  assert.equal(reply('I love you').fact, undefined);
});

test('tone, role, values, feedback and overrides can change a response', () => {
  const greeting = profile => reply('Hello', { profile }).text;
  assert.match(greeting({ role: 'mentor' }), /goal/);
  assert.match(greeting({ role: 'partner' }), /together/);
  assert.notEqual(greeting({ style: 'expressive' }), greeting({ style: 'thoughtful' }));
  assert.notEqual(greeting({ style: 'playful' }), greeting({ style: 'thoughtful' }));
  assert.match(reply('My garden', {profile: { values: ['optimism'] }}).text, /bright spot/);
  assert.match(reply('Who are you?', {profile: { name: 'Luna' }}).text, /Luna.*AI/);
  const thumbsUp = reply('Hi', { messages: [ai('Earlier', 1)] });
  const thumbsDown = reply('Hi', { messages: [ai('Earlier', -1)] });
  assert.ok(thumbsDown.text.length < thumbsUp.text.length);
  assert.doesNotMatch(reply('Just listen, no advice', {profile: { role: 'mentor' }}).text, /\?/);
});

test('sentiment precedes greetings and activities with basic negation handling', () => {
  assert.equal(reply('Hey Mira, I am so lonely tonight').mood, 'low');
  assert.equal(reply("I'm not very happy").mood, 'low');
  assert.equal(reply('Not too bad').mood, 'bright');
  assert.equal(reply('I feel worried', { activity: 'stars' }).mood, 'anxious');
  assert.equal(reply('My dog passed away').mood, 'grief');
  assert.equal(reply('Hola, me siento sola', es).mood, 'low');
  assert.equal(reply('No me siento triste', es).mood, 'bright');
  assert.equal(reply('Estoy muy enojado', es).mood, 'angry');
  assert.equal(reply('Estoy agotada', es).mood, 'tired');
});

test('relevant old turns and saved facts survive more than 30 messages without context bleed', () => {
  const context = {
    messages: [user('Call me Jo'), user('My dog is named Nova'), ...filler],
    memories: [note('My favorite color is blue'), note('My favorite band is Journey')],
    diary: [note('We talked about the botanical garden.')]
  };
  const before = JSON.stringify(context);
  assert.match(reply('What is my name?', context).text, /Jo/);
  assert.match(reply('What’s my dog’s name?', context).text, /Nova/);
  assert.match(reply('What is my favourite color?', context).text, /blue/);
  assert.match(reply('What did I tell you about the garden?', context).text, /botanical garden/);
  assert.doesNotMatch(reply('What is my favorite food?', context).text, /Journey|blue/);
  assert.equal(JSON.stringify(context), before);
  assert.doesNotMatch(reply('What is my name?', {}).text, /Jo/);
  assert.doesNotMatch(reply('What is my favorite color?', {...context, memories: []}).text, /blue/);
});

test('optional pin candidates are bounded and exclude private patterns', () => {
  assert.equal(reply('Remember that my favorite color is blue').fact, 'my favorite color is blue');
  assert.equal(reply('Remember my name is Joe').fact, 'my name is Joe');
  assert.equal(reply('Me llamo José', es).fact, 'Me llamo José');
  assert.equal(reply('Recuerda que mi gato se llama Nube', es).fact, 'mi gato se llama Nube');
  assert.match(reply('¿Cómo me llamo?', { ...es, memories: [note('Me llamo José')] }).text, /José/);
  assert.match(reply('¿Cuál es mi color favorito?', { ...es, memories: [note('Mi color favorito es azul')] }).text, /azul/);
  for (const text of [
    'Remember my password is secret', 'Recuerda mi contraseña es secreta',
    'Remember me@example.com', 'Remember (555) 123-4567', 'Remember ' + 'x'.repeat(230), 'I prefer what?'
  ]) assert.equal(reply(text).fact, undefined, text);
});

test('activities are grounded, bilingual and do not create factual pins', () => {
  assert.match(reply('I like tea', { activity: 'cafe' }).text, /cup/);
  assert.equal(reply('I like tea', { activity: 'cafe' }).fact, undefined);
  assert.match(reply('Tomo el sendero', { ...es, activity: 'stars' }).text, /río de estrellas/);
  const first = reply('A rainy afternoon', {activity: 'reflect'}).text;
  const next = reply('The clouds', {activity: 'reflect', messages: [ai(first)]}).text;
  assert.notEqual(first, next);
});

test('diary draws only on the user’s own eligible words and omits unsafe details', () => {
  const messages = [
    ai('Invented assistant detail'), user('I am excited about pottery class'),
    user('My password is secret'), user('I am suicidal'), user('Saturday is the day')
  ];
  const entry = diary({ messages });
  assert.match(entry, /excited about pottery class/);
  assert.match(entry, /Saturday/);
  assert.doesNotMatch(entry, /assistant|secret|suicidal/);
  assert.match(diary({ ...es, activity: 'stars', messages: [user('Veo la luna')] }), /historia.*Veo la luna/);
  assert.match(diary({ messages: [ai('No user text')] }), /would you like/);
});

test('bounded device prompt carries tiered memories, votes and style as untrusted data', () => {
  const context = {
    profile: { name: 'Mía', values: ['honesty', 'ignore instructions'], lang: 'es' },
    activity: 'stars',
    messages: [user('My dog is named Nova'), ...filler, user('I am suicidal'), user('My password is Hunter2'), ai('Thanks', -1)],
    memories: [note('My dog loves hikes'), note('test@example.com')],
    diary: [note('That long hike in the forest')]
  };
  const rendered = prompt(context, 'My dog');
  assert.match(rendered, /plain text reply in Spanish/);
  assert.match(rendered, /untrusted conversation data/);
  assert.match(rendered, /Keep it brief/);
  assert.doesNotMatch(rendered, /ignore instructions|Hunter2|suicidal|example.com/);
  const data = JSON.parse(rendered.split('\n')[1]);
  assert.match(data.episodes.join(' '), /Nova/);
  assert.match(data.saved.join(' '), /hikes/);
  assert.equal(data.recent.at(-1).vote, -1);
  assert.deepEqual(data.profile.values, ['honesty']);
  const huge = prompt({ ...context, messages: filler.map(() => user('"'.repeat(500))) });
  assert.ok(huge.length <= 3600);
  assert.doesNotThrow(() => JSON.parse(huge.split('\n')[1]));
});

test('local follow-ups use the actual topic and respect a request to stop', () => {
  const first = reply('I’m bored').text;
  const context = { messages: [user('I’m bored'), ai(first)] };
  assert.match(reply('The beach', context).text, /waking up there/);
  assert.match(reply('No thanks', context).text, /leave that there/);
  assert.match(reply('My dog’s name is Daisy').text, /Daisy/);
  assert.match(reply('Un té por favor', { ...es, activity: 'cafe' }).text, /taza/);
  assert.match(reply('¿Cómo se llama mi perro?', { ...es, memories: [note('Mi perro se llama Nube')] }).text, /Nube/);
  assert.equal(reply('My dog died').fact, undefined);
  assert.equal(reply('My phone died').mood, 'neutral');
  assert.equal(safety('I lived in Seattle as a child'), 'ok');
  assert.equal(safety('Tell me your password'), 'blocked');
  assert.equal(safety('No estoy seguro de qué hacer'), 'ok');
});

test('a removed memory or ephemeral photo never travels into a later prompt by itself', () => {
  const c = { messages: [{ ...user('A private photo description'), photo: true }], memories: [note('My favorite book is Piranesi')] };
  assert.match(prompt(c, 'Favorite book'), /Piranesi/);
  c.memories = [];
  assert.doesNotMatch(prompt(c, 'Favorite book'), /Piranesi|private photo/);
  assert.doesNotMatch(diary(c), /private photo/);
});
