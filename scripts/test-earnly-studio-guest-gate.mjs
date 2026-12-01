import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';
import {compileFunction} from 'node:vm';
import {guestAccountLinkAvailable} from '../supabase/functions/earnly-studio-link/handler.mjs';

const path = new URL('../supabase/functions/earnly-studio/index.ts', import.meta.url);
const source = await readFile(path, 'utf8');
let handle;
let identity;
const db = {
  auth: { getUser: async () => ({data: {user: identity}, error: null}) },
  from: () => { throw new Error('Unexpected table access'); },
  rpc: () => { throw new Error('Unexpected RPC'); }
};
const runtime = {env: {get: () => ''}, serve: fn => { handle = fn; }};
const sourceWithoutImports = source.replace(/^import .*;\r?\n/gm, '');
compileFunction(stripTypeScriptTypes(sourceWithoutImports), ['Deno', 'createClient','guestAccountLinkAvailable'])(
  runtime, () => db, guestAccountLinkAvailable
);

const request = body => new Request('https://fixture.invalid/studio', {
  method: 'POST',
  headers: {authorization: 'Bearer fixture-token'},
  body
});

identity = {id: 'guest-fixture', is_anonymous: true, app_metadata: {studio_admin: true}};
for (const action of ['library', 'generate', 'ad_ticket', 'admin', 'room_art', 'community']) {
  const req = request(JSON.stringify({action}));
  const res = await handle(req);
  assert.equal(res.status, 403, action);
  assert.deepEqual(await res.json(), {error: 'Guest creation is not available yet'}, action);
  assert.equal(req.bodyUsed, false, action);
}
identity = {id: 'account-fixture', is_anonymous: false};
const accountRequest = request('malformed JSON');
assert.equal((await handle(accountRequest)).status, 400);
assert.equal(accountRequest.bodyUsed, true);
identity = null;
assert.equal((await handle(request('{}'))).status, 401);

console.log('PASS Studio guest gate before the library, generation, reward and administration handlers');
