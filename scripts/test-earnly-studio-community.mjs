import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const db=new PGlite();
await db.exec(await readFile('tests/commerce-fixture.sql','utf8'));
await db.exec('create role service_role');
for(const file of (await readdir('supabase/migrations')).filter(f=>f.includes('earnly_studio')&&!f.includes('storage')).sort())
 await db.exec(await readFile('supabase/migrations/'+file,'utf8'));
const [owner,viewer]=(await db.query('select id from auth.users order by id')).rows.map(row=>row.id);
const scalar=async(q,args)=>Object.values((await db.query(q,args)).rows[0])[0];
await db.exec("insert into studio_accounts(user_id,credits,pilot) select id,100,true from auth.users; update studio_control set enabled=true,quote_expires=now()+interval '1 day'");
const id=await scalar("select studio_reserve($1,$2,'animation','A potato superhero','9:16',$3)",[owner,randomUUID(),'a'.repeat(64)]);
assert.equal(await scalar('select reserved_usd_micro from studio_jobs where id=$1',[id]),160000);
await db.query("update studio_jobs set state='ready',private_path=$2,reference_path=$3 where id=$1",[id,id+'.mp4',id+'-reference.jpg']);
const act=(uid,op,object=null,text='')=>scalar('select studio_community($1,$2,$3,$4)',[uid,op,object,text]);
await assert.rejects(act(viewer,'feed'),/CLOSED/);
await db.exec('update studio_control set community_enabled=true');
await assert.rejects(act(viewer,'feed'),/CLOSED/);
await db.exec('update studio_accounts set community_eligible=true');
await assert.rejects(act(viewer,'submit',id),/UNAVAILABLE/);
await act(owner,'submit',id);
assert.deepEqual(await act(viewer,'feed'),[]);
await db.query("update studio_posts set state='published' where job_id=$1",[id]);
assert.equal((await act(viewer,'feed',null,'potato')).length,1);
await act(viewer,'like',id);await act(viewer,'like',id);await act(viewer,'follow',id);
assert.equal((await act(viewer,'following'))[0].likes,1);
await act(viewer,'comment',id,'Great costume');
assert.deepEqual((await act(owner,'feed'))[0].comments,[]);
await db.exec('update studio_comments set approved=true');
assert.equal((await act(owner,'feed'))[0].comments[0].body,'Great costume');
await act(viewer,'report',id,'Review this scene');
assert.deepEqual(await act(viewer,'feed'),[]);
await act(owner,'block',viewer);
await assert.rejects(act(viewer,'like',id),/UNAVAILABLE/);
assert.deepEqual((await act(owner,'feed'))[0].comments,[]);
await act(owner,'withdraw',id);assert.deepEqual(await act(owner,'feed'),[]);
for(const table of ['coin_wallets','profiles','leaderboard_scores'])await db.query('delete from '+table+' where user_id=$1',[owner]);
await db.query('delete from auth.users where id=$1',[owner]);
const deleted=(await db.query('select * from studio_jobs where id=$1',[id])).rows[0];
assert.equal(deleted.hidden,true);assert.equal(deleted.prompt,'[deleted]');assert.equal(deleted.reserved_usd_micro,160000);
assert.equal((await db.query('select path from studio_purge_queue')).rows.length,2);

// Expiry removes terminal creations from the private library without freeing exposure.
const retentionCases = [
  {state:'ready', ageDays:31, hasMedia:true, expires:true},
  {state:'output_review', ageDays:31, hasMedia:true, expires:true},
  {state:'failed', ageDays:31, hasMedia:false, expires:true},
  {state:'ready', ageDays:29, hasMedia:true, expires:false},
  {state:'uncertain', ageDays:31, hasMedia:false, expires:false},
];
for (const fixture of retentionCases) {
  fixture.id = randomUUID();
  await db.query(`
    insert into studio_jobs (
      id,user_id,request_id,kind,prompt,ratio,credits,reserved_usd_micro,
      billed_usd_micro,state,private_path,title
    ) values ($1,$2,$3,'image','A fixture scene','9:16',1,4000,$4,$5,$6,'Fixture title')
  `, [fixture.id, viewer, randomUUID(), fixture.hasMedia ? 4000 : null,
    fixture.state, fixture.hasMedia ? fixture.id+'.jpg' : null]);
  // Admission assigns the booking timestamp. Age only the fixture after admission.
  await db.query("update studio_jobs set created_at=now()-$2::integer*interval '1 day' where id=$1",
    [fixture.id, fixture.ageDays]);
}
const getRetentionLedger = async () => (await db.query(`
  select id,user_id,request_id,state,reserved_usd_micro,billed_usd_micro
  from studio_jobs where user_id=$1 order by id
`, [viewer])).rows;
const retentionLedger = await getRetentionLedger();
const creditsBeforeExpiry = await scalar('select credits from studio_accounts where user_id=$1',[viewer]);
await db.exec('select studio_expire(); select studio_expire()');
assert.deepEqual(await getRetentionLedger(), retentionLedger);
assert.equal(await scalar('select credits from studio_accounts where user_id=$1',[viewer]),creditsBeforeExpiry);
for (const {id,state,expires,hasMedia} of retentionCases) {
  const {rows:[job]} = await db.query('select hidden,prompt,title,private_path from studio_jobs where id=$1',[id]);
  assert.deepEqual(job, {
    hidden:expires,
    prompt:expires ? '[deleted]' : 'A fixture scene',
    title:expires ? null : 'Fixture title',
    private_path:expires || !hasMedia ? null : id+'.jpg',
  }, state);
  assert.equal(await scalar('select count(*)::int from studio_purge_queue where path=$1',[id+'.jpg']),
    expires ? 1 : 0, state);
}
await db.close();
console.log('PASS: animation exposure, closed-by-default community, eligibility, opt-in, human review, search, following, duplicate likes, premoderated comments, reporting, two-way blocks, withdrawal, account deletion, private retention, media purge and durable financial exposure.');
