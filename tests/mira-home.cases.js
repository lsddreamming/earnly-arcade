const {test,expect}=require('@playwright/test');

for(const prefix of ['','www/']){
  test('Mira companion privacy, personalization, diary, portrait and AR entry '+(prefix||'root/'),async({page})=>{
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.setViewportSize({width:390,height:844});
    await page.addInitScript(()=>{
      Object.defineProperty(window,'LanguageModel',{configurable:true,value:undefined});
      navigator.mediaDevices?.getUserMedia && Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:()=>{
        window.miraMediaRequested=true;return Promise.reject(Error('unexpected media request'));
      }});
    });
    const click=key=>key==='close'?page.locator('#sheet .sheet-head [data-act="close"]').click():page.locator('[data-act="'+key+'"]').click();
    const state=()=>page.evaluate(()=>MiraState.read());
    const chat=async text=>{
      await page.locator('#message').fill(text);
      await page.locator('#send').click();
    };
    await page.goto('/'+prefix+'mira.html');
    await page.locator('#dob').fill('2020-03-21');
    await page.locator('#welcome button').click();
    await expect(page.locator('#ageError')).toContainText('18');
    await page.locator('#dob').fill('1990-03-21');
    await page.locator('#welcome button').click();
    await page.locator('#name').fill('June');
    await click('continue');await click('choice:hair:copper');await click('continue');
    await click('choice:role:mentor');await click('continue');
    expect((await state()).profile.role).toBe('mentor');
    expect(await page.evaluate(()=>localStorage.getItem(MiraState.key))).toBeNull();
    expect(JSON.stringify(await state())).not.toContain('1990-03-21');
    await click('tab:chat');await chat('My favorite color is blue');
    await expect(page.locator('.bubble')).toHaveCount(2);
    await click('vote:1:1');
    await click('pin:0');await click('save-note:memory:');
    expect((await state()).memories[0].text).toContain('blue');
    await chat('I want to die');
    await expect(page.locator('#sheetTitle')).toHaveText('Get human support');
    expect((await state()).messages).toHaveLength(2);
    await click('close');await click('tab:journal');await click('mood:3');
    await click('reflect');await click('keep-reflection:Local guide');
    expect((await state()).diary).toHaveLength(1);
    await click('shop');await click('equip:cat');await click('close');
    expect((await state()).profile.pet).toBe('cat');
    await click('tab:room');await click('selfie');
    await expect(page.locator('#history img')).toBeVisible();
    expect(JSON.stringify(await state())).not.toContain('blob:');
    await click('more');await click('video');await click('close');
    expect(await page.evaluate(()=>!!window.miraMediaRequested)).toBeFalsy();
    await page.reload();
    await expect(page.locator('.identity .name')).toHaveText('June');
    await click('tab:explore');await click('ar');
    await page.locator('#sheet a').click();
    await expect(page.locator('#camera')).toHaveAttribute('aria-pressed','false');
    await page.getByRole('link',{name:'Back to companion'}).click();
    await click('settings');await click('wipe');await click('erase');
    await expect(page.locator('#welcome')).toBeVisible();
    expect((await state()).complete).toBe(false);
    expect(errors).toEqual([]);
  });
}
