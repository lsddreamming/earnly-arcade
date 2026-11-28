import {PGlite} from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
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
await db.close();
console.log('PASS owner expense limits, receipt replay, conflict, rolling expiry and permissions');
