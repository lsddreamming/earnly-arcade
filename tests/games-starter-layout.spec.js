const {test,expect}=require('@playwright/test');

// Every cover is one big Play target. Names, stars and badges must stay inside
// their own tile, with real photos and when photos cannot load.
for(const prefix of ['/', '/www/']){
 for(const width of [320,390,440]){
  for(const pictures of ['loaded','unavailable']){
   test(`game covers line up and stay readable: ${prefix} ${width}px ${pictures}`,async({page,baseURL},info)=>{
    await page.setViewportSize({width,height:956});
    if(pictures==='unavailable')await page.route('**/game-preview-*',route=>route.abort());
    await page.goto(new URL(prefix+'games.html',process.env.EARNLY_CATALOG_BASE_URL||baseURL).href);
    const cards=page.locator('#games > .catalog-tile');
    await expect(cards).toHaveCount(42);
    const photos=cards.locator('.hub-art img');
    if(pictures==='loaded')await expect.poll(()=>photos.evaluateAll(nodes=>nodes.slice(0,6).every(img=>img.complete&&img.naturalWidth>0))).toBe(true);
    else await expect.poll(()=>cards.first().locator('.hub-art.no-photo').count()).toBe(1);
    const layout=await cards.evaluateAll(nodes=>nodes.map(card=>{
     const rect=el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
     const title=card.querySelector('h2');
     return {key:card.dataset.game,card:rect(card),art:rect(card.querySelector('.hub-art')),play:rect(card.querySelector('.game-play-button')),
      title:rect(title),star:rect(card.querySelector('.favorite-button')),
      titleFits:title.scrollWidth<=title.clientWidth+1&&title.scrollHeight<=title.clientHeight+1};
    }));
    for(const item of layout){
     expect(item.play.width,item.key).toBeGreaterThan(item.card.width*.95);
     expect(item.art.width,item.key).toBeGreaterThanOrEqual(85);
     expect(Math.abs(item.art.width-item.art.height),item.key).toBeLessThan(2);
     expect(item.star.width,item.key).toBeGreaterThanOrEqual(43.9);
     expect(item.star.height,item.key).toBeGreaterThanOrEqual(43.9);
     expect(item.titleFits,item.key).toBe(true);
     expect(item.title.top,item.key).toBeGreaterThanOrEqual(item.art.bottom-1);
     for(const box of [item.art,item.title,item.star]){
      expect(box.left,item.key).toBeGreaterThanOrEqual(item.card.left-1);
      expect(box.right,item.key).toBeLessThanOrEqual(item.card.right+1);
      expect(box.bottom,item.key).toBeLessThanOrEqual(item.card.bottom+1);
     }
    }
    // Three across, in even rows.
    expect(layout[2].card.top).toBeCloseTo(layout[0].card.top,0);
    expect(layout[3].card.top).toBeGreaterThanOrEqual(layout[0].card.bottom);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({path:info.outputPath(`games-${width}-${pictures}.png`)});
   });
  }
 }
}
