import assert from 'node:assert/strict';
import {generateKeyPairSync, sign} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';
import {compileFunction} from 'node:vm';
import {PGlite} from '@electric-sql/pglite';
import {verifyReceipt} from '../supabase/functions/ad-bonus/verify.ts';

const owner = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';
const unit = 'ca-app-pub-8864401806510610/0000000001';
const {privateKey,publicKey} = generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const keys = [{keyId:1,pem:publicKey.export({type:'spki',format:'pem'})}];
const callback = values => {
  const raw = new URLSearchParams({
    ad_unit:unit,timestamp:String(Date.now()),transaction_id:'fixture-paid-event',...values
  }).toString();
  const signed = decodeURIComponent(raw.replace(/\+/g,' '));
  const signature = sign('sha256',Buffer.from(signed),privateKey).toString('base64url');
  return new Request('https://fixture.invalid/earnly-studio?' + raw + '&signature=' + signature + '&key_id=1');
};

const db = new PGlite();
try {
  await db.exec(await readFile('tests/commerce-fixture.sql','utf8'));
  await db.exec('create role service_role bypassrls');
  for (const file of [
    '20261127170000_earnly_studio',
    '20261127170200_earnly_studio_rewards',
    '20261128190000_earnly_studio_finance',
    '20261215150000_earnly_studio_public_gate'
  ]) await db.exec(await readFile('supabase/migrations/'+file+'.sql','utf8'));
  await db.query('insert into studio_accounts(user_id,pilot) values($1,true),($2,true)',[owner,other]);
  await db.exec("update studio_control set enabled=true,quote_expires=now()+interval '1 day'; update studio_ad_pool set enabled=true,remaining=4,reward=2; set role service_role");
  const wallet = async () => (await db.query('select credits from studio_accounts order by user_id')).rows.map(row=>row.credits);
  const receiptCount = async () => Number((await db.query('select count(*) as n from studio_receipts')).rows[0].n);

  const source = await readFile('supabase/functions/earnly-studio/index.ts','utf8');
  const client = {
    auth:{getUser:async token=>({
      data:{user:token==='fixture-one' ? {id:owner,is_anonymous:false} :
        token==='fixture-two' ? {id:other,is_anonymous:false} : null},error:null
    })},
    rpc:async (name,args)=>{
      try {
        if (name==='studio_ad_ticket') return {data:(await db.query(
          'select studio_ad_ticket($1,$2) as result',[args.p_user,args.p_unit]
        )).rows[0].result};
        if (name==='studio_ad_complete') return {data:(await db.query(
          'select studio_ad_complete($1,$2,$3,$4) as result',
          [args.p_ticket,args.p_unit,args.p_event,args.p_time]
        )).rows[0].result};
        throw Error('Unexpected fixture RPC');
      } catch (error) { return {error}; }
    }
  };
  const evaluate = compileFunction(stripTypeScriptTypes(source.replace(/^import .*;\r?\n/gm,'')),
    ['Deno','createClient','verifyReceipt','googleKeys']);
  function makeHandler(projectUrl, configuredUnit) {
    let handler;
    evaluate({
      env:{get:name=>name==='STUDIO_ADMOB_UNIT' ? configuredUnit : name==='SUPABASE_URL' ? projectUrl : 'fixture'},
      serve:fn=>{handler=fn;}
    },()=>client,verifyReceipt,async()=>keys);
    return handler;
  }
  const productionUrl='https://zdwziebtbpuolusztede.supabase.co';
  const stagingUrl='https://wphqfogbnpdsfkquvdsu.supabase.co';
  const probe=callback({
    ad_unit:'1234567890',custom_data:'00000000-0000-4000-8000-000000000000',transaction_id:'123456789'
  });
  const production=makeHandler(productionUrl,undefined);
  const prodProbe=await production(probe.clone());
  assert.equal(prodProbe.status,200);
  assert.deepEqual(await prodProbe.json(),{test:true,credited:false});
  for (const handler of [
    makeHandler(stagingUrl,undefined),
    makeHandler(productionUrl+'.invalid',undefined),
    makeHandler(productionUrl,''),
    makeHandler(productionUrl,'invalid'),
    makeHandler(productionUrl,'ca-app-pub-8864401806510610/8249888009')
  ]) assert.equal((await handler(probe.clone())).status,405);
  const exactProdOfferRequest=()=>new Request('https://fixture.invalid/earnly-studio',{
    method:'POST',headers:{authorization:'Bearer fixture-one'},body:'{"action":"ad_ticket"}'
  });
  // No ticket can cross into an unconfigured project; no test probe credits
  // any wallet. Production still requires the independent funded DB gates.
  assert.equal((await makeHandler(stagingUrl,undefined)(exactProdOfferRequest())).status,403);
  assert.deepEqual(await wallet(),[0,0]);
  assert.equal(await receiptCount(),0);
  await db.exec('update studio_control set enabled=false');
  assert.notEqual((await production(exactProdOfferRequest())).status,200);
  assert.equal((await db.query('select remaining from studio_ad_pool')).rows[0].remaining,4);
  await db.exec('update studio_control set enabled=true');
  const handle=makeHandler(stagingUrl,unit);
  const offer = async token => {
    const response = await handle(new Request('https://fixture.invalid/earnly-studio',{
      method:'POST',headers:{authorization:'Bearer '+token},body:'{"action":"ad_ticket"}'
    }));
    assert.equal(response.status,200);
    return response.json();
  };

  const first = await offer('fixture-one');
  const second = await offer('fixture-two');
  assert.notEqual(first.ticket,second.ticket);
  assert.equal(first.credits,2);
  assert.equal(first.adUnit,unit);
  // Two offers reserve the pool. A skipped ad has no signed callback and earns nothing.
  assert.deepEqual(await wallet(),[0,0]);
  assert.equal(await receiptCount(),0);
  assert.equal((await db.query('select remaining from studio_ad_pool')).rows[0].remaining,0);

  const receipt = callback({custom_data:first.ticket,reward_amount:'99'});
  const tampered = new Request(receipt.url.replace('fixture-paid-event','fixture-wrong-event'));
  assert.equal((await handle(tampered)).status,400);
  assert.equal((await handle(callback({custom_data:first.ticket,ad_unit:'ca-app-pub-8864401806510610/1831908609'}))).status,400);
  const tooEarly = callback({custom_data:first.ticket,timestamp:String(Date.now()-120_000)});
  assert.equal((await handle(tooEarly)).status,400);
  const testCallback = await handle(callback({
    ad_unit:'1234567890',custom_data:'00000000-0000-4000-8000-000000000000',transaction_id:'123456789'
  }));
  assert.deepEqual(await testCallback.json(),{test:true,credited:false});
  assert.deepEqual(await wallet(),[0,0]);

  assert.equal((await handle(receipt)).status,200);
  assert.equal((await handle(receipt)).status,200);
  assert.equal((await handle(callback({custom_data:second.ticket}))).status,400);
  assert.deepEqual(await wallet(),[2,0]);
  assert.equal(await receiptCount(),1);
  const finance = (await db.query('select settled_micro,reinvestment_micro from studio_finance_summary')).rows[0];
  assert.deepEqual(finance,{settled_micro:'0',reinvestment_micro:'0'});

  // The production default issues a ticket only for its dedicated public unit.
  await db.exec('update studio_ad_pool set remaining=2');
  const prodOfferResponse=await production(exactProdOfferRequest());
  assert.equal(prodOfferResponse.status,200);
  const prodOffer=await prodOfferResponse.json();
  assert.equal(prodOffer.adUnit,'ca-app-pub-8864401806510610/6810318794');
  const wrongUnit=callback({custom_data:prodOffer.ticket,transaction_id:'fixture-prod-event'});
  assert.equal((await production(wrongUnit)).status,400);
  const correctUnit=callback({ad_unit:prodOffer.adUnit,custom_data:prodOffer.ticket,transaction_id:'fixture-prod-event'});
  assert.equal((await production(correctUnit)).status,200);
  assert.equal((await production(correctUnit)).status,200);
  assert.deepEqual(await wallet(),[4,0]);
  assert.equal(await receiptCount(),2);
} finally {
  await db.close();
}
console.log('PASS Studio reward callback verifies local signatures, binds credits to the ticket owner and deduplicates rewards.');
