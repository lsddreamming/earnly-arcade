import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {worldFixture} from './world-test-fixture.mjs';
const f=await worldFixture();
try{
 await f.db.exec(await readFile(new URL('../supabase/migrations/20261230210000_buddy_ai_budget.sql',import.meta.url),'utf8'));
 const me='00000000-0000-4000-8000-000000000001',ask=async(a=null,d=1,m=30)=>(await f.db.query('select public.buddy_reserve($1,$2,$3) r',[a,d,m])).rows[0].r;
 for(const [d,m] of [[0,30],[2,30],[1,31],[null,30]])assert.equal(await ask(null,d,m),'off');
 assert.equal(await ask(null,.0026),'ok');assert.equal(await ask(null,.0026),'ok');assert.equal(await ask(null,.0026),'resting');
 assert.equal(await ask(null,1,.0026),'resting','monthly cap is separate');
 const day=new Date().toISOString().slice(0,10),spent=async()=>Number((await f.db.query('select spent_usd s from earnly_world.buddy_budget where bucket=$1',['day:'+day])).rows[0].s);
 await f.db.query('select public.buddy_settle($1,$2)',[day,.0002]);assert.equal(await spent(),.0015);
 await f.db.query('select public.buddy_settle($1,$2)',[day,99]);assert.equal(await spent(),.0015,'a bad report can never lower or raise the total');
 await f.db.exec("delete from earnly_world.buddy_budget where bucket like 'minute:%'");
 for(let i=0;i<60;i++)assert.equal(await ask(me),'ok');assert.equal(await ask(me),'busy','60 a minute for everyone together');
 for(let i=0;i<60;i++){await f.db.exec("delete from earnly_world.buddy_budget where bucket like 'minute:%'");assert.equal(await ask(me),'ok');}
 await f.db.exec("delete from earnly_world.buddy_budget where bucket like 'minute:%'");assert.equal(await ask(me),'player_limit');assert.equal(await ask(null),'ok');
 await f.db.exec("update earnly_world.buddy_budget set bucket='player:2000-01-01:x' where bucket like 'player:%'");await ask(null);
 assert.equal((await f.db.query("select count(*)::int n from earnly_world.buddy_budget where bucket like 'player:2000%'")).rows[0].n,0,'yesterday is forgotten');
 for(const role of ['anon','authenticated']){await f.db.exec('set role '+role);await assert.rejects(ask(),/permission denied/);await assert.rejects(f.db.query('select * from earnly_world.buddy_budget'),/permission denied/);await f.db.exec('reset role');}
 await f.db.exec('set role service_role');assert.equal(await ask(),'ok');await f.db.exec('reset role');
 console.log('Buddy budget: daily, monthly, per-minute and per-player caps passed');
}finally{await f.close();}
