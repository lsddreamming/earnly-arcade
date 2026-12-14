import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';
import {test} from 'node:test';
import {compileFunction} from 'node:vm';
import {guestAccountLinkAvailable} from '../supabase/functions/earnly-studio-link/handler.mjs';

test('Studio returns only the visible owner job state in the status response', async () => {
  const source = await readFile(new URL('../supabase/functions/earnly-studio/index.ts', import.meta.url), 'utf8');
  const id = '10000000-0000-4000-8000-000000000001';
  let user = {id:'owner'};
  let record = {id, user_id:'owner', hidden:false, state:'ready', private_path:'fixture/private.png'};
  let queried = 0;
  let handler;
  const db = {
    auth: {getUser: async () => ({data:{user}})},
    from(table) {
      assert.equal(table, 'studio_jobs');
      queried += 1;
      const filters = [];
      const query = {
        select(columns) { assert.equal(columns, 'state,private_path'); return query; },
        eq(key, value) { filters.push([key,value]); return query; },
        async maybeSingle() {
          assert.deepEqual(filters.map(([key]) => key), ['id','user_id','hidden']);
          return {data:filters.every(([key,value]) => record[key] === value) ? record : null};
        }
      };
      return query;
    }
  };
  const runtime = {env:{get:() => ''}, serve:fn => { handler = fn; }};
  compileFunction(stripTypeScriptTypes(source.replace(/^import .*;\r?\n/gm, '')),
    ['Deno','createClient','guestAccountLinkAvailable'])(runtime, () => db, guestAccountLinkAvailable);
  const request = () => handler(new Request('https://fixture.invalid/studio', {
    method:'POST', headers:{authorization:'Bearer fixture'}, body:JSON.stringify({action:'job_status',id})
  }));
  assert.deepEqual(await (await request()).json(), {state:'ready'});
  record = {...record, private_path:null};
  assert.deepEqual(await (await request()).json(), {state:'missing'});
  record = {...record, state:'output_review'};
  assert.deepEqual(await (await request()).json(), {state:'pending'});
  record = {...record, state:'failed'};
  assert.deepEqual(await (await request()).json(), {state:'failed'});
  record = {...record, hidden:true};
  assert.deepEqual(await (await request()).json(), {state:'missing'});
  record = {...record, hidden:false};
  user = {id:'another-user'};
  assert.deepEqual(await (await request()).json(), {state:'missing'});
  user = {id:'owner', is_anonymous:true};
  assert.equal((await request()).status, 403);
  assert.equal(queried, 6);
});
