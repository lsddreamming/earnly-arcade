const {test, expect} = require('@playwright/test');
const KEY = 'earnlyBuddy';
// The robot is live 3D, which is slow on test machines without a graphics card.
test.describe.configure({timeout:120000});

/* Stands in for the chat server. Nothing here reaches the real AI. */
async function server(page, answers) {
  const sent = [];
  await page.route('**/*', route => {
    const url = route.request().url();
    if (/onrender\.com\/buddy$/.test(url)) {
      const headers = {'access-control-allow-origin':'*', 'access-control-allow-headers':'*'};
      if (route.request().method() === 'OPTIONS') return route.fulfill({status:204, headers});
      if (route.request().method() === 'GET') return route.fulfill({headers, json:{awake:true, on:true}});
      sent.push(route.request().postDataJSON());
      return route.fulfill({headers, json:answers[Math.min(sent.length, answers.length) - 1]});
    }
    return url.startsWith('http://127.0.0.1') || url.startsWith('blob:') || url.startsWith('data:') ? route.continue() : route.abort();
  });
  return sent;
}
async function meet(page, age = '18 or older') {
  await page.goto('/buddy.html');
  await page.getByLabel('What’s my name?').fill('Pickle');
  await page.getByRole('button', {name:'That’s it'}).click();
  await page.getByRole('button', {name:age}).click();
}
/* Some of the Macs GitHub lends us cannot draw 3D, even though they say they can. There, the page must still work
   without the robot. One Safari machine and the desktop run set REQUIRE_3D, so the robot is always checked somewhere. */
async function draws3d(page) {
  const why = await page.locator('#stage.flat').count() ? await page.locator('#stage').getAttribute('data-why') : '';
  if (process.env.REQUIRE_3D) expect(why, 'the robot must draw on this machine').toBe('');
  if (why) console.log('No robot on this machine: ' + why);
  return !why;
}
const message = page => page.getByRole('textbox', {name:'Message'});
const talk = async (page, text) => { await message(page).fill(text); await message(page).press('Enter'); };

test('Name a robot, chat, and it remembers after a reload', async ({page}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const sent = await server(page, [{say:'Justin! Great name.', mood:'happy', remember:['Has a dog named Rex']}, {say:'Rex is a legend.', mood:'laugh', remember:[]}]);
  await meet(page);
  await expect(page.getByRole('heading', {level:1})).toHaveText(/Pickle\s*AI robot/);
  await talk(page, 'Justin');
  await expect(page.locator('#say')).toHaveText('Justin! Great name.');
  await talk(page, 'What do you think of my dog?');
  await expect(page.locator('#say')).toHaveText('Rex is a legend.');
  expect(sent[1]).toMatchObject({name:'Pickle', you:'Justin', notes:['Has a dog named Rex'], teen:false, care:false});
  expect(sent[1].turns).toHaveLength(2);
  await page.reload();
  await expect(page.locator('#say')).toContainText('Justin');
  await page.getByRole('button', {name:'Menu'}).click();
  await page.getByRole('button', {name:/What I remember/}).click();
  await page.getByRole('button', {name:'Forget: Has a dog named Rex'}).click();
  expect(await page.evaluate(k => JSON.parse(localStorage[k]).notes, KEY)).toEqual([]);
  expect(errors).toEqual([]);
});

test('Someone in crisis sees real help, and the robot stays serious afterwards', async ({page}) => {
  const help = 'I’m really glad you told me. In the US you can call or text 988 any time.';
  const sent = await server(page, [{say:help, mood:'caring', remember:[], care:true}, {say:'I’m here. Who is near you?', mood:'caring', remember:[], care:true}]);
  await meet(page);
  await talk(page, 'i want to die');
  await expect(page.locator('#say')).toHaveText(help);
  await talk(page, 'i don’t know');
  await expect(page.locator('#say')).toHaveText('I’m here. Who is near you?');
  expect(sent[1].care).toBe(true);
  // A stray tap must not make him giggle over it.
  await page.locator('#robot').click();
  await expect(page.locator('#say')).toHaveText('I’m here. Who is near you?');
  await page.getByRole('button', {name:'Menu'}).click();
  await page.getByRole('button', {name:/About, privacy/}).click();
  await expect(page.locator('#about a[href="tel:988"]')).toBeVisible();
});

test('Under 13s can play but not chat, and teens are marked as teens', async ({page}) => {
  const sent = await server(page, [{say:'Hey!', mood:'wave', remember:[]}]);
  await meet(page, 'Under 13');
  await expect(message(page)).toBeHidden();
  await page.getByRole('button', {name:'Dance'}).click();
  await expect(page.locator('#say')).toContainText('knees');
  expect(sent).toHaveLength(0);
  await page.evaluate(k => localStorage.removeItem(k), KEY);
  await meet(page, '13 to 17');
  await talk(page, 'hello');
  await expect(page.locator('#say')).toHaveText('Hey!');
  expect(sent[0].teen).toBe(true);
});

test('Running out for the day is friendly and keeps what you typed', async ({page}) => {
  await server(page, [{limit:'sign_in'}, {limit:'resting'}, {limit:'slow_down'}]);
  await meet(page);
  await talk(page, 'hi');
  await expect(page.getByRole('link', {name:'Make a free account'})).toHaveAttribute('href', 'account.html#create-account');
  await talk(page, 'hi again');
  await expect(page.locator('#say')).toContainText('battery is empty');
  await talk(page, 'important words');
  await expect(message(page)).toHaveValue('important words');
});

test('The page fits every screen and long answers can be read', async ({page}) => {
  await server(page, [{say:'word '.repeat(150).trim(), mood:'happy', remember:[]}]);
  await meet(page);
  await talk(page, 'tell me a story');
  await expect(page.locator('#say')).toHaveClass(/long/);
  for (const [width, height] of [[320, 568], [393, 852], [852, 393], [1280, 800]]) {
    await page.setViewportSize({width, height});
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const box = await page.locator('#chatForm').boundingBox();
    expect(box.y + box.height).toBeLessThanOrEqual(height);
  }
  if (await draws3d(page)) await expect(page.locator('#robot canvas')).toHaveCount(1);
  else {
    await expect(page.locator('#robot canvas')).toHaveCount(0);
    await expect(page.locator('#ar')).toBeHidden();
  }
});

test('He talks out loud only when asked, and listens when you tap the microphone', async ({page}) => {
  await page.addInitScript(() => {
    window.spoken = [];
    const synth = {speaking:false, getVoices:() => [{name:'Test', lang:'en-US', voiceURI:'t', localService:true, default:true}], addEventListener() {}, cancel() {},
      speak(u) { if (u.volume !== 0) window.spoken.push({text:u.text, pitch:u.pitch}); setTimeout(() => { u.onstart?.(); u.onend?.(); }, 10); }};
    Object.defineProperty(window, 'speechSynthesis', {value:synth, configurable:true});
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    window.SpeechRecognition = window.webkitSpeechRecognition = class {
      start() { setTimeout(() => { const r = [{transcript:'what is up'}]; this.onresult({results:[r]}); this.onend(); }, 50); }
      stop() {} abort() {}
    };
  });
  const sent = await server(page, [{say:'Hey there.', mood:'happy', remember:[]}, {say:'Not much, you?', mood:'laugh', remember:[]}]);
  await meet(page);
  await talk(page, 'hello friend');
  await expect(page.locator('#say')).toHaveText('Hey there.');
  expect(await page.evaluate(() => window.spoken)).toEqual([]);
  await page.getByRole('button', {name:'Menu'}).click();
  await page.getByRole('switch', {name:'Talk out loud'}).click();
  await page.getByRole('button', {name:'High'}).click();
  await page.locator('#menu [data-close]').click();
  await page.getByRole('button', {name:'Talk instead of typing'}).click();
  await expect(page.locator('#say')).toHaveText('Not much, you?');
  expect(sent[1].text).toBe('what is up');
  const last = (await page.evaluate(() => window.spoken)).at(-1);
  expect(last).toEqual({text:'Not much, you?', pitch:1.75});
});

test('In my room packs a robot file iPhones can open, and other phones use a photo', async ({page}) => {
  await server(page, []);
  await meet(page);
  test.skip(!await draws3d(page), 'This machine cannot draw 3D, so there is no robot to pack.');
  const button = page.getByRole('button', {name:'In my room'});
  await expect(button).toBeVisible();
  const file = await page.evaluate(async () => {
    const {createRobot} = await import('./buddy-robot.js?v=5'), {pack} = await import('./buddy-ar.js?v=1');
    const box = document.createElement('div'); box.style.cssText = 'width:200px;height:200px'; document.body.append(box);
    const blob = pack(createRobot(box).parts), bytes = new Uint8Array(await blob.arrayBuffer()), view = new DataView(bytes.buffer), files = [];
    for (let at = 0; view.getUint32(at, true) === 0x04034b50;) {
      const size = view.getUint32(at + 18, true), name = view.getUint16(at + 26, true), start = at + 30 + name + view.getUint16(at + 28, true);
      files.push({name:new TextDecoder().decode(bytes.subarray(at + 30, at + 30 + name)), packed:view.getUint16(at + 8, true), aligned:start % 64 === 0, size});
      if (files.length === 1) files[0].text = new TextDecoder().decode(bytes.subarray(start, start + size));
      at = start + size;
    }
    box.remove();
    return {type:blob.type, files};
  });
  expect(file.type).toBe('model/vnd.usdz+zip');
  expect(file.files.map(f => f.name)).toEqual(['model.usda', 'textures/face.png']);
  for (const f of file.files) expect(f).toMatchObject({packed:0, aligned:true});
  const usda = file.files[0].text;
  expect(usda.startsWith('#usda 1.0\n')).toBe(true);
  expect(usda).toContain('preliminary:anchoring:type = "plane"');
  expect(usda).toContain('xformOp:orient.timeSamples');
  expect(usda).not.toMatch(/NaN|undefined|Infinity/);
  // This test browser has no AR viewer, so the button must fall back to the photo picker.
  const picker = page.waitForEvent('filechooser');
  await button.click();
  await picker;
});

test('He keeps one steady animation loop after the phone leaves and comes back', async ({page}) => {
  // Counts how many times the robot is drawn in each screen refresh.
  await page.addInitScript(() => {
    const ask = window.requestAnimationFrame.bind(window);
    window.draws = new Map();
    window.requestAnimationFrame = run => ask(now => { if (run.name === 'frame') window.draws.set(now, (window.draws.get(now) || 0) + 1); run(now); });
  });
  await server(page, []);
  await meet(page);
  test.skip(!await draws3d(page), 'This machine cannot draw 3D, so there is no animation loop.');
  const most = () => page.evaluate(async () => {
    window.draws.clear();
    while (window.draws.size < 5) await new Promise(done => setTimeout(done, 100));
    return Math.max(...window.draws.values());
  });
  expect(await most()).toBe(1);
  // Browsers hold the next frame while a page is hidden, so leaving and returning happens with one still waiting.
  await page.evaluate(() => {
    for (let i = 0; i < 3; i++) for (const hidden of [true, false]) {
      Object.defineProperty(document, 'hidden', {value:hidden, configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
    }
  });
  expect(await most()).toBe(1);
});

test('In a room picture he stays where you put him, and cannot be dragged out of reach', async ({page}) => {
  await server(page, []);
  await meet(page);
  test.skip(!await draws3d(page), 'This machine cannot draw 3D, so there is no robot to place.');
  const at = await page.evaluate(async () => {
    const {createRobot} = await import('./buddy-robot.js?v=5');
    const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;width:360px;height:600px;z-index:99'; document.body.append(box);
    const robot = createRobot(box), canvas = box.firstChild; canvas.style.cssText = 'width:100%;height:100%';
    const settle = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    const look = async () => { await settle(); return robot.where(); };
    canvas.setPointerCapture = () => {};
    const drag = (x, y) => { for (const [type, px, py] of [['pointerdown', 180, 300], ['pointermove', 180 + x, 300 + y], ['pointerup', 180 + x, 300 + y]]) canvas.dispatchEvent(new PointerEvent(type, {clientX:px, clientY:py, pointerId:1})); };
    await settle(); robot.photo(true); drag(40, -30);
    const placed = await look();
    robot.gap(320); const talking = await look();
    box.style.height = '500px'; const typed = await look();
    box.style.height = '260px'; const keyboard = await look();
    box.style.height = '600px'; const back = await look();
    drag(4000, 4000); const far = await look();
    box.remove();
    return {placed, talking, typed, keyboard, back, far};
  });
  // Breathing and blinking never move his feet, so the same spot means the same pixels.
  for (const now of [at.talking, at.typed, at.back]) for (const part of ['feet', 'head']) for (const axis of ['x', 'y'])
    expect(Math.abs(now[part][axis] - at.placed[part][axis])).toBeLessThan(3);
  expect(at.keyboard.feet.y).toBeLessThan(260);
  expect(at.far.feet.x).toBeLessThan(360);
  expect(at.far.head.y).toBeLessThan(600);
});
