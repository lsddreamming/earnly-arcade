import {PGlite} from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {falProvider,specification} from '../studio/fal.mjs';
import {canFundPilotJob,preflight,preflightFailureReason,runRetention} from '../studio/worker.mjs';
import './test-earnly-studio-reward-callback.mjs';
import './test-earnly-studio-ad-evidence.mjs';
import './test-earnly-studio-control.mjs';
import './test-earnly-studio-ad-admin-exclusion.mjs';
import './test-native-studio-preview.mjs';
assert.equal(canFundPilotJob(100_000_000, 3_000), true);
assert.equal(canFundPilotJob(75_003_000, 3_000), true);
assert.equal(canFundPilotJob(75_002_999, 3_000), false);
assert.equal(canFundPilotJob(75_000_000, 3_000), false);
assert.equal(canFundPilotJob(NaN, 3_000), false);
assert.equal(canFundPilotJob(100_000_000, 0), false);
{
  const updates=[];
  const unresolved=[];
  const db={from:table=>table==='studio_jobs'?{select:column=>{assert.equal(column,'created_at');return {
      eq:()=>({eq:()=>({is:()=>({limit:async()=>({data:unresolved})})})})
    };}}:({select:()=>({eq:()=>({single:async()=>({data:{enabled:false,community_enabled:false,public_enabled:false}})})}),
    update:values=>({eq:()=>({eq:async()=>{updates.push(values); return {data:null};}})})})};
  const checkedKinds=[];
  const provider={balance:async()=>100_000_000,verifyPrice:async job=>{
    assert.equal(job.ratio,'9:16'); checkedKinds.push(job.kind);
  }};
  await preflight(db,provider);
  assert.deepEqual(checkedKinds,['image','video']);
  assert.equal(updates.length,1);
  assert.deepEqual(Object.keys(updates[0]).sort(),['balance_checked_at','balance_micro']);
  await assert.rejects(preflight(db,{...provider,balance:async()=>{throw Error('Provider HTTP 403');}}),/^Error: Balance: Provider HTTP 403$/);
  await assert.rejects(preflight(db,{...provider,verifyPrice:async job=>{
    if(job.kind==='video')throw Error('sensitive provider body fixture');
  }}),/^Error: Video price: Unexpected error$/);
  assert.equal(updates.length,1);
  assert.equal(preflightFailureReason(Error('sensitive body fixture')),'Unexpected error');
  unresolved.push({created_at:'2026-12-16T14:36:00Z'});
  let audited=0;
  await preflight(db,{...provider,auditVideoWindow:async date=>{
    assert.equal(date,unresolved[0].created_at);audited++;return {billingEvents:0,requests:0};
  }});
  assert.equal(audited,1);
  unresolved.push({created_at:'2026-12-16T14:36:00Z'});
  await assert.rejects(preflight(db,provider),/^Error: Video receipt audit: Multiple unresolved video submissions$/);
}
{
  let calls=0;
  const provider=falProvider(' \u200Bfixture-key\n',async(url,options)=>{
    calls++;
    assert.equal(options.headers.Authorization,'Key fixture-key');
    return Response.json({credits:{currency:'USD',current_balance:100}});
  });
  assert.equal(await provider.balance(),100_000_000);
  assert.equal(calls,1);
  assert.throws(()=>falProvider('\u200B\n'),/Provider key format requires review/);
}
{
  const checked=[];
  const endpoint=specification({kind:'video',ratio:'9:16'}).endpoint;
  const date=new Date(Date.now()-3600000).toISOString();
  const provider=falProvider('generation-fixture',async(url,options)=>{
    const u=new URL(url);
    const billing=u.pathname==='/v1/account/billing'||u.pathname==='/v1/models/billing-events';
    assert.equal(options.headers.Authorization,'Key '+(billing?'billing-fixture':'generation-fixture'));
    assert.equal(options.method??'GET','GET');
    checked.push(u.pathname);
    if(u.pathname==='/v1/account/billing')return Response.json({credits:{currency:'USD',current_balance:100}});
    if(u.pathname==='/v1/models/pricing')return Response.json({prices:[{endpoint_id:endpoint,currency:'USD',unit:'second',unit_price:0.005}]});
    assert.equal(u.searchParams.get('endpoint_id'),endpoint);
    assert.ok(Date.parse(u.searchParams.get('start'))<Date.parse(date));
    assert.equal(u.searchParams.has('expand'),false);
    assert.equal(u.searchParams.has('status'),false);
    if(billing)return Response.json({billing_events:[],has_more:false,next_cursor:null});
    return Response.json({items:[],has_more:false,next_cursor:null});
  },' \u200Bbilling-fixture\n');
  assert.equal(await provider.balance(),100_000_000);
  await provider.verifyPrice({kind:'video',ratio:'9:16'});
  assert.deepEqual(await provider.auditVideoWindow(date),{billingEvents:0,requests:0});
  assert.deepEqual(checked,['/v1/account/billing','/v1/models/pricing','/v1/models/billing-events','/v1/models/requests/by-endpoint']);
  const incomplete=falProvider('generation-fixture',async()=>Response.json({billing_events:[],has_more:true,next_cursor:'more'}),'billing-fixture');
  await assert.rejects(incomplete.auditVideoWindow(date),/Incomplete billing report/);
  const incompleteHistory=falProvider('generation-fixture',async url=>Response.json(url.includes('billing-events')?
    {billing_events:[],has_more:false,next_cursor:null}:{items:[],has_more:true,next_cursor:'more'}),'billing-fixture');
  await assert.rejects(incompleteHistory.auditVideoWindow(date),/Incomplete request history/);
  const nonempty=falProvider('generation-fixture',async url=>Response.json(url.includes('billing-events')?
    {billing_events:[{endpoint_id:endpoint,cost_total:0.025}],has_more:false,next_cursor:null}:
    {items:[{endpoint_id:endpoint}],has_more:false,next_cursor:null}),'billing-fixture');
  assert.deepEqual(await nonempty.auditVideoWindow(date),{billingEvents:1,requests:1});
  const missing=falProvider('generation-fixture',async()=>{throw Error('must not call transport');},'');
  await assert.rejects(missing.balance(),/Billing key format requires review/);
}

{
  const operations = [];
  const paths = ['expired-fixture.jpg'];
  let storageOffline = true;
  const retentionDb = {
    async rpc(action) {
      assert.equal(action,'studio_expire');
      operations.push('expire');
      return {data:null,error:null};
    },
    from(table) {
      assert.equal(table,'studio_purge_queue');
      return {
        select(column) {
          assert.equal(column,'path');
          return this;
        },
        order(column) {
          assert.equal(column,'created_at');
          return this;
        },
        async limit(size) {
          assert.equal(size,40);
          operations.push('read queue');
          return {data:paths.map(path=>({path})),error:null};
        },
        delete() { return this; },
        async in(column,removed) {
          assert.equal(column,'path');
          assert.deepEqual(removed,paths);
          operations.push('acknowledge removal');
          return {data:null,error:null};
        }
      };
    },
    storage:{
      from(bucket) {
        assert.equal(bucket,'studio-private');
        return {async remove(batch) {
          assert.deepEqual(batch,paths);
          operations.push('remove private media');
          return {data:null,error:storageOffline ? {message:'Fixture storage offline'} : null};
        }};
      }
    }
  };
  await assert.rejects(runRetention(retentionDb),/Fixture storage offline/);
  assert.deepEqual(operations,['expire','read queue','remove private media']);
  operations.length = 0;
  storageOffline = false;
  await runRetention(retentionDb);
  assert.deepEqual(operations,['expire','read queue','remove private media','acknowledge removal']);
  console.log('PASS: retention-only work leaves failed storage removals queued for retry.');
}

const db=new PGlite();
await db.exec(await readFile('tests/commerce-fixture.sql','utf8'));
await db.exec('create role service_role bypassrls');
await db.exec(await readFile('supabase/migrations/20261127170000_earnly_studio.sql','utf8'));
// Simulate an existing pilot configured above the newly authorized ceiling.
await db.exec('update studio_control set enabled=true, daily_limit=2000000');
await db.exec(await readFile('supabase/migrations/20261128180000_earnly_studio_subsidy.sql','utf8'));
assert.deepEqual((await db.query('select enabled,daily_limit from studio_control')).rows,
  [{enabled:false,daily_limit:1000000}]);
await assert.rejects(db.exec('update studio_control set daily_limit=1000001'), /studio_owner_daily_subsidy_ceiling/);
await db.exec('update studio_control set daily_limit=500000');
const uid='00000000-0000-4000-8000-000000000001';
const val=async(sql,args=[])=>Object.values((await db.query(sql,args)).rows[0])[0];
const reserve=(key=randomUUID(),kind='video',prompt='A dancing potato')=>val('select studio_reserve($1,$2,$3,$4,$5)',[uid,key,kind,prompt,'9:16']);
const grant=credits=>val("select studio_grant($1,'pilot','invitation',$2)",[uid,credits]);
assert.equal(await grant(80),true);assert.equal(await grant(80),false);await assert.rejects(grant(100),/RECEIPT_CONFLICT/);
await assert.rejects(reserve(),/PAUSED/);
await db.exec("update studio_control set enabled=true,quote_expires=now()+interval '1 day'");
await assert.rejects(reserve(),/PILOT/);
await db.exec("update studio_accounts set pilot=true");
const key=randomUUID();
const [id,duplicate]=await Promise.all([reserve(key),reserve(key)]);
assert.equal(id,duplicate);assert.equal(await val('select credits from studio_accounts'),70);
await assert.rejects(reserve(key,'image'),/CONFLICT/);
assert.equal(await val('select count(*) from studio_claim()'),0);
await db.exec("update studio_jobs set state='queued'");
assert.equal(await val('select id from studio_claim()'),id);
assert.equal(await val('select count(*) from studio_claim()'),0);
assert.equal(await val('select studio_fail($1)',[id]),true);
assert.equal(await val('select studio_fail($1)',[id]),false);
assert.equal(await val('select reserved_usd_micro from studio_jobs'),30000);
for(const setting of ['daily_limit','monthly_limit','fal_limit','daily_jobs','user_jobs','concurrent_jobs']){
 const old=await val('select '+setting+' from studio_control');
 await db.exec('update studio_control set '+setting+'=0');await assert.rejects(reserve(),/LIMIT/);
 await db.exec('update studio_control set '+setting+'='+old);
}
await assert.rejects(val("select studio_reserve($1,$2,'video','A fox','1:1',null,1)",[uid,randomUUID()]),/QUOTE_CHANGED/);
await db.exec("update studio_models set enabled=false where kind='video'");
await assert.rejects(reserve(),/MODEL_PAUSED/);
await db.exec("update studio_models set enabled=true where kind='video'");
const reviewed=await reserve();await val('select studio_reject($1)',[reviewed]);
assert.equal(await val('select reserved_usd_micro from studio_jobs where id=$1',[reviewed]),0);
await db.exec("update studio_jobs set reserved_usd_micro=24999999 where state='failed' and reserved_usd_micro>0;update studio_control set fal_limit=25000000");
await assert.rejects(reserve(),/LIMIT/);
for(const role of ['anon','authenticated']){
 await db.exec('set role '+role);await assert.rejects(reserve(),/permission denied/);
 await assert.rejects(grant(80),/permission denied/);await assert.rejects(db.exec('select * from studio_jobs'),/permission denied/);await db.exec('reset role');
}
assert.equal(await val('select balance from coin_wallets where user_id=$1',[uid]),1250);
for(const ratio of ['9:16','1:1','16:9']){
 const {width,height}=specification({kind:'image',ratio,prompt:'hello'}).input.image_size;
 assert.ok(width*height<=1000000);
}
const job={kind:'video',ratio:'9:16',prompt:'A dancing potato'};
const spec=specification(job);
assert.equal(spec.endpoint,'fal-ai/longcat-video/distilled/text-to-video/480p');
assert.equal(spec.input.num_frames,78);
assert.equal(spec.input.fps,15);
assert.equal(spec.input.enable_safety_checker,true);
assert.equal(spec.input.enable_prompt_expansion,false);
assert.equal(spec.input.video_output_type,'X264 (.mp4)');
assert.equal(spec.input.sync_mode,false);
assert.equal(Math.round(Math.ceil(spec.input.num_frames/spec.input.fps)*spec.maximum*1e6),30000);
const verify=price=>falProvider('unit-test',async()=>Response.json({prices:[{endpoint_id:spec.endpoint,...price}]})).verifyPrice(job);
await verify({currency:'USD',unit:'second',unit_price:.005});
await verify({currency:'USD',unit:'seconds',unit_price:.005});
for(const price of [{currency:'USD',unit:'second',unit_price:.005001},{currency:'USD',unit:'video',unit_price:.005},{currency:'EUR',unit:'second',unit_price:.005}])await assert.rejects(verify(price),/Price/);
{
 const requests=[];
 const provider=falProvider('test',async(url,options)=>{
   requests.push({url,options});
   if(url.endsWith('/status'))return Response.json({status:'COMPLETED'});
   if(options.method==='POST')return Response.json({request_id:'longcat-fixture'});
   return Response.json({video:{url:'https://v3b.fal.media/files/demo.mp4'}});
 });
 const receipt=await provider.submit(job);
 assert.equal(requests[0].url,'https://queue.fal.run/'+spec.endpoint);
 assert.deepEqual(JSON.parse(requests[0].options.body),spec.input);
 assert.equal(requests[0].options.headers['X-Fal-No-Retry'],'1');
 assert.equal(await provider.result({...job,provider_request:receipt}),'https://v3b.fal.media/files/demo.mp4');
 assert.equal(requests[1].url,'https://queue.fal.run/fal-ai/longcat-video/requests/longcat-fixture/status');
}
const imageJob = { ...job, kind: 'image' };
const fluxPrice = { endpoint_id: 'fal-ai/flux/schnell', currency: 'USD', unit: 'megapixels', unit_price: 0.003 };
const checkFlux = (overrides = {}, request = imageJob) => falProvider('test', async () =>
  Response.json({ prices: [{ ...fluxPrice, ...overrides }] })).verifyPrice(request);
await checkFlux();
await checkFlux({ unit: 'megapixel' });
for (const invalid of [{ unit_price: 0.003001 }, { currency: 'EUR' }, { unit: 'second' },
  { unit_price: '0.003' }, { endpoint_id: 'another/model' }]) {
  await assert.rejects(checkFlux(invalid), /Price/);
}
await assert.rejects(checkFlux({ endpoint_id: spec.endpoint }, job), /Price/);
await db.exec(await readFile('supabase/migrations/20261127170200_earnly_studio_rewards.sql','utf8'));
await db.exec(await readFile('supabase/migrations/20261215150000_earnly_studio_public_gate.sql','utf8'));
const publicUser='00000000-0000-4000-8000-000000000002';
assert.equal(await val('select public_enabled from studio_control'),false);
assert.equal(await val('select studio_open_account($1)',[publicUser]),false);
await db.exec("update studio_jobs set reserved_usd_micro=0 where state='failed'; update studio_control set enabled=true,quote_expires=now()+interval '1 day',fal_limit=25000000");
assert.equal(await val('select studio_open_account($1)',[publicUser]),false);
await db.exec('update studio_control set public_enabled=true');
assert.equal(await val('select studio_open_account($1)',[publicUser]),true);
assert.equal(await val('select pilot from studio_accounts where user_id=$1',[publicUser]),false);
await db.query("select studio_grant($1,'pilot','public-fixture',1)",[publicUser]);
const publicJob=await val("select studio_reserve($1,$2,'image','A paper rocket','9:16',null,1)",[publicUser,randomUUID()]);
assert.ok(publicJob);
await db.query("update studio_jobs set state='queued' where id=$1",[publicJob]);
await db.exec('update studio_control set public_enabled=false');
assert.equal(await val('select count(*) from studio_claim()'),0);
await assert.rejects(val("select studio_reserve($1,$2,'image','Another rocket','9:16',null,1)",[publicUser,randomUUID()]),/PILOT_OR_CREDITS_REQUIRED/);
await db.exec('update studio_control set public_enabled=true');
assert.equal(await val('select id from studio_claim()'),publicJob);
await db.exec('update studio_control set public_enabled=false');
for(const role of ['anon','authenticated']){
 await db.exec('set role '+role);await assert.rejects(val('select studio_open_account($1)',[publicUser]),/permission denied/);await db.exec('reset role');
}
await db.close();
console.log('PASS: pilot access, atomic reservation and retry, independent limits, hard lifetime ceiling, dispatch once, review gates, refunds, receipt replay, database permissions, model pricing and Arcade Coin isolation.');
const settlement=new PGlite();
await settlement.exec(await readFile('tests/commerce-fixture.sql','utf8'));
await settlement.exec('create role service_role');
for(const file of ['20261127170000_earnly_studio','20261127170200_earnly_studio_rewards','20261127170300_earnly_studio_commerce','20261215150000_earnly_studio_public_gate'])
 await settlement.exec(await readFile('supabase/migrations/'+file+'.sql','utf8'));
await settlement.query('insert into studio_accounts(user_id,pilot) values($1,true)',[uid]);
const ad=()=>settlement.query("select studio_ad_ticket($1,'dedicated-unit') as ad",[uid]);
await assert.rejects(ad(),/ADS_PAUSED/);
await settlement.exec("update studio_control set enabled=true,quote_expires=now()+interval '1 day'");
await settlement.exec('update studio_ad_pool set enabled=true,remaining=3,reward=3');
const ticket=(await ad()).rows[0].ad.ticket;
assert.equal((await ad()).rows[0].ad.ticket,ticket);
const complete=(unit,event)=>settlement.query('select studio_ad_complete($1,$2,$3,now()) as complete',[ticket,unit,event]);
await assert.rejects(complete('wrong','event'),/INVALID_TICKET/);
assert.equal((await complete('dedicated-unit','event')).rows[0].complete,true);
assert.equal((await complete('dedicated-unit','event')).rows[0].complete,false);
await assert.rejects(complete('dedicated-unit','another'),/TICKET_USED/);
await assert.rejects(ad(),/ADS_PAUSED/);
await settlement.query("select studio_test_purchase('apple_sandbox','123',$1,'premium','2027-01-01',false,now())",[uid]);
await settlement.query("select studio_test_purchase('apple_sandbox','123',$1,'premium','2027-01-01',true,now())",[uid]);
await settlement.query("select studio_test_purchase('apple_sandbox','123',$1,'premium','2027-01-01',false,now())",[uid]);
assert.equal((await settlement.query('select revoked from studio_test_purchases')).rows[0].revoked,true);
assert.equal((await settlement.query('select credits from studio_accounts')).rows[0].credits,3);
const restored=async()=> (await settlement.query('select studio_test_allowances($1) as data',[uid])).rows[0].data;
assert.equal((await restored()).plan,'free');
await settlement.query("select studio_test_purchase('stripe_test','invoice',$1,'pro',now()+interval '1 day',false,now())",[uid]);
await settlement.query("select studio_test_purchase('stripe_test','pack',$1,'credits100',null,false,now())",[uid]);
assert.deepEqual(await restored(),{plan:'pro',videos:35,images:700,packCredits:100,sandbox:true});
assert.equal((await settlement.query('select credits from studio_accounts')).rows[0].credits,3);
await settlement.close();
console.log('PASS: ad pool exhaustion, offer reuse, unit binding, duplicate callback, sandbox purchase restoration and sticky revocation; simulated receipts only.');
