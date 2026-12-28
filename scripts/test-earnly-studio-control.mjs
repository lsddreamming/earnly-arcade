import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';
import {compileFunction} from 'node:vm';

// Exercise the actual Edge handler without a real Supabase or provider connection.
let handle, identity={id:'fixture-admin',is_anonymous:false,app_metadata:{studio_admin:true}};
let outcome='ack';
const writes=[];
const ok=data=>({data,error:null});
const db={
  auth:{getUser:async()=>ok({user:identity})},
  from(table){
    assert.ok(['studio_control','studio_models'].includes(table));
    return {
      update(values){
        const write={table,values,filter:null,columns:null,selected:false};
        writes.push(write);
        const query={
          eq(key,value){write.filter=[key,value];return this;},
          select(columns){write.columns=columns.split(',').sort();return this;},
          single(){
            write.selected=true;
            assert.deepEqual(write.filter,table==='studio_control'?['singleton',true]:['kind',write.filter?.[1]]);
            const row={ [write.filter[0]]:write.filter[1], ...values };
            assert.deepEqual(write.columns,Object.keys(row).sort());
            if(outcome==='missing')return ok(null);
            if(outcome==='db-error')return {data:null,error:new Error('Fixture database failure')};
            if(outcome==='mismatch-value'){
              const key=Object.keys(values)[0];row[key]=typeof values[key]==='boolean'?!values[key]:values[key]+1;
            }
            if(outcome==='mismatch-identity')row[write.filter[0]]=table==='studio_control'?false:'wrong-kind';
            return ok(row);
          },
          // PostgREST mutations without a representation can succeed with zero rows.
          then(resolve){return resolve(outcome==='db-error'?{data:null,error:new Error('Fixture database failure')}:ok(null));}
        };
        return query;
      }
    };
  }
};
const source=await readFile(new URL('../supabase/functions/earnly-studio/index.ts',import.meta.url),'utf8');
compileFunction(stripTypeScriptTypes(source.replace(/^import .*;\r?\n/gm,'')),['Deno','createClient'])(
  {env:{get:()=>''},serve:fn=>{handle=fn;}},()=>db);
const invoke=async body=>{
  const r=await handle(new Request('https://fixture.invalid/studio',{method:'POST',
    headers:{authorization:'Bearer fixture-token'},body:JSON.stringify(body)}));
  return {status:r.status,data:await r.json()};
};
const requests=[
  {body:{action:'pause'},table:'studio_control',filter:['singleton',true],values:{enabled:false},response:{paused:true}},
  {body:{action:'limits',setting:'daily_limit',value:1_000_000},table:'studio_control',filter:['singleton',true],values:{daily_limit:1_000_000},response:{ok:true}},
  {body:{action:'model',kind:'image',credits:1,enabled:false},table:'studio_models',filter:['kind','image'],values:{credits:1,enabled:false},response:{ok:true}}
];
for(const t of requests){
  for(const failure of ['missing','mismatch-value','mismatch-identity','db-error']){
    outcome=failure;
    const start=writes.length;
    const result=await invoke(t.body);
    assert.ok(result.status>=400,`${t.body.action} must fail closed on ${failure}`);
    assert.equal(writes.length,start+1);
    assert.equal(result.data.ok,undefined);
    assert.equal(result.data.paused,undefined);
  }
  outcome='ack';
  for(let i=0;i<2;i++){
    const result=await invoke(t.body);
    assert.deepEqual(result,{status:200,data:t.response});
    assert.deepEqual(writes.at(-1),{table:t.table,values:t.values,filter:t.filter,
      columns:[t.filter[0],...Object.keys(t.values)].sort(),selected:true});
  }
}
const maxima={daily_limit:1_000_000,monthly_limit:25_000_000,fal_limit:25_000_000,
  daily_jobs:200,user_jobs:50,concurrent_jobs:8};
for(const [setting,max] of Object.entries(maxima)){
  for(const value of [0,max])assert.equal((await invoke({action:'limits',setting,value})).status,200);
  for(const value of [-1,max+1,1.5,'1',null,Number.MAX_SAFE_INTEGER+1]){
    const start=writes.length;
    assert.equal((await invoke({action:'limits',setting,value})).status,400);
    assert.equal(writes.length,start);
  }
}
for(const setting of ['constructor','__proto__','enabled','public_enabled',{},null]){
  const start=writes.length;
  assert.equal((await invoke({action:'limits',setting,value:0})).status,400);
  assert.equal(writes.length,start);
}
for(const bad of [{kind:'other'},{enabled:'false'},{credits:0},{credits:10001},{credits:1.1}]){
  const start=writes.length;
  assert.equal((await invoke({action:'model',kind:'image',enabled:false,credits:1,...bad})).status,400);
  assert.equal(writes.length,start);
}
for(const kind of ['image','video','animation']){
  assert.equal((await invoke({action:'model',kind,enabled:true,credits:10000})).status,200);
}
for(const user of [{id:'ordinary',app_metadata:{},user_metadata:{studio_admin:true}},
  {id:'ordinary',app_metadata:{studio_admin:'true'}},{id:'guest',is_anonymous:true,app_metadata:{studio_admin:true}}]){
  identity=user;
  const start=writes.length;
  for(const t of requests)assert.equal((await invoke(t.body)).status,403);
  assert.equal(writes.length,start);
}
const admin=await readFile(new URL('../earnly-studio-admin.js',import.meta.url),'utf8');
assert.equal(admin,await readFile(new URL('../www/earnly-studio-admin.js',import.meta.url),'utf8'));
assert.match(admin,/daily_limit:\{label:'Daily spending limit',dollars:true,max:1\}/);
console.log('PASS: Studio admin pause, limits and model updates require acknowledged matching rows; bounds and trusted authorization enforced (fixture only).');
