import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';
import vm from 'node:vm';

const file = new URL('../supabase/functions/leaderboard/index.ts', import.meta.url);
const source = stripTypeScriptTypes((await readFile(file, 'utf8')).replace(/^import .*;$/m, ''));
const calls = [];
let user;
let handle;
const empty = {data:[],error:null};
const client = {
  auth:{getUser:async () => ({data:{user},error:null})},
  from(table) {
    calls.push(table);
    return {
      select() { return this; },
      eq() { return this; },
      gte() { return this; },
      order() { return this; },
      limit:async () => empty,
      then(resolve) { return Promise.resolve(empty).then(resolve); },
      maybeSingle:async () => ({
        data:table === 'profiles' ? {username:'ExistingPlayer',avatar_key:'gamepad'} : null,
        error:null
      }),
      async upsert(row) {
        calls.push(row);
        return {error:null};
      },
      gt:async () => ({count:0,error:null})
    };
  }
};
vm.runInNewContext(source, {
  createClient:() => client,
  Deno:{env:{get:() => 'fixture'},serve:handler => { handle = handler; }},
  Request,Response,console
});
const request = (action, game = 'tapRush', auth = true) => handle(new Request('https://fixture.invalid/leaderboard',{
  method:'POST',
  headers:auth ? {Authorization:'Bearer fixture'} : {},
  body:JSON.stringify({action,game,score:18})
}));

assert.equal((await request('submit','tapRush',false)).status,401);
assert.equal((await request('submit')).status,401);
for (const claims of [
  {is_anonymous:true,user_metadata:{is_anonymous:false}},
  {},
  {is_anonymous:'false'}
]) {
  user = {id:'fixture-account',...claims};
  assert.equal((await request('submit')).status,403);
}
assert.deepEqual(calls, []);

const list = await request('list','tapRush',false);
assert.equal(list.status,200);
assert.deepEqual((await list.json()).entries,[]);

user = {id:'fixture-account',is_anonymous:false};
const neon = await request('submit','neonSlice');
assert.equal(neon.status,409);
assert.equal((await neon.json()).code,'VERIFIED_RUN_REQUIRED');
const saved = await request('submit');
assert.equal(saved.status,200);
assert.equal((await saved.json()).score,18);
const writes = calls.filter(call => typeof call === 'object');
assert.equal(writes.length,1);
assert.equal(writes[0].user_id,'fixture-account');
assert.equal(writes[0].game,'tapRush');

console.log('PASS public leaderboard reads and permanent-account submissions work while guest submissions stop before database access.');
