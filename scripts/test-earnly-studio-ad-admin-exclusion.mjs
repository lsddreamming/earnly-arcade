import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';
import {compileFunction} from 'node:vm';

// Exercise the actual Edge handler with fake-only services. This fixture never
// requests an ad, accesses Supabase, or awards a real credit.
const fakeUnit='ca-app-pub-8864401806510610/0000000001';
const ok=data=>({data,error:null});
let handle,identity,config,account,pool,reads,calls;
const reset=(user)=>{
  identity={id:'fixture-user',is_anonymous:false,app_metadata:{},...user};
  config={enabled:true,public_enabled:false,community_enabled:false,quote_expires:new Date(Date.now()+60000).toISOString()};
  account={credits:2,pilot:true,community_eligible:false};
  pool={enabled:true,remaining:20,reward:1};
  reads=[];calls=[];
};
const db={
  auth:{getUser:async()=>ok({user:identity})},
  from(table){
    reads.push(table);
    const filters={};
    return {
      select(){return this;},
      eq(key,value){filters[key]=value;return this;},
      order(){return this;},
      single(){
        assert.ok(['studio_control','studio_ad_pool'].includes(table));
        return ok(table==='studio_control'?config:pool);
      },
      maybeSingle(){assert.equal(table,'studio_accounts');assert.equal(filters.user_id,identity.id);return ok(account);},
      limit(n){assert.equal(table,'studio_jobs');assert.equal(n,100);assert.equal(filters.user_id,identity.id);assert.equal(filters.hidden,false);return ok([]);},
      then(resolve){assert.equal(table,'studio_models');assert.equal(filters.enabled,true);return resolve(ok([{kind:'image',credits:1}]));}
    };
  },
  rpc:async(name,args)=>{
    calls.push([name,args]);
    assert.equal(name,'studio_ad_ticket');
    assert.deepEqual(args,{p_user:identity.id,p_unit:fakeUnit});
    return ok({ticket:'fixture-ticket'});
  }
};
const source=await readFile(new URL('../supabase/functions/earnly-studio/index.ts',import.meta.url),'utf8');
const init=compileFunction(stripTypeScriptTypes(source.replace(/^import .*;\r?\n/gm,'')),['Deno','createClient']);
const configure=unit=>init({env:{get:key=>key==='STUDIO_ADMOB_UNIT'?unit:''},serve:fn=>{handle=fn;}},()=>db);
configure(fakeUnit);
const invoke=async action=>{
  const r=await handle(new Request('https://fixture.invalid/studio',{method:'POST',headers:{authorization:'Bearer fixture-token'},body:JSON.stringify({action})}));
  return {status:r.status,data:await r.json()};
};
for(const user of [
  {app_metadata:{studio_admin:true}},
  {app_metadata:{studio_admin:true},user_metadata:{studio_admin:false}}
]){
  reset(user);
  const lib=await invoke('library');
  assert.equal(lib.status,200);
  assert.equal(lib.data.admin,true);
  assert.equal(lib.data.enabled,true,'moderator creation eligibility must not change here');
  assert.equal(lib.data.credits,2);
  assert.equal(lib.data.adOffer,false,'trusted moderator must not receive a live reward offer');
  assert.ok(!reads.includes('studio_ad_pool'),'trusted moderator must not query the live pool');
  assert.equal((await invoke('ad_ticket')).status,403);
  assert.deepEqual(calls,[]);
}
for(const user of [
  {},{app_metadata:{studio_admin:false},user_metadata:{studio_admin:true}},
  {app_metadata:{studio_admin:'true'}},{user_metadata:{studio_admin:true}}
]){
  reset(user);
  const lib=await invoke('library');
  assert.equal(lib.status,200);
  assert.equal(lib.data.admin,false);
  assert.equal(lib.data.adOffer,true);
  assert.ok(reads.includes('studio_ad_pool'));
  assert.deepEqual(await invoke('ad_ticket'),{status:200,data:{ticket:'fixture-ticket'}});
  assert.equal(calls.length,1);
}
reset({});
account.pilot=false;
assert.equal((await invoke('library')).data.adOffer,false);
assert.ok(!reads.includes('studio_ad_pool'));
for(const changed of [{enabled:false},{quote_expires:new Date(Date.now()-60000).toISOString()}]){
  reset({});
  Object.assign(config,changed);
  assert.equal((await invoke('library')).data.adOffer,false);
}
for(const changed of [{enabled:false},{remaining:0}]){
  reset({});
  Object.assign(pool,changed);
  assert.equal((await invoke('library')).data.adOffer,false);
}
reset({is_anonymous:true,app_metadata:{studio_admin:true}});
assert.equal((await invoke('library')).status,403);
assert.equal((await invoke('ad_ticket')).status,403);
assert.deepEqual(reads,[]);
assert.deepEqual(calls,[]);
configure('');
reset({});
assert.equal((await invoke('library')).data.adOffer,false);
assert.ok(!reads.includes('studio_ad_pool'));
assert.equal((await invoke('ad_ticket')).status,403);
assert.deepEqual(calls,[]);
console.log('PASS Studio trusted admins cannot view a paid reward offer or issue a ticket; ordinary eligibility and configuration remain intact (fixture only).');
