-- Spud Slopes gear: cosmetic only, sold through the existing Arcade Coin shop.
-- Apply after the site that carries the artwork is live.
ALTER TABLE public.cosmetic_items DROP CONSTRAINT cosmetic_items_slot_check;
ALTER TABLE public.cosmetic_items ADD CONSTRAINT cosmetic_items_slot_check CHECK(slot IN ('avatar','outfit','weapon','shoes','backpack','face','beard','head','eyes','brows','nose','mouth','hair','marks','pet','frame','pose','effect','army','commander','building','battlefx','jewelry','snowboard','snowjacket','snowtrail'));
ALTER TABLE public.cosmetic_loadouts DROP CONSTRAINT cosmetic_loadouts_slot_check;
ALTER TABLE public.cosmetic_loadouts ADD CONSTRAINT cosmetic_loadouts_slot_check CHECK(slot IN ('avatar','outfit','weapon','shoes','backpack','face','beard','head','eyes','brows','nose','mouth','hair','marks','pet','frame','pose','effect','army','commander','building','battlefx','jewelry','snowboard','snowjacket','snowtrail'));
INSERT INTO public.cosmetic_items(id,name,slot,coin_price,rarity,asset_path,is_starter,collection) VALUES
 ('no-snowboard','Classic Purple','snowboard',0,'common','cosmetic-no-snowboard.svg',true,'essentials'),
 ('ember-snowboard','Ember Board','snowboard',150,'rare','cosmetic-ember-snowboard.svg',false,'slopes'),
 ('aurora-snowboard','Aurora Board','snowboard',300,'rare','cosmetic-aurora-snowboard.svg',false,'slopes'),
 ('golden-snowboard','Golden Spud Board','snowboard',600,'legendary','cosmetic-golden-snowboard.svg',false,'slopes'),
 ('no-snowjacket','Bare Spud','snowjacket',0,'common','cosmetic-no-snowjacket.svg',true,'essentials'),
 ('frost-snowjacket','Frost Parka','snowjacket',150,'rare','cosmetic-frost-snowjacket.svg',false,'slopes'),
 ('neon-snowjacket','Neon Night Jacket','snowjacket',300,'rare','cosmetic-neon-snowjacket.svg',false,'slopes'),
 ('royal-snowjacket','Mountain King Coat','snowjacket',600,'legendary','cosmetic-royal-snowjacket.svg',false,'slopes'),
 ('no-snowtrail','Fresh Powder','snowtrail',0,'common','cosmetic-no-snowtrail.svg',true,'essentials'),
 ('ember-snowtrail','Ember Trail','snowtrail',120,'rare','cosmetic-ember-snowtrail.svg',false,'slopes'),
 ('neon-snowtrail','Neon Trail','snowtrail',250,'rare','cosmetic-neon-snowtrail.svg',false,'slopes'),
 ('rainbow-snowtrail','Rainbow Trail','snowtrail',500,'legendary','cosmetic-rainbow-snowtrail.svg',false,'slopes')
ON CONFLICT(id) DO NOTHING;
