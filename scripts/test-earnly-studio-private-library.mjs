import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';
import {compileFunction} from 'node:vm';
import {guestAccountLinkAvailable} from '../supabase/functions/earnly-studio-link/handler.mjs';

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
let pilot = true;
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
        return ok({credits:1,pilot});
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
const project = 'https://zdwziebtbpuolusztede.supabase.co';
const env = {SUPABASE_URL:project,STUDIO_GUEST_LINK_ENABLED:'true'};
const runtime = {env:{get: name => env[name] || ''},serve: fn => { handle = fn; }};
const source = await readFile(new URL('../supabase/functions/earnly-studio/index.ts',import.meta.url),'utf8');
const start = compileFunction(stripTypeScriptTypes(source.replace(/^import .*;\r?\n/gm,'')),
  ['Deno','createClient','guestAccountLinkAvailable']);
start(runtime,() => db,guestAccountLinkAvailable);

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
assert.equal(data.linkedGuestLibrary,undefined);
assert.deepEqual(data.jobs.map(({id,url}) => [id,url]),[
  ['owner-ready','https://fixture.invalid/view/owner.jpg'],
  ['owner-missing',null],
  ['owner-review',null]
]);
assert.ok(data.jobs.every(job => !Object.hasOwn(job,'private_path')));
assert.deepEqual(signed,['owner.jpg','missing.jpg']);

pilot = false;
assert.equal((await (await library()).json()).linkedGuestLibrary,true);
identity = {id:'owner'};
assert.equal((await (await library()).json()).linkedGuestLibrary,undefined);
identity = {id:'owner',is_anonymous:false};
env.SUPABASE_URL = 'https://testing.invalid';
start(runtime,() => db,guestAccountLinkAvailable);
assert.equal((await (await library()).json()).linkedGuestLibrary,undefined);
env.SUPABASE_URL = project;
env.STUDIO_GUEST_LINK_ENABLED = 'false';
start(runtime,() => db,guestAccountLinkAvailable);
assert.equal((await (await library()).json()).linkedGuestLibrary,undefined);

signed.length = 0;
identity = {id:'guest',is_anonymous:true};
assert.equal((await library()).status,403);
identity = null;
assert.equal((await library()).status,401);
assert.deepEqual(signed,[]);
console.log('PASS Studio library keeps accessible private previews when a single media object cannot be signed');
