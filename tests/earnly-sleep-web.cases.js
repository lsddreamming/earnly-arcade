const { test, expect, chromium } = require('@playwright/test');
test('Sleep supports guest time logging, trends and deletion without analytics or sign-in', async ({page}) => {
  await page.goto('/earnly-sleep.html');
  await expect(page.getByText('Your sleep journal starts here')).toBeVisible();
  await page.getByRole('button',{name:'Start recording'}).click();
  await expect(page.locator('#notice')).toContainText('Confirm recording consent');
  await page.getByRole('button',{name:'Track time without audio'}).click();
  await expect(page.getByRole('button',{name:'Stop & save'})).toBeVisible();
  await expect(page.locator('.public-footer')).toBeHidden();
  await page.locator('#back').evaluate(a=>a.click());
  await expect(page).toHaveURL(/earnly-sleep\.html$/);
  await expect(page.locator('#notice')).toContainText('Stop and save');
  await page.getByRole('button',{name:'Stop & save'}).click();
  await expect(page.locator('.history-item')).toHaveCount(1);
  await expect(page.locator('.public-footer')).toBeVisible();
  await page.reload();
  await expect(page.locator('.history-item')).toHaveCount(1);
  await page.getByRole('button',{name:'Trends',exact:true}).click();
  await expect(page.locator('#logged')).toHaveText('1');
  await page.getByRole('button',{name:'Privacy',exact:true}).click();
  page.on('dialog', d=>d.accept());
  await page.getByRole('button',{name:'Delete all sleep data'}).click();
  await expect(page.locator('#privacyNotice')).toHaveText('All local sleep data deleted.');
  await page.getByRole('button',{name:'Journal',exact:true}).click();
  await expect(page.getByText('Your sleep journal starts here')).toBeVisible();
});
test('manual duration journal validates time and is private by default',async({page})=>{
  await page.goto('/earnly-sleep.html');
  await page.getByRole('button',{name:'+ Add sleep log'}).click();
  const local = d => new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
  const end=new Date(Date.now()-3600000),start=new Date(end.getTime()-8*3600000);
  await page.locator('#manualStart').fill(local(start));
  await page.locator('#manualEnd').fill(local(end));
  await page.getByRole('button',{name:'Save night'}).click();
  await expect(page.locator('.history-item')).toContainText('8h 00m');
  await page.locator('.history-item').click();
  await expect(page.locator('#report')).toBeVisible();
  await expect(page.getByText('No saved audio segments for this night.')).toBeVisible();
  await expect(page.locator('#reportStats')).toContainText('Not recorded');
  await expect(page.locator('#reportAudio')).toBeHidden();
});
test('captures a playable local microphone segment and keeps it after reload',async({browserName,baseURL})=>{
  test.skip(browserName!=='chromium','Synthetic microphone launch flags are Chromium-specific.');
  const browser=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
  try{
    const context=await browser.newContext({baseURL,permissions:['microphone']});
    const page=await context.newPage();
    await page.goto('/earnly-sleep.html');
    await expect(page.getByText('Your sleep journal starts here')).toBeVisible();
    await page.locator('#consent').check();
    await expect(page.locator('#mode')).toHaveValue('events');
    await page.locator('#mode').selectOption('all');
    await page.getByRole('button',{name:'Start recording'}).click();
    await expect(page.locator('#stop')).toBeVisible();
    await expect(page.locator('#bed')).toBeVisible();
    await page.locator('#noise').selectOption('rain');
    await expect(page.locator('#noiseInfo')).toContainText('Ends at');
    await page.waitForTimeout(1500);
    await page.locator('#stop').click();
    await expect(page.locator('.history-item')).toHaveCount(1);
    const persisted=await page.evaluate(async()=>{
      const d=await new Promise((resolve,reject)=>{const r=indexedDB.open('earnly-sleep-private-v1',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
      try{
        const clips=await new Promise((resolve,reject)=>{const r=d.transaction('clips','readonly').objectStore('clips').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
        return clips.length===1&&clips[0].bytes instanceof ArrayBuffer&&clips[0].bytes.byteLength>0&&typeof clips[0].mimeType==='string';
      }finally{d.close();}
    });
    expect(persisted).toBe(true);
    await page.reload();
    await page.locator('.history-item').click();
    await expect(page.locator('#reportStats')).toContainText('Audio monitored');
    await expect(page.locator('#soundTimeline .timeline-bin')).toHaveCount(24);
    await expect(page.locator('#clipSummary')).toHaveText('1 clip');
    await expect(page.locator('#clips')).toContainText('Bedside sound on');
    await page.locator('#clips select').selectOption('Snoring');
    await expect(page.locator('#clips select')).toBeEnabled();
    await page.reload();
    await page.locator('.history-item').click();
    await expect(page.locator('#clips select')).toHaveValue('Snoring');
    await page.getByRole('button',{name:'Load & play'}).click();
    await expect(page.locator('audio')).toBeVisible();
    await expect.poll(async()=>page.locator('audio').evaluate(a=>a.readyState)).toBeGreaterThan(0);
    expect(await page.locator('audio').evaluate(a=>a.error)).toBeNull();
  }finally{await browser.close();}
});

test('night report shows actual sound events and paginates stored clips',async({page})=>{
  await page.goto('/earnly-sleep.html');
  await expect(page.getByText('Your sleep journal starts here')).toBeVisible();
  await page.evaluate(async()=>{
    const database=await new Promise((resolve,reject)=>{const request=indexedDB.open('earnly-sleep-private-v1',1);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(new Error(request.error?.message||'Opening fixture database failed'));});
    const start=Date.now()-8*3600000, end=start+8*3600000;
    await new Promise((resolve,reject)=>{
      const transaction=database.transaction(['nights','clips'],'readwrite');
      transaction.oncomplete=resolve;
      transaction.onabort=()=>reject(new Error(transaction.error?.message||'Fixture transaction aborted'));
      transaction.onerror=event=>reject(new Error(event.target.error?.message||'Fixture write failed'));
      // One second of 16-bit mono PCM silence, with a real WAV header.
      const bytes=new ArrayBuffer(44+16000),view=new DataView(bytes);
      const str=(offset,value)=>{for(let i=0;i<value.length;i++)view.setUint8(offset+i,value.charCodeAt(i));};
      str(0,'RIFF');view.setUint32(4,bytes.byteLength-8,true);str(8,'WAVE');str(12,'fmt ');
      view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
      view.setUint32(24,8000,true);view.setUint32(28,16000,true);view.setUint16(32,2,true);
      view.setUint16(34,16,true);str(36,'data');view.setUint32(40,16000,true);
      transaction.objectStore('nights').put({id:'fixture-night',started:start,ended:end,lastSaved:end,mode:'all',clipCount:31,eventCount:2,audioMs:620000,state:'interrupted'});
      for(let i=0;i<31;i++){
        const started=start+i*15*60000;
        transaction.objectStore('clips').put({id:'fixture-clip-'+i,nightId:'fixture-night',started,ended:started+20000,detected:i===1||i===28,peak:-50,bytes,mimeType:'audio/wav'});
      }
    });
    database.close();
  });
  await page.reload();
  await expect(page.locator('.history-item')).toContainText('Interrupted');
  await page.locator('.history-item').click();
  await expect(page.locator('#reportStats')).toContainText('8h 00m');
  await expect(page.locator('#reportStats')).toContainText('0h 10m');
  await expect(page.locator('#timelineSummary')).toContainText('2 saved sound events');
  await expect(page.locator('.timeline-bin.has-events')).toHaveCount(2);
  await expect(page.locator('#clips .clip')).toHaveCount(30);
  await page.getByRole('button',{name:'Show more clips (1 remaining)'}).click();
  await expect(page.locator('#clips .clip')).toHaveCount(31);
  await page.getByRole('button',{name:'Sound events',exact:true}).click();
  await expect(page.locator('#clips .clip')).toHaveCount(2);
  await expect(page.locator('#moreClips')).toBeHidden();
  await page.getByRole('button',{name:'Load & play'}).first().click();
  await expect(page.locator('#clips audio')).toHaveCount(1);
  await expect(page.locator('#clips audio')).toHaveAttribute('src',/^blob:/);
  await expect(page.getByRole('slider',{name:'Seek in clip'})).toBeVisible();
  await page.locator('#clips select').first().selectOption('Talking');
  await page.getByRole('button',{name:'Talking · 1'}).click();
  await expect(page.locator('#clips .clip')).toHaveCount(1);
  await expect(page.locator('#clips select')).toHaveValue('Talking');
  await page.locator('#closeReport').click();
  await page.locator('#dates button').first().click();
  await page.getByRole('button',{name:'Talking · 1'}).click();
  await expect(page.locator('#clips .clip')).toHaveCount(1);
  await page.getByRole('button',{name:'Sound events',exact:true}).click();
  await page.getByRole('button',{name:'All clips',exact:true}).click();
  await expect(page.locator('#clips .clip')).toHaveCount(30);
});


test('steady bedside noise saves no clips but a louder change does',async({page,browserName})=>{
  test.skip(browserName!=='chromium','Synthetic Web Audio source in Chromium');
  await page.addInitScript(()=>{
    navigator.mediaDevices.getUserMedia=async()=>{
      const ctx=new AudioContext(), osc=ctx.createOscillator(), gain=ctx.createGain();
      const out=ctx.createMediaStreamDestination();
      gain.gain.value=0;
      document.querySelector('#noise').addEventListener('change',()=>{gain.gain.value=.08;},{once:true});
      osc.connect(gain).connect(out);osc.start();await ctx.resume();
      window.raiseLevel=()=>{gain.gain.value=.6;};
      return out.stream;
    };
  });
  await page.goto('/earnly-sleep.html');
  await expect(page.getByText('Your sleep journal starts here')).toBeVisible();
  for(const louder of [false,true]){
    await page.locator('#consent').check();
    await page.locator('#start').click();
    await page.locator('#noise').selectOption('white');
    await expect(page.locator('#captureStatus')).toContainText('learning background');
    await expect(page.locator('#captureStatus')).toContainText('listening',{timeout:8000});
    if(louder){
      await page.evaluate(()=>window.raiseLevel());
      await expect(page.locator('#captureStatus')).toContainText('sound detected');
    }
    await page.locator('#stop').click();
    await expect(page.locator('.history-item')).toHaveCount(louder?2:1);
    await expect(page.locator('.history-item').first()).toContainText(louder?'1 audio clips':'0 audio clips');
  }
});
