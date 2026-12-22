import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {studioAdEvidenceQuery} from '../studio/ad-evidence.mjs';

const unit = 'ca-app-pub-8864401806510610/6810318794';
const otherUnit = 'ca-app-pub-8864401806510610/0000000002';
const owner = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';
const start = '2026-12-01T00:00:00.000Z';
const end = '2027-01-01T00:00:00.000Z';
const query = studioAdEvidenceQuery({unit,start,end});
const result = (definite, boundary, unresolved, unambiguous) => ({
  definite_completion_candidates:String(definite),
  boundary_completion_candidates:String(boundary),
  all_time_unresolved_evidence:String(unresolved),
  cohort_unambiguous:unambiguous
});
for (const bad of [
  {unit:'ca-app-pub-8864401806510610/8249888009'},
  {unit:'ca-app-pub-3940256099942544/1712485313'},
  {unit:unit+"'; select 1"},
  {start:'2026-12-01'},
  {start:'2026-12-01T00:00:00-06:00'},
  {start:'2026-02-30T00:00:00.000Z'},
  {start:end},
  {end:'2027-02-01T00:00:00.000Z'}
]) assert.throws(()=>studioAdEvidenceQuery({unit,start,end,...bad}));

const db = new PGlite();
try {
  await db.exec(await readFile('tests/commerce-fixture.sql','utf8'));
  await db.exec('create role service_role bypassrls');
  for (const file of ['20261127170000_earnly_studio','20261127170200_earnly_studio_rewards',
    '20261128190000_earnly_studio_finance','20261215150000_earnly_studio_public_gate'])
    await db.exec(await readFile('supabase/migrations/'+file+'.sql','utf8'));
  await db.exec('set role service_role');
  const aggregate=async()=> (await db.query(query.sql,query.params)).rows[0];
  const issued=async (adUnit,issuedAt,user=owner)=>
    (await db.query('insert into studio_ad_tickets(user_id, credits, unit, created_at) values($1,1,$2,$3) returning id',
      [user,adUnit,issuedAt])).rows[0].id;
  const complete=async (ticket,adUnit,event,at)=>
    (await db.query('select studio_ad_complete($1,$2,$3,$4) as credited',[ticket,adUnit,event,at])).rows[0].credited;
  const add=async (event,adUnit,at,user=owner)=>{
    const ticket=await issued(adUnit,at,user);
    assert.equal(await complete(ticket,adUnit,event,at),true);
    return ticket;
  };

  assert.deepEqual(await aggregate(),result(0,0,0,true));
  const ticket=await add('inside',unit,'2026-12-02T12:00:00.000Z');
  assert.equal(await complete(ticket,unit,'inside','2026-12-02T12:00:00.000Z'),false);
  await add('other-unit',otherUnit,'2026-12-02T12:00:00.000Z',other);
  await add('outside',unit,'2026-11-29T00:00:00.000Z');
  await issued(unit,'2026-12-02T12:00:00.000Z');
  // The receipt's insertion time is not a valid event-time substitute; the
  // query must use the full admissible timestamp interval around issuance.
  await add('lower-inclusive',unit,'2026-12-01T00:01:00.000Z');
  assert.deepEqual(await aggregate(),result(2,0,0,true));
  await add('boundary-start',unit,'2026-12-01T00:00:00.000Z');
  await add('boundary-end',unit,'2026-12-31T23:30:00.000Z');
  assert.deepEqual(await aggregate(),result(2,2,0,false));
  // A historic unlinked receipt (e.g. its ticket was deleted with an account)
  // cannot be dated or assigned to a unit by this schema. Uncertainty must
  // remain visible, including an inconsistent ticket without its receipt.
  await db.query("select studio_grant($1,'admob','unknown-unit',1)",[other]);
  await db.query("insert into studio_ad_tickets(user_id,credits,unit,transaction_id) values($1,1,$2,'orphan-ticket')",[owner,unit]);
  await db.query("select studio_grant($1,'admob','inconsistent',2)",[other]);
  await db.query("insert into studio_ad_tickets(user_id,credits,unit,transaction_id,created_at) values($1,1,$2,'inconsistent',$3)",[other,unit,'2026-12-02T00:00:00.000Z']);
  await db.query("select studio_grant($1,'pilot','not-an-ad',1)",[other]);
  const snapshot=async()=> (await db.query(`select
    (select count(*) from studio_receipts)::text as receipts,
    (select count(*) from studio_ad_tickets)::text as tickets,
    (select coalesce(sum(credits),0) from studio_accounts)::text as credits,
    (select remaining from studio_ad_pool) as pool,
    (select settled_micro from studio_finance_summary) as settled`)).rows[0];
  const before=await snapshot();
  assert.deepEqual(await aggregate(),result(2,2,3,false));
  assert.deepEqual(await aggregate(),result(2,2,3,false));
  assert.deepEqual(await snapshot(),before);
  assert.equal(before.settled,'0');

  // No new RPC, table grant or bypass: the existing private-table access
  // rules must still prevent both untrusted client roles from running it.
  for(const role of ['anon','authenticated']){
    await db.exec('reset role; set role '+role);
    await assert.rejects(aggregate(),/permission denied/);
  }
} finally {
  await db.close();
}
console.log('PASS: Studio ad evidence cohort bounds, ambiguous/unlinked evidence, no writes or client access; fixture only.');
