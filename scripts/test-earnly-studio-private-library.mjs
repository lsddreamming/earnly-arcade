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
  reserved_usd_micro:30000,billed_usd_micro:26000,prompt:'An original paper boat',ratio:'9:16',created_at:'2026-12-16T12:00:00Z'};
let reviewRow,reviewIdentity,reviewHandle,race,storageUnavailable,reviewEvents,queueRows,unavailablePaths,throwPaths,queueReads;
const resetReview=(overrides={})=>{
  reviewRow={...evidence,...overrides};
  reviewIdentity={id:'moderator',app_metadata:{studio_admin:true},is_anonymous:false};
  race=null;storageUnavailable=false;reviewEvents=[];queueRows=null;unavailablePaths=new Set();throwPaths=new Set();queueReads=0;
};
const microTime=value=>BigInt(Date.parse(value))*1000n+BigInt((value.match(/\.(\d+)/)?.[1]??'').padEnd(6,'0').slice(3)||0);
const reviewOrder=(a,b)=>{
  const delta=microTime(a.created_at)-microTime(b.created_at);
  return delta<0n?-1:delta>0n?1:a.id.localeCompare(b.id);
};
const unavailable=()=>({data:null,error:new Error('Fixture row unavailable')});
const reviewDb={
  auth:{getUser:async()=>ok({user:reviewIdentity})},
  rpc:async name=>{assert.equal(name,'studio_overview');return ok({});},
  from(table){
    const filters={},sets={};
    let write=null,approvedReference=false,after=null;
    const ordering=[];
    const matches=(row=reviewRow)=>Object.entries(filters).every(([name,value])=>row[name]===value)
      &&Object.entries(sets).every(([name,values])=>values.includes(row[name]))
      &&(!approvedReference||row.kind!=='animation'||row.reference_path!=null);
    const chain={
      select(){return this;},eq(name,value){filters[name]=value;return this;},
      is(name,value){assert.equal(value,null);filters[name]=value;return this;},
      in(name,values){sets[name]=values;return this;},order(name,options){assert.equal(options.ascending,true);ordering.push(name);return this;},
      or(expression){
        if(expression==='kind.neq.animation,reference_path.not.is.null')approvedReference=true;
        else {
          const parts=expression.match(/^created_at\.gt\."([^"]+)",and\(created_at\.eq\."([^"]+)",id\.gt\.([0-9a-f-]+)\)$/i);
          assert.ok(parts,'only the fixed keyset filter is accepted');assert.equal(parts[1],parts[2]);
          after={created_at:parts[1],id:parts[3]};
        }
        return this;
      },
      update(values){assert.equal(table,'studio_jobs');write=values;return this;},
      limit(max){
        assert.equal(table,'studio_jobs');assert.equal(max,31);assert.deepEqual(ordering,['created_at','id']);queueReads++;
        return ok((queueRows??[reviewRow]).filter(row=>matches(row)&&(!after||reviewOrder(row,after)>0)).sort(reviewOrder).slice(0,max).map(row=>({...row})));
      },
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
const adminQueue=(cursor=null)=>reviewAction({action:'admin',queue_cursor:cursor});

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
// A prompt may be queued only while the visible, unsubmitted reservation and
// reviewed input evidence remain unchanged; no provider call or credit mutation.
const approvePrompt=()=>reviewAction({action:'approve',id:reviewId,stage:'review'});
const resetPrompt=(overrides={})=>resetReview({state:'review',provider_request:null,billed_usd_micro:null,private_path:null,...overrides});
for(const invalid of [
  {hidden:true},{prompt:'[deleted]'},{prompt:'  '},{prompt:'x'.repeat(1201)},
  {kind:'unsupported'},{ratio:'2:1'},{reserved_usd_micro:0},{reserved_usd_micro:1.5},
  {provider_request:'already-submitted'},{billed_usd_micro:0},{private_path:reviewId+'.mp4'},
  {reference_path:reviewId+'-reference.jpg'},
  {kind:'animation',reference_path:null},{kind:'animation',reference_path:'unexpected.jpg'}
]){
  resetPrompt(invalid);
  assert.notEqual((await approvePrompt()).status,200,'must deny invalid prompt evidence: '+JSON.stringify(invalid));
  assert.equal(reviewRow.state,'review');
  assert.ok(!reviewEvents.some(e=>e[0]==='conditional-update'));
}
for(const kind of ['image','video','animation']){
  const reference_path=kind==='animation'?reviewId+'-reference.jpg':null;
  resetPrompt({kind,reference_path});
  assert.equal((await approvePrompt()).status,200);
  assert.equal(reviewRow.state,'queued');
  assert.equal(reviewRow.provider_request,null);
  assert.equal(reviewRow.billed_usd_micro,null);
  assert.deepEqual(reviewEvents.map(e=>e[0]),kind==='animation'?
    ['read-evidence','sign-preview','conditional-update']:['read-evidence','conditional-update']);
  assert.deepEqual(reviewEvents.at(-1),['conditional-update',
    ['billed_usd_micro','hidden','id','kind','private_path','prompt','provider_request','ratio','reference_path','reserved_usd_micro','state'],
    {state:'queued'}]);
  assert.notEqual((await approvePrompt()).status,200,'cannot queue twice');
}
resetPrompt({kind:'animation',reference_path:reviewId+'-reference.jpg'});
storageUnavailable=true;
assert.notEqual((await approvePrompt()).status,200);
assert.equal(reviewRow.state,'review');
assert.ok(!reviewEvents.some(e=>e[0]==='conditional-update'));
resetPrompt({kind:'animation',reference_path:reviewId+'-reference.jpg'});
throwPaths.add(reviewRow.reference_path);
assert.notEqual((await approvePrompt()).status,200);
assert.equal(reviewRow.state,'review');
assert.ok(!reviewEvents.some(e=>e[0]==='conditional-update'));
for(const changed of [
  {hidden:true},{state:'failed'},{kind:'image'},{prompt:'Changed prompt'},
  {ratio:'1:1'},{reserved_usd_micro:29999},{provider_request:'new-receipt'},
  {billed_usd_micro:0},{private_path:'output.mp4'},{reference_path:'changed.jpg'}
]){
  resetPrompt({kind:'animation',reference_path:reviewId+'-reference.jpg'});
  race=changed;
  assert.notEqual((await approvePrompt()).status,200,'must deny changed prompt evidence: '+JSON.stringify(changed));
  assert.equal(reviewRow.state,changed.state??'review');
  assert.deepEqual(reviewEvents.map(e=>e[0]),['read-evidence','sign-preview','conditional-update']);
}
resetPrompt();
reviewIdentity={id:'ordinary',user_metadata:{studio_admin:true},app_metadata:{},is_anonymous:false};
assert.equal((await approvePrompt()).status,403);
assert.equal(reviewRow.state,'review');
assert.deepEqual(reviewEvents,[]);
console.log('PASS Studio prompt approval binds unchanged visible, unsubmitted evidence and available deterministic reference');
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

// The oldest 30 uncertain jobs cannot strand later actionable reviews.
// Preserve microseconds and use UUID as a deterministic tie breaker.
resetReview();
const pagedRows=Array.from({length:62},(_,index)=>{
  const id=`00000000-0000-4000-8000-${String(index+200).padStart(12,'0')}`;
  return {...evidence,id,kind:index===35?'image':'video',private_path:id+(index===35?'.jpg':'.mp4'),state:index<35?'uncertain':'output_review',
    created_at:index<31?'2026-12-17T12:00:00.123456+00:00':'2026-12-17T12:00:00.123457+00:00'};
});
queueRows=[...pagedRows].reverse();
queueRows.push({...pagedRows[0],id:'00000000-0000-4000-8000-000000000999',hidden:true});
const firstPage=await (await adminQueue()).json();
assert.deepEqual(firstPage.jobs.map(j=>j.id),pagedRows.slice(0,30).map(j=>j.id));
assert.deepEqual(firstPage.next_cursor,{created_at:pagedRows[29].created_at,id:pagedRows[29].id});
assert.equal(reviewEvents.filter(e=>e[0]==='sign-preview').length,30,'do not sign lookahead row');
const secondPage=await (await adminQueue(firstPage.next_cursor)).json();
assert.deepEqual(secondPage.jobs.map(j=>j.id),pagedRows.slice(30,60).map(j=>j.id));
assert.ok(secondPage.jobs.some(j=>j.release_ready===true));
const thirdPage=await (await adminQueue(secondPage.next_cursor)).json();
assert.deepEqual(thirdPage.jobs.map(j=>j.id),pagedRows.slice(60).map(j=>j.id));
assert.equal(thirdPage.next_cursor,null);
assert.equal(reviewEvents.filter(e=>e[0]==='sign-preview').length,62);
assert.ok(!reviewEvents.some(e=>e[0]==='conditional-update'));
for(const bad of [[],0,{}, {created_at:'2026-12-17T12:00:00Z',id:'bad'},
  {created_at:'2026-12-17T12:00:00Z',id:reviewId+'\n'},
  {created_at:'2026-12-17T12:00:00Z\n',id:reviewId},
  {created_at:'2026-12-17T12:00:00Z",hidden.eq.true',id:reviewId},
  {created_at:'2026-99-99T12:00:00Z',id:reviewId}]) {
  const reads=queueReads;
  assert.equal((await adminQueue(bad)).status,400);
  assert.equal(queueReads,reads);
}
reviewIdentity={id:'ordinary',app_metadata:{},is_anonymous:false};
assert.equal((await adminQueue(firstPage.next_cursor)).status,403);
assert.equal(queueReads,3);
console.log('PASS Studio moderation pages reach later eligible rows without duplicate, hidden, or lookahead preview exposure');

// Exercise the real moderator page's navigation with a minimal DOM and
// mocked function responses. No real browser, storage or backend is used.
const adminSource=await readFile(new URL('../earnly-studio-admin.js',import.meta.url),'utf8');
assert.equal(adminSource,await readFile(new URL('../www/earnly-studio-admin.js',import.meta.url),'utf8'));
const makeNode=tag=>({tag,children:[],textContent:'',value:'',disabled:false,checked:false,events:{},
  addEventListener(name,fn){(this.events[name]??=[]).push(fn);},
  emit(name){for(const fn of this.events[name]??[])fn();},
  append(...children){this.children.push(...children);},replaceChildren(...children){this.children=[...children];}});
const nodes=new Map();
const getNode=id=>{if(!nodes.has(id))nodes.set(id,makeNode('fixture'));return nodes.get(id);};
getNode('setting').value='daily_limit';
const invocations=[];
const tokens=[];
const sessionA={user:{id:'moderator-a'},access_token:'fixture-a'};
const sessionB={user:{id:'moderator-b'},access_token:'fixture-b'};
let authChange, pendingAdmin, pendingCommunity, pendingMutation;
let deferAdmin=false,deferCommunity=false,deferMutation=false;
compileFunction(adminSource,['document','window','location'])({createElement:makeNode,getElementById:getNode},
  {EarnlyCloud:{client:{auth:{onAuthStateChange(callback){
    authChange=callback;callback('INITIAL_SESSION',sessionA);
    return {data:{subscription:{unsubscribe(){}}}};
  }},functions:{async invoke(name,{body,headers}){
    assert.equal(name,'earnly-studio');invocations.push(body);tokens.push(headers?.Authorization);
    if(body.action==='community_queue'){
      if(deferCommunity){deferCommunity=false;return new Promise(resolve=>{pendingCommunity=resolve;});}
      return ok({posts:[],comments:[],reports:[]});
    }
    if(body.action==='approve'){
      if(deferMutation){deferMutation=false;return new Promise(resolve=>{pendingMutation=resolve;});}
      return ok({ok:true});
    }
    assert.equal(body.action,'admin');
    if(deferAdmin){deferAdmin=false;return new Promise(resolve=>{pendingAdmin=resolve;});}
    if(body.queue_cursor){assert.deepEqual(body.queue_cursor,firstPage.next_cursor);return ok(secondPage);}
    return ok(firstPage);
  }}}}}, {protocol:'https:',hostname:'fixture.invalid',search:''});
const settle=async()=>{await new Promise(resolve=>setTimeout(resolve,0));await new Promise(resolve=>setImmediate(resolve));};
const walk=node=>[node,...node.children.flatMap(walk)];
const findButton=label=>walk(getNode('queue')).find(n=>n.tag==='button'&&n.textContent===label);
const reviewCards=()=>getNode('queue').children.filter(n=>n.tag==='article'&&walk(n).some(x=>x.textContent==='Approve reviewed output'));
const checkReview=card=>{
  const elements=walk(card);
  const output=elements.find(n=>n.tag==='img'||n.tag==='video');
  const confirm=elements.find(n=>n.tag==='input'&&n.type==='checkbox');
  const approval=elements.find(n=>n.tag==='button'&&n.textContent==='Approve reviewed output');
  return {output,confirm,approval};
};
const loaded=review=>{
  if(review.output.tag==='img'){review.output.complete=true;review.output.naturalWidth=100;review.output.emit('load');}
  else {review.output.readyState=2;review.output.videoWidth=100;review.output.emit('loadeddata');}
};
const acknowledge=review=>{loaded(review);review.confirm.checked=true;review.confirm.emit('change');};
await settle();
assert.equal(invocations[0].action,'admin');
assert.equal(findButton('Back to oldest jobs'),undefined);
await findButton('Next 30 jobs').onclick();
assert.deepEqual(invocations.filter(b=>b.action==='admin').at(-1).queue_cursor,firstPage.next_cursor);
assert.ok(findButton('Back to oldest jobs'));
const imageReview=checkReview(reviewCards()[0]);
const videoReview=checkReview(reviewCards()[1]);
assert.equal(imageReview.output.tag,'img');assert.equal(videoReview.output.tag,'video');
for(const review of [imageReview,videoReview]){
  const before=invocations.length;
  assert.equal(review.approval.disabled,true,'approval must lock before media loaded');
  assert.equal(review.confirm.disabled,true);
  await review.approval.onclick();
  assert.equal(invocations.length,before);
  loaded(review);
  assert.equal(review.confirm.disabled,false);
  assert.equal(review.approval.disabled,true,'decoded media still needs review acknowledgment');
  review.confirm.checked=true;review.confirm.emit('change');
  assert.equal(review.approval.disabled,false);
  review.output.error=new Error('fixture decode error');review.output.emit('error');
  assert.equal(review.confirm.checked,false);
  assert.equal(review.approval.disabled,true);
  await review.approval.onclick();
  assert.equal(invocations.length,before);
  review.output.error=null;loaded(review);
  assert.equal(review.approval.disabled,true,'recovery requires fresh acknowledgment');
}
assert.equal(walk(reviewCards()[0]).find(n=>n.textContent==='Reject and refund').disabled,false);
acknowledge(imageReview);
await imageReview.approval.onclick();
assert.ok(invocations.some(b=>b.action==='approve'&&b.stage==='output_review'));
assert.deepEqual(invocations.filter(b=>b.action==='admin').at(-1).queue_cursor,firstPage.next_cursor,'moderation keeps the current page');
const afterApproval=invocations.length;
await imageReview.approval.onclick();
assert.equal(invocations.length,afterApproval,'detached reviewed output cannot approve again after same-session refresh');
await findButton('Back to oldest jobs').onclick();
assert.deepEqual(invocations.filter(b=>b.action==='admin').at(-1),{action:'admin'});
assert.equal(findButton('Back to oldest jobs'),undefined);
console.log('PASS Studio moderator navigation uses server cursor and can restart at the oldest review');

// Sign-out must erase private prompts, media, metrics and action controls,
// not merely deny the next network request. Late results and detached
// controls from an old identity must not refill or mutate the new session.
await findButton('Next 30 jobs').onclick();
const oldReview=checkReview(reviewCards()[0]);acknowledge(oldReview);
const oldApproval=oldReview.approval;
assert.ok(oldApproval);
authChange?.('SIGNED_OUT',null);
assert.equal(getNode('panel').hidden,true,'sign-out clears sensitive moderator panel immediately');
for(const id of ['queue','publicQueue','metrics','models'])assert.equal(getNode(id).children.length,0);
assert.equal(getNode('value').value,'');
const signedOutCount=invocations.length;
await oldApproval.onclick();
assert.equal(invocations.length,signedOutCount,'detached button cannot act while signed out');
authChange('SIGNED_IN',sessionA);
await settle();
assert.equal(getNode('panel').hidden,false);
assert.equal(tokens.at(-1),'Bearer fixture-a');
deferAdmin=true;
getNode('refresh').onclick();
await settle();
assert.ok(pendingAdmin);
authChange('SIGNED_OUT',null);
authChange('SIGNED_IN',sessionB);
await settle();
assert.equal(getNode('panel').hidden,false);
assert.equal(tokens.at(-1),'Bearer fixture-b');
pendingAdmin(ok(secondPage));
await settle();
assert.equal(findButton('Approve reviewed output'),undefined,'late old identity page must not replace new page');
const switchedCount=invocations.length;
await oldApproval.onclick();
assert.equal(invocations.length,switchedCount,'old detached action cannot act as a different moderator');
await findButton('Next 30 jobs').onclick();
deferMutation=true;
const pendingReview=checkReview(reviewCards()[0]);acknowledge(pendingReview);
const pendingAction=pendingReview.approval.onclick();
await settle();
assert.ok(pendingMutation);
const duringApproval=invocations.length;
await pendingReview.approval.onclick();
assert.equal(invocations.length,duringApproval,'busy review cannot submit a second approval');
authChange('SIGNED_OUT',null);
authChange('SIGNED_IN',sessionA);
await settle();
const afterNewSession=invocations.length;
pendingMutation(ok({ok:true}));
await pendingAction;
assert.equal(invocations.length,afterNewSession,'old mutation must not refresh a new session');
deferCommunity=true;
getNode('refresh').onclick();
await settle();
assert.ok(pendingCommunity);
authChange('SIGNED_OUT',null);
pendingCommunity(ok({posts:[{id:'old',url:'https://fixture.invalid/old.mp4',kind:'video',prompt:'private old pending prompt'}],comments:[],reports:[]}));
await settle();
assert.equal(getNode('publicQueue').children.length,0);
assert.equal(getNode('panel').hidden,true);
authChange('SIGNED_IN',sessionA);
await settle();
const sameTokenCount=invocations.length;
authChange('SIGNED_IN',sessionA);
await settle();
assert.equal(invocations.length,sameTokenCount,'same session focus must not clear or duplicate the review');
const rotated={...sessionA,access_token:'fixture-a-rotated'};
authChange('TOKEN_REFRESHED',rotated);
assert.equal(getNode('panel').hidden,true,'token change must clear previously loaded content');
await settle();
assert.equal(getNode('panel').hidden,false);
assert.equal(tokens.at(-1),'Bearer fixture-a-rotated');
deferAdmin=true;
getNode('refresh').onclick();
await settle();
pendingAdmin({data:null,error:new Error('permission denied')});
await settle();
assert.equal(getNode('panel').hidden,true,'failed re-authorization clears previously loaded content');
for(const id of ['queue','publicQueue','metrics','models'])assert.equal(getNode(id).children.length,0);
console.log('PASS Studio moderator session changes clear sensitive content and isolate pending responses and detached actions');
