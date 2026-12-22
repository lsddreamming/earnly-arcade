import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';
import {compileFunction} from 'node:vm';

const fixtureJobs = [
  {id:'owner-ready',user_id:'owner',state:'ready',private_path:'owner.jpg',hidden:false,studio_posts:[]},
  {id:'owner-missing',user_id:'owner',state:'ready',private_path:'missing.jpg',hidden:false,studio_posts:[]},
  {id:'owner-review',user_id:'owner',state:'output_review',private_path:'review.jpg',hidden:false,studio_posts:[]},
  {id:'owner-hidden',user_id:'owner',state:'ready',private_path:'hidden.jpg',hidden:true,studio_posts:[]},
  {id:'other-ready',user_id:'other',state:'ready',private_path:'other.jpg',hidden:false,studio_posts:[]}
];
const signed = [];
let handle;
let identity = {id:'owner',is_anonymous:false};
const ok = data => ({data,error:null});
const db = {
  auth: {getUser: async () => ok({user:identity})},
  from(table) {
    const filters = {};
    return {
      select() { return this; },
      eq(name, value) { filters[name] = value; return this; },
      order() { return this; },
      single() {
        assert.equal(table,'studio_control');
        return ok({enabled:false,community_enabled:false});
      },
      maybeSingle() {
        assert.equal(table,'studio_accounts');
        assert.equal(filters.user_id,'owner');
        return ok({credits:1,pilot:true});
      },
      limit(max) {
        assert.equal(table,'studio_jobs');
        assert.equal(max,100);
        return ok(fixtureJobs.filter(job => Object.entries(filters).every(([name,value]) => job[name]===value))
          .map(({user_id,hidden,...job}) => job));
      },
      then(resolve) {
        assert.equal(table,'studio_models');
        return resolve(ok([]));
      }
    };
  },
  storage: {
    from(bucket) {
      assert.equal(bucket,'studio-private');
      return {
        async createSignedUrl(path, seconds) {
          assert.equal(seconds,300);
          signed.push(path);
          if (path==='missing.jpg') return {data:null,error:new Error('Object unavailable')};
          return ok({signedUrl:'https://fixture.invalid/view/'+path});
        }
      };
    }
  }
};
const runtime = {env:{get: () => ''},serve: fn => { handle = fn; }};
const source = await readFile(new URL('../supabase/functions/earnly-studio/index.ts',import.meta.url),'utf8');
compileFunction(stripTypeScriptTypes(source.replace(/^import .*;\r?\n/gm,'')),['Deno','createClient'])(runtime,() => db);

const library = () => handle(new Request('https://fixture.invalid/studio',{
  method:'POST',
  headers:{authorization:'Bearer fixture-token'},
  body:JSON.stringify({action:'library'})
}));
const response = await library();
assert.equal(response.status,200);
assert.equal(response.headers.get('cache-control'),'no-store');
const data = await response.json();
assert.equal(data.enabled,false);
assert.equal(data.credits,1);
assert.deepEqual(data.jobs.map(({id,url}) => [id,url]),[
  ['owner-ready','https://fixture.invalid/view/owner.jpg'],
  ['owner-missing',null],
  ['owner-review',null]
]);
assert.ok(data.jobs.every(job => !Object.hasOwn(job,'private_path')));
assert.deepEqual(signed,['owner.jpg','missing.jpg']);

identity = {id:'guest',is_anonymous:true};
assert.equal((await library()).status,403);
identity = null;
assert.equal((await library()).status,401);
assert.deepEqual(signed,['owner.jpg','missing.jpg']);
console.log('PASS Studio library keeps accessible private previews when a single media object cannot be signed');

// Exercise the actual Edge handler with a synthetic service-role database.
// No provider, Supabase, storage, or paid requests are made by this fixture.
const reviewId='00000000-0000-4000-8000-000000000123';
const evidence={id:reviewId,kind:'video',state:'output_review',hidden:false,
  private_path:reviewId+'.mp4',reference_path:null,provider_request:'fixture-receipt',
  reserved_usd_micro:30000,billed_usd_micro:26000,prompt:'An original paper boat',created_at:'2026-12-16T12:00:00Z'};
let reviewRow,reviewIdentity,reviewHandle,race,storageUnavailable,reviewEvents,queueRows,unavailablePaths,throwPaths;
const resetReview=(overrides={})=>{
  reviewRow={...evidence,...overrides};
  reviewIdentity={id:'moderator',app_metadata:{studio_admin:true},is_anonymous:false};
  race=null;storageUnavailable=false;reviewEvents=[];queueRows=null;unavailablePaths=new Set();throwPaths=new Set();
};
const unavailable=()=>({data:null,error:new Error('Fixture row unavailable')});
const reviewDb={
  auth:{getUser:async()=>ok({user:reviewIdentity})},
  rpc:async name=>{assert.equal(name,'studio_overview');return ok({});},
  from(table){
    const filters={},sets={};
    let write=null,approvedReference=false;
    const matches=(row=reviewRow)=>Object.entries(filters).every(([name,value])=>row[name]===value)
      &&Object.entries(sets).every(([name,values])=>values.includes(row[name]))
      &&(!approvedReference||row.kind!=='animation'||row.reference_path!=null);
    const chain={
      select(){return this;},eq(name,value){filters[name]=value;return this;},
      in(name,values){sets[name]=values;return this;},order(){return this;},
      or(expression){assert.equal(expression,'kind.neq.animation,reference_path.not.is.null');approvedReference=true;return this;},
      update(values){assert.equal(table,'studio_jobs');write=values;return this;},
      limit(max){assert.equal(table,'studio_jobs');assert.equal(max,30);return ok((queueRows??[reviewRow]).filter(row=>matches(row)).map(row=>({...row})));},
      single(){
        if(table==='studio_control')return ok({enabled:false,public_enabled:false,community_enabled:false});
        assert.equal(table,'studio_jobs');
        if(write){
          reviewEvents.push(['conditional-update',Object.keys(filters).sort(),write]);
          if(race)Object.assign(reviewRow,race);
          if(!matches())return unavailable();
          Object.assign(reviewRow,write);
          return ok({id:reviewRow.id});
        }
        reviewEvents.push(['read-evidence']);
        return matches()?ok({...reviewRow}):unavailable();
      },
      then(resolve){assert.equal(table,'studio_models');return resolve(ok([]));}
    };
    return chain;
  },
  storage:{from(bucket){
    assert.equal(bucket,'studio-private');
    return {async createSignedUrl(path,seconds){
      assert.ok((queueRows??[reviewRow]).some(row=>path===row.private_path||path===row.reference_path));
      assert.ok([30,180].includes(seconds));
      reviewEvents.push(['sign-preview',seconds]);
      if(throwPaths.has(path))throw Error('Fixture signing transport failed');
      return storageUnavailable||unavailablePaths.has(path)?unavailable():ok({signedUrl:'https://fixture.invalid/private-preview'});
    }};
  }}
};
compileFunction(stripTypeScriptTypes(source.replace(/^import .*;\r?\n/gm,'')),['Deno','createClient'])(
  {env:{get:()=>''},serve:fn=>{reviewHandle=fn;}},()=>reviewDb);
const reviewAction=body=>reviewHandle(new Request('https://fixture.invalid/studio',{
  method:'POST',headers:{authorization:'Bearer fixture-token'},body:JSON.stringify(body)
}));
const approveOutput=()=>reviewAction({action:'approve',id:reviewId,stage:'output_review'});
const adminQueue=()=>reviewAction({action:'admin'});

resetReview();
const readyQueue=await (await adminQueue()).json();
assert.equal(readyQueue.jobs[0].release_ready,true);
for(const field of ['private_path','reference_path','provider_request','reserved_usd_micro','billed_usd_micro','hidden'])
  assert.equal(Object.hasOwn(readyQueue.jobs[0],field),false);
assert.equal((await approveOutput()).status,200);
assert.equal(reviewRow.state,'ready');
assert.equal(reviewRow.billed_usd_micro,26000);
assert.equal(reviewRow.reserved_usd_micro,30000);
assert.deepEqual(reviewEvents.at(-1),['conditional-update',
  ['billed_usd_micro','hidden','id','kind','private_path','provider_request','reserved_usd_micro','state'],
  {state:'ready'}]);
assert.notEqual((await approveOutput()).status,200);
assert.equal(reviewRow.state,'ready');
// A recorded zero-cost billing event is distinct from an absent bill.
resetReview({kind:'image',private_path:reviewId+'.jpg',billed_usd_micro:0,reserved_usd_micro:4000});
assert.equal((await approveOutput()).status,200);
for(const invalid of [
  {billed_usd_micro:null},{billed_usd_micro:30001},{billed_usd_micro:NaN},
  {billed_usd_micro:-1},{billed_usd_micro:1.5},{billed_usd_micro:'26000'},
  {reserved_usd_micro:0},{reserved_usd_micro:undefined},
  {provider_request:null},{provider_request:'   '},{private_path:null},
  {private_path:'unexpected.mp4'},{kind:'animation',reference_path:null}
]){
  resetReview(invalid);
  const queue=await (await adminQueue()).json();
  assert.equal(queue.jobs[0].release_ready,false);
  assert.equal((await approveOutput()).status,409);
  assert.equal(reviewRow.state,'output_review');
  assert.ok(!reviewEvents.some(e=>e[0]==='conditional-update'));
}
resetReview({hidden:true});
assert.notEqual((await approveOutput()).status,200);
assert.equal(reviewRow.state,'output_review');
assert.ok(!reviewEvents.some(e=>e[0]==='conditional-update'));
resetReview();
storageUnavailable=true;
assert.notEqual((await approveOutput()).status,200);
assert.equal(reviewRow.state,'output_review');
assert.ok(!reviewEvents.some(e=>e[0]==='conditional-update'));
for(const changed of [
  {billed_usd_micro:31000},{billed_usd_micro:null},{reserved_usd_micro:25000},
  {provider_request:'changed'},{private_path:'changed.mp4'},{hidden:true},{state:'failed'}
]){
  resetReview();
  race=changed;
  assert.notEqual((await approveOutput()).status,200);
  assert.equal(reviewRow.state,changed.state??'output_review');
  assert.deepEqual(reviewEvents.map(e=>e[0]),['read-evidence','sign-preview','conditional-update']);
}
// The existing prompt-review step does not require a provider receipt or bill.
resetReview({state:'review',provider_request:null,billed_usd_micro:null,private_path:null});
assert.equal((await reviewAction({action:'approve',id:reviewId,stage:'review'})).status,200);
assert.equal(reviewRow.state,'queued');
assert.ok(!reviewEvents.some(e=>e[0]==='sign-preview'));
resetReview({kind:'animation',reference_path:'fixture-reference.jpg'});
race={reference_path:null};
assert.notEqual((await approveOutput()).status,200);
assert.equal(reviewRow.state,'output_review');
resetReview();
reviewIdentity={id:'ordinary',app_metadata:{},is_anonymous:false};
assert.equal((await approveOutput()).status,403);
assert.equal((await adminQueue()).status,403);
assert.deepEqual(reviewEvents,[]);
resetReview();
reviewIdentity={id:'guest',app_metadata:{studio_admin:true},is_anonymous:true};
assert.equal((await approveOutput()).status,403);
assert.deepEqual(reviewEvents,[]);
// Missing media in one row (including signing transport failures) must not
// strand unrelated jobs in the moderation queue. Never release the bad item.
resetReview();
const goodId='00000000-0000-4000-8000-000000000124';
const promptId='00000000-0000-4000-8000-000000000125';
const hiddenId='00000000-0000-4000-8000-000000000126';
queueRows=[reviewRow,{...evidence,id:goodId,private_path:goodId+'.mp4'},
  {...evidence,id:promptId,state:'review',kind:'animation',private_path:null,reference_path:promptId+'-reference.jpg'},
  {...evidence,id:hiddenId,private_path:hiddenId+'.mp4',hidden:true}];
unavailablePaths.add(reviewRow.private_path);
throwPaths.add(promptId+'-reference.jpg');
const isolatedResponse=await adminQueue();
assert.equal(isolatedResponse.status,200);
const isolatedJobs=(await isolatedResponse.json()).jobs;
assert.deepEqual(isolatedJobs.map(({id,release_ready,url,reference_url})=>[id,release_ready,!!url,!!reference_url]),
  [[reviewId,false,false,false],[goodId,true,true,false],[promptId,false,false,false]]);
assert.ok(isolatedJobs.every(job=>!Object.hasOwn(job,'private_path')&&!Object.hasOwn(job,'reference_path')&&!Object.hasOwn(job,'provider_request')));
assert.ok(!reviewEvents.some(e=>e[0]==='conditional-update'));
assert.notEqual((await approveOutput()).status,200);
assert.equal(reviewRow.state,'output_review');
assert.ok(!reviewEvents.some(e=>e[0]==='conditional-update'));
console.log('PASS Studio output release requires reconciled bill, matching private media and receipt, trusted moderator and unchanged evidence');
