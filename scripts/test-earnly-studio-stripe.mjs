import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';
import {compileFunction} from 'node:vm';
import {sandboxStripe} from '../supabase/functions/studio-commerce/stripe-sandbox.ts';

async function checkSandboxAccountGate() {
  let handler;
  let identity;
  const calls = [];
  const source = await readFile(new URL('../supabase/functions/studio-commerce/index.ts',import.meta.url),'utf8');
  const runtime = {
    env:{get:key=>({STUDIO_STRIPE_TEST_KEY:'sk_test_fixture',STUDIO_STRIPE_TEST_WEBHOOK:'test-only'})[key]},
    serve:fn=>{handler=fn;}
  };
  const apple = {
    db:{
      auth:{getUser:async()=>({data:{user:identity},error:null})},
      rpc:async (name,args)=>{calls.push([name,args]);return {data:{credits:0}};}
    },
    verifyTransaction:async()=>{throw Error('Unexpected Apple transaction');},
    verifyNotification:async value=>{
      assert.equal(value,'mock-notification');
      calls.push(['apple-notification']);
      return {data:{environment:'Production'}};
    }
  };
  class FixtureStripe {
    webhooks = {constructEventAsync:async (body,signature)=>{
      assert.equal(body,'signed fixture');
      assert.equal(signature,'fixture-signature');
      return {livemode:false,type:'fixture.event',data:{object:{id:'fixture'}}};
    }};
  }
  const fixtureSandbox = () => ({
    event:async (type,object)=>calls.push([type,object]),
    checkout:async()=>{throw Error('Unexpected checkout');},
    portal:async()=>{throw Error('Unexpected portal');}
  });
  compileFunction(stripTypeScriptTypes(source.replace(/^import .*;\r?\n/gm,'')),
    ['Deno','appleOptions','sandboxStripe','Stripe'])(runtime,apple,fixtureSandbox,FixtureStripe);

  const request = (path, body, headers={}) => new Request('https://fixture.invalid/studio-commerce/'+path,
    {method:'POST',body,headers});
  for (const claim of [true,undefined,'false']) {
    identity={id:'fixture-account',is_anonymous:claim,app_metadata:{studio_billing_tester:true}};
    for (const route of ['allowances','checkout','portal','apple']) {
      const req=request(route,'body must stay unread',{authorization:'Bearer fixture'});
      const response=await handler(req);
      assert.equal(response.status,403,route);
      assert.equal(req.bodyUsed,false,route);
    }
  }
  assert.deepEqual(calls,[]);
  assert.equal((await handler(request('allowances','{}'))).status,401);
  identity={id:'fixture-account',is_anonymous:false};
  assert.deepEqual(await (await handler(request('allowances','{}',{authorization:'Bearer fixture'}))).json(),{credits:0});
  assert.deepEqual(calls,[['studio_test_allowances',{p_user:'fixture-account'}]]);

  identity=null;
  assert.deepEqual(await (await handler(request('stripe','signed fixture',{'stripe-signature':'fixture-signature'}))).json(),{received:true});
  assert.deepEqual(await (await handler(request('apple-notifications',JSON.stringify({signedPayload:'mock-notification'})))).json(),{received:true});
  assert.deepEqual(calls.slice(1),[['fixture.event',{id:'fixture'}],['apple-notification']]);
}

await checkSandboxAccountGate();
const user='00000000-0000-4000-8000-000000000001', customer='cus_test', product='premium',price='price_test';
const records=[];
const invoice={id:'inv',customer,livemode:false,parent:{subscription_details:{subscription:'sub'}},amount_paid:999,status:'paid',currency:'usd',lines:{has_more:false,data:[{quantity:1,pricing:{price_details:{price}},period:{end:1800000000}}]}};
const sub={id:'sub',customer,livemode:false,status:'active',metadata:{earnlyUser:user,studioProduct:product,application:'earnly-studio-test'}};
const intent={status:'succeeded',currency:'usd',livemode:false,customer,latest_charge:{amount_refunded:0,disputed:false}};
const db={from:()=>({select(){return this},eq(){return this},maybeSingle:async()=>({data:{user_id:user,customer_id:customer}})})};
const stripe={invoices:{retrieve:async()=>invoice},subscriptions:{retrieve:async()=>sub},invoicePayments:{list:async()=>({data:[{payment:{type:'payment_intent',payment_intent:'pi'},amount_paid:999,livemode:false}]})},paymentIntents:{retrieve:async()=>intent}};
const service=sandboxStripe(stripe,db,()=>price,(...row)=>records.push(row));
const reconcile=()=>service.event('invoice.paid',{object:'invoice',id:'inv'});
await reconcile();assert.equal(records.length,1);assert.equal(records[0][5],false);
intent.latest_charge.disputed=true;await reconcile();assert.equal(records.at(-1)[5],true);
intent.latest_charge.disputed=false;sub.status='canceled';await reconcile();assert.equal(records.at(-1)[5],true);
sub.status='active';invoice.livemode=true;await reconcile();assert.equal(records.length,3);
invoice.livemode=false;invoice.amount_paid=100;await reconcile();assert.equal(records.length,3);
invoice.amount_paid=999;invoice.lines.data[0].pricing.price_details.price='wrong';await reconcile();assert.equal(records.length,3);
console.log('PASS: test invoice hydration, verified payment, dispute and cancellation reconciliation, live-mode, wrong-price and underpayment denial with fixture transactions.');
