// Pick an item type the way a player does: tap the category, then the type.
async function selectShopSlot(page,slot){const tab=page.locator('.shop-tabs [data-slot="'+slot+'"]');const group=await tab.getAttribute('data-group');await page.locator('[data-shop-group="'+group+'"]').click();await tab.click();}
async function openShopFilter(page){await page.locator('.shop-refine').evaluate(el=>{el.open=true;});}
module.exports={selectShopSlot,openShopFilter};
