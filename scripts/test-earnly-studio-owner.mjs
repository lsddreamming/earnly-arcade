import {PGlite} from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import './test-earnly-studio-guest-link-edge.mjs';
const db=new PGlite();
await db.exec(await readFile('tests/commerce-fixture.sql','utf8'));
await db.exec('create role service_role bypassrls');
for(const path of ['supabase/migrations/20261127170000_earnly_studio.sql','supabase/migrations/20261128180000_earnly_studio_subsidy.sql','supabase/migrations/20261128200000_earnly_studio_owner_expenses.sql']){
  await db.exec(await readFile(path,'utf8'));
}
await db.exec("insert into studio_owner_expenses select 'past-'||d,'hosting',1000000,now()-interval '1 day'*d from generate_series(1,29) d; insert into studio_owner_expenses values('old','hosting',1000000,now()-interval '29 days 12 hours')");
const reserve="select studio_reserve_owner_expense('test','hosting',1000000)";
await assert.rejects(db.exec(reserve),/OWNER_BUDGET_LIMIT/);
await db.exec("update studio_owner_expenses set authorized_at=now()-interval '31 days' where receipt='old'; set role service_role");
assert.equal((await db.query(reserve)).rows[0].studio_reserve_owner_expense,true);
assert.equal((await db.query(reserve)).rows[0].studio_reserve_owner_expense,false);
await assert.rejects(db.exec("select studio_reserve_owner_expense('test','hosting',1)"),/RECEIPT_CONFLICT/);
await assert.rejects(db.exec("select studio_reserve_owner_expense('over','hosting',1)"),/OWNER_BUDGET_LIMIT/);
await db.exec('reset role; set role authenticated');
await assert.rejects(db.exec(reserve),/permission denied/);
await db.exec("reset role; update studio_control set enabled=true,quote_expires=now()+interval '1 hour'");
const uid = '00000000-0000-4000-8000-000000000001';
await db.query('insert into studio_accounts(user_id,pilot,credits) values($1,true,5)',[uid]);
await assert.rejects(db.query("select studio_reserve($1,gen_random_uuid(),'image','A dancing potato','1:1')",[uid]),/OWNER_BUDGET_LIMIT/);
assert.equal((await db.query('select credits from studio_accounts where user_id=$1',[uid])).rows[0].credits,5);
assert.equal((await db.query('select count(*) from studio_jobs')).rows[0].count,0);
console.log('PASS owner expense limits, receipt replay, conflict, rolling expiry and permissions');

const guest = randomUUID();
const account = randomUUID();
const other = randomUUID();
const guestSession = randomUUID();
const accountSession = randomUUID();
const otherSession = randomUUID();
const pilotSession = randomUUID();
await db.exec(`
  alter table auth.users
    add column is_anonymous boolean not null default false,
    add column email_confirmed_at timestamptz default now(),
    add column banned_until timestamptz,
    add column deleted_at timestamptz;
  create table auth.sessions (
    id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade,
    not_after timestamptz
  );
`);
await db.query('insert into auth.users(id, is_anonymous) values ($1, true), ($2, false), ($3, false)',[guest,account,other]);
await db.query('insert into auth.sessions(id,user_id) values ($1,$2), ($3,$4), ($5,$6), ($7,$8)',
  [guestSession,guest,accountSession,account,otherSession,other,pilotSession,uid]);
await db.query('insert into studio_accounts(user_id,credits) values ($1,2),($2,7)',[guest,account]);
await db.exec("update studio_owner_expenses set authorized_at = authorized_at - interval '40 days'");
await db.query(`insert into studio_jobs(user_id,request_id,kind,prompt,ratio,credits,reserved_usd_micro,state,private_path)
  values ($1,gen_random_uuid(),'image','Private guest fixture','1:1',1,4000,'ready','guest-fixture.jpg')`,[guest]);
await db.query(`insert into studio_jobs(
  user_id,request_id,kind,prompt,ratio,credits,reserved_usd_micro,state,private_path,hidden
) values
  ($1,gen_random_uuid(),'image','Under review','1:1',1,4000,'output_review','review.jpg',false),
  ($1,gen_random_uuid(),'image','Hidden fixture','1:1',1,4000,'ready','hidden.jpg',true),
  ($1,gen_random_uuid(),'image','Expired fixture','1:1',1,4000,'ready','expired.jpg',false),
  ($1,gen_random_uuid(),'image','Future fixture','1:1',1,4000,'ready','future.jpg',false),
  ($1,gen_random_uuid(),'image','File missing','1:1',1,4000,'ready',null,false),
  ($1,gen_random_uuid(),'video','Video fixture','1:1',1,4000,'ready','video.mp4',false),
  ($2,gen_random_uuid(),'image','Other account fixture','1:1',1,4000,'ready','other.jpg',false)`,
  [guest,other]);
await db.exec(`
  update studio_jobs set created_at=now()-interval '31 days' where private_path='expired.jpg';
  update studio_jobs set created_at=now()+interval '1 day' where private_path='future.jpg';
`);
await db.query("insert into studio_receipts(source,event_id,user_id,credits) values ('admob','fixture',$1,1)",[guest]);

const link = (session = guestSession, target = account, targetSession = accountSession) =>
  db.query('select studio_link_guest_account($1,$2,$3,$4) as linked',[guest,session,target,targetSession]);
const linkedImages = async (target = account, session = accountSession) =>
  (await db.query('select * from studio_linked_guest_images($1,$2)',[target,session])).rows;
const snapshot = async () => Promise.all([
  db.query('select * from studio_jobs order by id'),
  db.query('select * from studio_accounts order by user_id'),
  db.query('select * from studio_receipts order by source,event_id'),
  db.query('select * from studio_owner_expenses order by receipt')
].map(async result => (await result).rows));
const recordsBefore = await snapshot();
await db.exec(await readFile('supabase/migrations/20261201080539_studio_guest_account_link.sql','utf8'));

await db.exec('set role authenticated');
await assert.rejects(link(),/permission denied/);
await assert.rejects(linkedImages(),/permission denied/);
await assert.rejects(db.query('select * from studio_guest_account_links'),/permission denied/);
await db.exec('reset role; set role service_role');
assert.deepEqual(await linkedImages(),[]);
await assert.rejects(link(randomUUID()),/STUDIO_LINK_SESSION_REQUIRED/);
await assert.rejects(link(guestSession,account,otherSession),/STUDIO_LINK_SESSION_REQUIRED/);
await assert.rejects(link(guestSession,uid,pilotSession),/STUDIO_LINK_PILOT/);
await db.exec('reset role');
await db.query("update auth.sessions set not_after = now() - interval '1 second' where id=$1",[accountSession]);
await db.exec('set role service_role');
await assert.rejects(link(),/STUDIO_LINK_SESSION_REQUIRED/);
await db.exec('reset role');
await db.query('update auth.sessions set not_after = null where id=$1',[accountSession]);
await db.exec('set role service_role');
assert.equal((await link()).rows[0].linked,true);
assert.equal((await link()).rows[0].linked,false);
const images = await linkedImages();
assert.deepEqual(images.map(row => row.private_path),['guest-fixture.jpg']);
assert.equal(Date.parse(images[0].expires_at) - Date.parse(images[0].created_at),30*24*60*60*1000);
assert.deepEqual(await linkedImages(account,otherSession),[]);
assert.deepEqual(await linkedImages(other,otherSession),[]);
assert.deepEqual(await linkedImages(guest,guestSession),[]);
await assert.rejects(link(guestSession,other,otherSession),/STUDIO_LINK_ALREADY_USED/);
await assert.rejects(db.query('select * from studio_guest_account_links'),/permission denied/);
await db.exec('reset role');
assert.deepEqual(await snapshot(),recordsBefore);

await db.query('update studio_accounts set pilot=true where user_id=$1',[guest]);
await db.exec('set role service_role');
assert.deepEqual(await linkedImages(),[]);
await db.exec('reset role');
await db.query('update studio_accounts set pilot=false where user_id=$1',[guest]);
await db.query("update auth.sessions set not_after=now()-interval '1 second' where id=$1",[accountSession]);
await db.exec('set role service_role');
assert.deepEqual(await linkedImages(),[]);
await db.exec('reset role');

await db.query('delete from auth.users where id=$1',[account]);
await db.exec('set role service_role');
await assert.rejects(link(guestSession,other,otherSession),/STUDIO_LINK_ALREADY_USED/);
await db.exec('reset role');
assert.deepEqual((await db.query('select guest_user_id,account_user_id from studio_guest_account_links')).rows,
  [{guest_user_id:guest,account_user_id:null}]);
await db.close();
console.log('PASS guest link preserves ownership and accounting. Only the verified destination can read covered ready images.');
