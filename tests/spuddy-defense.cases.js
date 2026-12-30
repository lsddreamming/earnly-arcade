const { test, expect } = require('@playwright/test');
const fs = require('node:fs');

test('Spuddy Defense keeps its verifier and all local artwork in both web bundles', () => {
  const engine = fs.readFileSync('supabase/functions/patch-cup/engine.js','utf8').trim();
  for(const file of ['spuddy-defense.html','patch-rush.js','patch-field.js','patch-defense.js',
    'patch-defense.css','patch-crew.js','patch-gloops.js','patch-worlds.js']){
    const source = fs.readFileSync(file,'utf8');
    expect(fs.readFileSync('www/'+file,'utf8') === source, file).toBe(true);
    if(file.endsWith('.html')) expect(source.includes(engine)).toBe(true);
  }
});

test('Spuddy Defense preserves Campaign while Crown Rush freezes, upgrades and resumes', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/spuddy-defense.html');
  await expect(page.locator('.map-choice')).toHaveCount(5);
  await page.locator('#play').click();
  await expect(page.locator('#lives')).toHaveText('100');
  await expect(page.locator('#money')).toHaveText('650');
  await page.locator('#pause').click();
  await page.getByRole('button',{name:'Save & return to menu'}).click();
  await page.locator('#rush').click();
  await page.locator('#play').click();
  await expect(page.locator('#lives')).toHaveText('20');
  await expect(page.locator('#towerList canvas')).toHaveCount(8);
  await page.locator('.tower-choice[data-type="1"]').click();
  const field = page.locator('#field');
  const { width, height } = await field.boundingBox();
  const position = height > width ? { x:width/2, y:height*.30 } : { x:width*.30, y:height/2 };
  await field.click({ position });
  await page.locator('#confirmPlace').click();
  await expect(page.locator('#money')).toHaveText('460');
  await field.click({ position });
  await page.locator('#upgradeA').click();
  await expect(page.locator('#money')).toHaveText('278');
  await page.locator('#closeSelection').click();
  await page.locator('#nextWave').click();
  await page.locator('#freeze').click();
  await page.locator('#pause').click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('earnly-spuddy-defense-v1:guest')));
  expect(saved.run.snapshot.money).toBe(650);
  expect(saved.rush.snapshot.towers[0].a).toBe(1);
  expect(saved.rush.snapshot.freezeUntil).toBeGreaterThan(0);
  expect(saved.rush.snapshot.cupMoves).toBeUndefined();
  await page.reload();
  await page.locator('#continue').click();
  await expect(page.locator('#wave')).toHaveText('1 / 12');
  await expect(page.locator('#pause')).toBeInViewport();
  await expect(page.locator('#nextWave')).toBeInViewport();
  await expect(page.locator('.tower-choice').last()).toBeInViewport();
  expect(errors).toEqual([]);
});

test('Crown Rush offers a single persistent relic after each third wave and three boss fights', async ({page}) => {
  await page.goto('/spuddy-defense.html');
  const result = await page.evaluate(() => {
    const game=PatchRush.create({map:'meadows',seed:1});
    const s=game.state;
    const bosses=[];
    for(let w=1;w<=12;w++){
      const boss=PatchRush.forecast(w).boss;
      if(boss) bosses.push([w,boss]);
    }
    const events=[];
    for(let w=1;w<=12;w++){
      events.push(game.action({kind:'wave'}));
      // Exercise the real wave boundary and snapshot without simulating a long match.
      s.queue.length=0;
      game.step();
      const options=PatchRush.draft(s);
      if(options){
        events.push(!game.action({kind:'wave'}));
        events.push(game.action({kind:'relic',id:options[0].id}));
        events.push(!game.action({kind:'relic',id:options[1].id}));
      }
    }
    const copy=PatchRush.create(s);copy.restore(game.snapshot());
    return {bosses,ok:events.every(Boolean),items:copy.state.relics,phase:copy.state.phase};
  });
  expect(result).toEqual({bosses:[[4,'king'],[8,'king'],[12,'queen']],ok:true,items:['bounty','break','rally'],phase:'won'});
});
