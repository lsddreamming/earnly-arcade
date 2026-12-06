import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';
import {compileFunction} from 'node:vm';

async function serveFixture(name, client) {
  const path = new URL('../supabase/functions/' + name + '/index.ts',import.meta.url);
  const source = (await readFile(path,'utf8')).replace(/^\s*import .*?;\r?\n/gm,'');
  let handler;
  compileFunction(stripTypeScriptTypes(source),['Deno','createClient'])({
    env:{get:()=> 'fixture'},
    serve:fn=>{handler=fn;}
  },()=>client);
  return handler;
}

let user;
const effects = [];
const client = {
  auth:{
    getUser:async()=>({data:{user},error:null}),
    admin:{deleteUser:async id=>{effects.push(['delete',id]);return {error:null};}}
  },
  from(table) {
    if (table === 'profiles') return {
      select(){return this;},ilike(){return this;},limit(){return this;},
      maybeSingle:async()=>({data:{user_id:'target',username:'FixtureTarget'},error:null})
    };
    if (table === 'leaderboard_reports') return {
      insert:async row=>{effects.push(['report',row.reporter_user_id]);return {error:null};}
    };
    throw Error('Unexpected fixture table');
  },
  rpc(){throw Error('Unexpected fixture RPC');}
};
const request = body => new Request('https://fixture.invalid',{
  method:'POST',headers:{authorization:'Bearer fixture'},body
});
const handlers = Object.fromEntries(await Promise.all(
  ['leaderboard-report','claim-coin-reward','delete-account'].map(async name=>[name,await serveFixture(name,client)])
));
for (const claim of [true, undefined, 'false']) {
  user = {id:'fixture',is_anonymous:claim};
  for (const [name,handler] of Object.entries(handlers)) {
    const req = request(name === 'delete-account' ? '{"confirm":true}' : 'body should stay unread');
    assert.equal((await handler(req)).status,403,name);
    assert.equal(req.bodyUsed,name === 'delete-account',name);
  }
}
assert.deepEqual(effects,[]);
user = null;
for (const handler of Object.values(handlers)) assert.equal((await handler(request('{"confirm":true}'))).status,401);
user = {id:'fixture',is_anonymous:false};
assert.equal((await handlers['leaderboard-report'](request('{"username":"FixtureTarget"}'))).status,200);
assert.equal((await handlers['delete-account'](request('{}'))).status,400);
assert.equal((await handlers['delete-account'](request('{"confirm":true}'))).status,200);
const invalidClaim = await handlers['claim-coin-reward'](request('{}'));
assert.equal(invalidClaim.status,400);
assert.deepEqual(await invalidClaim.json(),{error:'Invalid reward event'});
assert.deepEqual(effects,[['report','fixture'],['delete','fixture']]);
const retired = await serveFixture('apple-review-provision',null);
assert.equal((await retired(request('{}'))).status,410);

console.log('PASS legacy account gates preserve permanent account paths and retired provisioning.');
