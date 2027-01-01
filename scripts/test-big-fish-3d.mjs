// Big Fish Energy 3D: what the server pays, when, and who can ask for it.
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
assert.equal(await readFile('big-fish-energy-levels.js','utf8'),await readFile('supabase/functions/big-fish-energy/levels.js','utf8'),'the server plays by the same level rules');
const db=new PGlite();await db.exec(await readFile('tests/commerce-fixture.sql','utf8'));
await db.exec(`CREATE ROLE service_role BYPASSRLS; ALTER TABLE coin_wallets ALTER balance SET DEFAULT 0;
CREATE TABLE coin_ledger(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,user_id uuid,client_event_id text,source_type text,source_label text,game text,metric int,aux int,amount int,created_at timestamptz DEFAULT now(),UNIQUE(user_id,client_event_id));
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT null::uuid $$;
CREATE TABLE coin_play_receipts(user_id uuid, request_id uuid, game text, action text);
CREATE TABLE coin_play_credits(user_id uuid, game text, remaining int);
ALTER TABLE leaderboard_scores ADD verified boolean NOT NULL DEFAULT false, ADD updated_at timestamptz DEFAULT now(), ADD CONSTRAINT leaderboard_scores_game_check CHECK(game IN ('snake','boltBrawl'));`);
await db.exec(await readFile('tests/kart-reward-baseline.sql','utf8'));
const migration=await readFile('supabase/migrations/20270102000000_big_fish_3d_runs.sql','utf8');
await db.exec(migration);
const uid='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';
const one=async(sql,args)=>(await db.query(sql,args)).rows[0].r;
const start=(mode,level=0,who=uid)=>one('select big_fish_3d_start($1,$2,$3) r',[who,mode,level]);
const finish=(id,{score=0,stars=false,min=4,tier=0,final=true,who=uid}={})=>one('select big_fish_3d_finish($1,$2,$3,$4,$5,$6,$7) r',[who,id,score,stars,min,tier,final]);
const age=(id,by='10 minutes')=>db.query(`update big_fish_3d_runs set created_at=now()-interval '${by}' where id=$1`,[id]);
const play=async(mode,level,o)=>{const r=await start(mode,level);await age(r.id);return finish(r.id,o);};
const newDay=()=>db.query("update coin_ledger set created_at=created_at-interval '2 days'");

// A level cannot be finished faster than it can be played, or by somebody else.
let r=await start('story',1);
await assert.rejects(finish(r.id,{min:9}),/ROUND_TOO_FAST/);
await age(r.id);await assert.rejects(finish(r.id,{who:other}),/ROUND_NOT_FOUND|WALLET/);
let a=await finish(r.id);assert.equal(a.amount,4);assert.equal(a.wallet.balance,'1254');
// The same request again pays nothing, and neither does replaying the level.
assert.equal((await finish(r.id)).amount,0);assert.equal((await play('story',1)).amount,0);
// Coming back for three stars pays only the difference.
assert.equal((await play('story',1,{stars:true})).amount,2);assert.equal((await play('story',1,{stars:true})).amount,0);
assert.equal((await play('story',10,{stars:true})).amount,17);
for(const bad of [0,101])await assert.rejects(start('story',bad),/INVALID_RUN/);
await assert.rejects(start('cheat'),/INVALID_RUN/);
// A new run closes the old one.
const old=await start('story',2);await age(old.id);await start('story',3);
assert.equal((await db.query('select finished from big_fish_3d_runs where id=$1',[old.id])).rows[0].finished,true);

// Daily medals top up: bronze then gold is 30 in total, never 40.
assert.equal((await play('daily',0,{score:900})).amount,0);
a=await play('daily',0,{score:5000,tier:1});assert.equal(a.amount,10);assert.equal(a.rank,1);
assert.equal((await play('daily',0,{score:30000,tier:3})).amount,20);assert.equal((await play('daily',0,{score:31000,tier:3})).amount,0);
assert.equal((await play('daily',0,{score:200,tier:0})).rank,1,'a worse try keeps the best score');
assert.equal(Number((await db.query("select score from leaderboard_scores where user_id=$1 and game='bigFishDaily'",[uid])).rows[0].score),31000);
// Yesterday's score never blocks today's.
await db.query("update leaderboard_scores set achieved_at=now()-interval '30 hours' where game='bigFishDaily'");
await play('daily',0,{score:7000,tier:1});
assert.equal(Number((await db.query("select score from leaderboard_scores where user_id=$1 and game='bigFishDaily'",[uid])).rows[0].score),7000);

// Endless pays 2 a wave as it goes, up to 60 a run.
await newDay();r=await start('endless');await age(r.id);
assert.equal((await finish(r.id,{score:1,final:false})).amount,2);assert.equal((await finish(r.id,{score:2,final:false})).amount,2);
assert.equal((await finish(r.id,{score:2,final:false})).amount,0);
a=await finish(r.id,{score:50,final:false});assert.equal(a.amount,56);assert.equal(a.earned,60);
a=await finish(r.id,{score:50});assert.equal(a.duplicate,true);assert.equal(a.earned,60);assert.equal(a.rank,1);
// 100 a day at most, and the rest of a level's coins are still there tomorrow.
r=await start('endless');await age(r.id);a=await finish(r.id,{score:50});assert.equal(a.amount,40);assert.equal(a.capped,true);
a=await play('story',20);assert.equal(a.amount,0);assert.equal(a.capped,true);
await newDay();assert.equal((await play('story',20)).amount,15);
r=await start('story',4);await age(r.id,'25 hours');await assert.rejects(finish(r.id),/ROUND_EXPIRED/);

// Rankings need a username and skip banned players.
await db.query('delete from profiles where user_id=$1',[other]);
r=await start('endless',0,other);await age(r.id);a=await finish(r.id,{score:60,who:other});assert.equal(a.needsUsername,true);assert.equal(a.rank,null);
await db.query('insert into leaderboard_bans values($1)',[uid]);a=await play('endless',0,{score:70});assert.equal(a.rank,null);await db.query('delete from leaderboard_bans');
assert.equal((await db.query("select count(*)::int n from leaderboard_scores where game='snake'")).rows[0].n,2,'older boards are untouched');
await assert.rejects(db.query("insert into leaderboard_scores(user_id,game,score) values($1,'madeUp',1)",[uid]),/check/);

// Players can never call any of it directly.
for(const role of ['anon','authenticated']){await db.exec('SET ROLE '+role);
 await assert.rejects(start('story',5),/permission denied/);await assert.rejects(finish(r.id),/permission denied/);
 for(const t of ['runs','clears','days'])await assert.rejects(db.query('select * from big_fish_3d_'+t),/permission denied/);
 await db.exec('RESET ROLE');}
await db.close();console.log('PASS Big Fish 3D: one-time level pay, medal top-ups, Endless pay, daily cap, retries, timing, rankings, bans and denied direct calls');
