import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

const db = new PGlite();
await db.exec('create role anon; create role authenticated; create role service_role;');
await db.exec(await readFile('supabase/migrations/20261128190000_earnly_studio_finance.sql','utf8'));
const record = async (item,rev,category,stage,amount) =>
  (await db.query("select studio_record_finance('fixture',$1,$2,$3,$4,$5) as added",
    [item,rev,category,stage,amount])).rows[0].added;
const summary = async () => (await db.query('select * from studio_finance_summary')).rows[0];
await db.exec('set role service_role');
await record('payout',1,'ads','estimated',100);
await record('payout',2,'ads','confirmed',99);
await record('liability',1,'credit_obligation','confirmed',10);
assert.equal((await summary()).net_micro,'-10');
await record('payout',4,'ads','settled',93);
await record('payout',3,'ads','confirmed',95);
assert.equal(await record('payout',4,'ads','settled',93),false);
await assert.rejects(record('payout',4,'ads','settled',94),/REVISION_CONFLICT/);
await assert.rejects(record('payout',5,'fees','settled',1),/CATEGORY_CONFLICT/);
assert.deepEqual(await summary(),{estimated_micro:'0',confirmed_micro:'0',settled_micro:'93',
  deductions_micro:'10',net_micro:'83',reinvestment_micro:'58',retained_micro:'25'});
await record('refund',1,'refunds','confirmed',93);
assert.equal((await summary()).reinvestment_micro,'0');
await assert.rejects(db.exec('delete from studio_finance_entries'),/permission denied/);
for (const role of ['authenticated','anon']) {
  await db.exec('reset role; set role '+role);
  await assert.rejects(record('fake',1,'ads','settled',900),/permission denied/);
  await assert.rejects(summary(),/permission denied/);
}
await db.exec('reset role');
await db.exec(await readFile('supabase/migrations/20261128210000_earnly_studio_reinvestment.sql','utf8'));
const request = 'ecad625f-d3ac-4281-bcbb-3cee39cc92f1';
const reserve = (id,maximum) => db.query('select studio_reserve_reinvestment($1,$2) as added',[id,maximum]);
const finalize = actual => db.query('select studio_finalize_reinvestment($1,$2) as changed',[request,actual]);
await assert.rejects(reserve(request,1),/PAUSED/);
await db.exec('update studio_reinvestment_control set enabled=true; set role service_role');
await assert.rejects(reserve(request,1),/LIMIT/);
await record('refund',2,'refunds','settled',0);
await assert.rejects(reserve(request,59),/LIMIT/);
assert.equal((await reserve(request,58)).rows[0].added,true);
assert.equal((await reserve(request,58)).rows[0].added,false);
await assert.rejects(finalize(59),/RECONCILE_AMOUNT/);
assert.equal((await finalize(48)).rows[0].changed,true);
assert.equal((await finalize(48)).rows[0].changed,false);
await assert.rejects(finalize(0),/CONFLICT/);
const next = 'ecad625f-d3ac-4281-bcbb-3cee39cc92f2';
await assert.rejects(reserve(next,11),/LIMIT/);
await reserve(next,10);
await record('refund',3,'refunds','settled',93);
await assert.rejects(reserve('ecad625f-d3ac-4281-bcbb-3cee39cc92f3',1),/LIMIT/);
await db.exec('reset role; set role authenticated');
await assert.rejects(reserve(next,1),/permission denied/);
await db.exec('reset role');
await db.exec(await readFile('supabase/migrations/20261201191700_earnly_studio_ad_funding.sql','utf8'));
const adRequest = 'ecad625f-d3ac-4281-bcbb-3cee39cc92f4';
const videoRequest = 'ecad625f-d3ac-4281-bcbb-3cee39cc92f5';
const reserveAd = async (id,kind,amount) =>
  (await db.query('select studio_reserve_ad_funding($1,$2,$3) as added',[id,kind,amount])).rows[0].added;
const recordAd = async (revision,stage,amount) =>
  db.query("select studio_record_finance('admob-studio','payout',$1,'ads',$2,$3)",[revision,stage,amount]);
await db.exec('update studio_reinvestment_control set enabled=false; set role service_role');
await assert.rejects(reserveAd(adRequest,'image',40),/PAUSED/);
await db.exec('reset role; update studio_reinvestment_control set enabled=true; set role service_role');
await record('refund',4,'refunds','settled',0);
await record('membership',1,'subscriptions','settled',10000);
await recordAd(1,'estimated',1000);
await assert.rejects(reserveAd(adRequest,'image',40),/AD_FUNDING_LIMIT/);
await recordAd(2,'confirmed',1000);
await assert.rejects(reserveAd(adRequest,'image',40),/AD_FUNDING_LIMIT/);
await recordAd(3,'settled',200);
await assert.rejects(reserveAd(request,'image',58),/AD_FUNDING_CONFLICT/);
await assert.rejects(reserveAd(adRequest,'animation',40),/AD_FUNDING_INVALID/);
await assert.rejects(reserveAd(adRequest,'image',0),/AD_FUNDING_INVALID/);
assert.equal(await reserveAd(adRequest,'image',40),true);
assert.equal(await reserveAd(adRequest,'image',40),false);
await assert.rejects(reserve(adRequest,40),/STUDIO_REINVESTMENT_CONFLICT/);
assert.equal((await reserve(request,58)).rows[0].added,false);
await assert.rejects(reserveAd(adRequest,'video',40),/AD_FUNDING_CONFLICT/);
await assert.rejects(reserveAd(videoRequest,'video',36),/AD_FUNDING_LIMIT/);
assert.equal(await reserveAd(videoRequest,'video',35),true);
await recordAd(4,'settled',100);
await assert.rejects(reserveAd('ecad625f-d3ac-4281-bcbb-3cee39cc92f6','image',1),/AD_FUNDING_LIMIT/);
await db.query('select studio_finalize_reinvestment($1,0)',[videoRequest]);
await assert.rejects(reserveAd(videoRequest,'video',35),/AD_FUNDING_CONFLICT/);
for (const role of ['authenticated','anon']) {
  await db.exec('reset role; set role '+role);
  await assert.rejects(reserveAd(adRequest,'image',40),/permission denied/);
}
await db.close();
console.log('PASS: settlement revisions, obligations, allocation, refunds, replay and access controls');
