import test from 'node:test';
import assert from 'node:assert/strict';
import {falProvider} from '../studio/fal.mjs';
import {tick} from '../studio/worker.mjs';

const oldDate=()=>new Date(Date.now()-15*86400000).toISOString();
const record=()=>({id:'job',kind:'image',ratio:'9:16',created_at:oldDate(),provider_request:'request-1',reserved_usd_micro:4000});

function fixture(job=record()) {
  const updates=[];
  let claimed=0;
  const db={
    rpc:async name=>({data:name==='studio_claim'?(claimed++,[]):[],error:null}),
    from:table=>({
      select:columns=>({
        order:()=>({limit:async()=>({data:[],error:null})}),
        not:()=>({is:()=>({limit:async()=>({data:[job],error:null})})}),
        eq:()=>({limit:async()=>({data:[],error:null})})
      }),
      update:values=>({eq:()=>({eq:async()=>({data:updates.push([table,values]),error:null}),then:(resolve)=>resolve({data:updates.push([table,values]),error:null})})})
    })
  };
  return {db,updates,get claimed(){return claimed;}};
}

test('old receipts use a bounded billing window and a separate billing permission key',async()=>{
  const calls=[];
  const provider=falProvider('inference-key',async(url,options)=>{
    calls.push([new URL(url),options.headers.Authorization]);
    return Response.json({billing_events:[{request_id:'request-1',endpoint_id:'fal-ai/flux/schnell',cost_total:0.0035}],has_more:false});
  },'billing-key');
  const f=fixture();
  await tick(f.db,provider);
  assert.equal(calls.length,1);
  assert.equal(calls[0][0].searchParams.get('request_id'),'request-1');
  assert.equal(calls[0][1],'Key billing-key');
  assert.ok(Date.now()-Date.parse(calls[0][0].searchParams.get('start'))>14*86400000);
  assert.deepEqual(f.updates,[['studio_jobs',{billed_usd_micro:3500}]]);
  assert.equal(f.claimed,1);
});

test('missing billing event leaves the reservation unresolved',async()=>{
  const f=fixture();
  await tick(f.db,{billing:async()=>[]});
  assert.deepEqual(f.updates,[]);
});

test('overrun disables private spending',async()=>{
  const f=fixture();
  await tick(f.db,{billing:async()=>[{request_id:'request-1',endpoint_id:'fal-ai/flux/schnell',cost_total:0.005}]});
  assert.deepEqual(f.updates,[['studio_jobs',{billed_usd_micro:5000}],['studio_control',{enabled:false}]]);
});

test('permission failure logs only status and disables spending',async()=>{
  const f=fixture();
  const warnings=[];
  const previous=console.warn;
  console.warn=(...args)=>warnings.push(args);
  try{await tick(f.db,{billing:async()=>{throw Error('Provider HTTP 403');}});}
  finally{console.warn=previous;}
  assert.deepEqual(f.updates,[['studio_control',{enabled:false}]]);
  assert.deepEqual(warnings,[['Studio billing reconciliation needs review:','provider HTTP 403']]);
});

test('receipts beyond the provider reporting window require manual review',async()=>{
  const provider=falProvider('key',async()=>{throw Error('should not make a request');});
  await assert.rejects(provider.billing(['request-1'],new Date(Date.now()-90*86400000).toISOString()),/Billing window requires review/);
});

test('HTTP 400 falls back to bounded date-only reporting and filters unrelated events',async()=>{
  const calls=[];
  const provider=falProvider('key',async url=>{
    const query=new URL(url).searchParams;
    calls.push(query);
    if(calls.length===1)return Response.json({error:{type:'validation_error'}},{status:400});
    return Response.json({billing_events:[
      {request_id:'unrelated',cost_total:99},
      {request_id:'request-1',endpoint_id:'fal-ai/flux/schnell',cost_total:0.003}
    ],has_more:false});
  });
  const events=await provider.billing(['request-1'],oldDate());
  assert.equal(calls.length,2);
  assert.equal(calls[0].get('request_id'),'request-1');
  assert.match(calls[0].get('start'),/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
  assert.equal(calls[1].get('request_id'),null);
  assert.match(calls[1].get('start'),/^\d{4}-\d\d-\d\d$/);
  assert.equal(calls[1].get('limit'),null);
  assert.deepEqual(events,[{request_id:'request-1',endpoint_id:'fal-ai/flux/schnell',cost_total:0.003}]);
});

test('an incomplete date-only report is never accepted as a zero bill',async()=>{
  let requests=0;
  const provider=falProvider('key',async()=>++requests===1?
    Response.json({error:{type:'validation_error'}},{status:400}):
    Response.json({billing_events:[],has_more:true,next_cursor:'more'}));
  await assert.rejects(provider.billing(['request-1'],oldDate()),/Incomplete billing report/);
});

test('an unfiltered 400 is reported without exposing provider records',async()=>{
  const calls=[];
  const provider=falProvider('key',async url=>{
    calls.push(new URL(url));
    return Response.json({error:{message:'private provider detail'}},{status:400});
  });
  await assert.rejects(provider.billing(['request-1'],oldDate()),/^Error: Billing endpoint rejected unfiltered request$/);
  assert.equal(calls.length,3);
  assert.equal(calls[2].search,'');
});

test('a date filter 400 is distinguished when an unfiltered lookup works',async()=>{
  let calls=0;
  const provider=falProvider('key',async()=>{
    calls++;
    return calls===3?Response.json({billing_events:[{request_id:'unrelated'}],has_more:false}):
      Response.json({error:{type:'validation_error'}},{status:400});
  });
  await assert.rejects(provider.billing(['request-1'],oldDate()),/^Error: Billing date filter rejected$/);
  assert.equal(calls,3);
});


test('billing key normalizes mobile clipboard whitespace and hidden formatting marks',async()=>{
  const authorizations=[];
  const provider=falProvider('inference-key',async(_url,options)=>{
    authorizations.push(options.headers.Authorization);
    return Response.json({billing_events:[],has_more:false});
  },'\n bill\u200Bing-\nkey \uFEFF');
  await provider.billing(['request-1'],oldDate());
  assert.deepEqual(authorizations,['Key billing-key']);
  const invalid=falProvider('inference-key',async()=>{throw Error('transport must not run');},'billing-\u0000key');
  await assert.rejects(invalid.billing(['request-1'],oldDate()),/Billing key format requires review/);
});
