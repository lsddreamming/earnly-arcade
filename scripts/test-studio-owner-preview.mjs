import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {ORIGIN,PROJECT,STORAGE_KEY,verifyOwner} from '../studio-owner-preview/auth.mjs';

const owner={id:'fixture-owner',is_anonymous:false,email_confirmed_at:'2026-01-01T00:00:00Z',app_metadata:{studio_admin:true}};
let value=JSON.stringify({access_token:'fixture-token',user:owner});
const storage={getItem(key){assert.equal(key,STORAGE_KEY);return value;}};
let calls=0, returned=owner;
const request=async (url,options)=>{
  assert.equal(url,PROJECT+'/auth/v1/user');assert.equal(options.method,'GET');
  assert.equal(options.headers.Authorization,'Bearer fixture-token');
  assert.equal(options.cache,'no-store');assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');
  calls++;return {ok:true,json:async()=>returned};
};
const verify=overrides=>verifyOwner({origin:ORIGIN,storage,request,...overrides});
assert.equal(await verify({origin:'https://other.example'}),'origin');assert.equal(calls,0);
value=null;assert.equal(await verify(),'sign-in');assert.equal(calls,0);
value='{broken';assert.equal(await verify(),'sign-in');assert.equal(calls,0);
value=JSON.stringify({access_token:'fixture-token',user:owner});
for(const user of [{...owner,app_metadata:{}},{...owner,is_anonymous:true},{...owner,email_confirmed_at:null},{...owner,app_metadata:{studio_admin:'true'}},{...owner,is_anonymous:undefined},null]){
  returned=user;assert.equal(await verify(),'denied');
}
returned=owner;assert.equal(await verify(),'owner');
assert.equal(await verify({request:async()=>({ok:false,status:401})}),'sign-in');
assert.equal(await verify({request:async()=>({ok:false,status:500})}),'unavailable');
assert.equal(await verify({request:async()=>{throw Error('fixture')}}),'unavailable');
assert.equal(await verify({request:async()=>({ok:true,json:async()=>{value=null;return owner;}})}),'sign-in');
const names=(await readdir('studio-owner-preview')).sort();
assert.deepEqual(names,['auth.mjs','index.html','preview.css','preview.js']);
const html=await readFile('studio-owner-preview/index.html','utf8');
assert.match(html,/<section id="studio" hidden/);assert.match(html,/noindex,nofollow,noarchive/);
assert.match(html,/form-action 'none'/);assert.match(html,/Generate — disabled/);
const script=await readFile('studio-owner-preview/preview.js','utf8');
assert.doesNotMatch(script,/\bfetch\s*\(|\.innerHTML\s*=|localStorage\.setItem|sessionStorage|\.rpc\(|functions\/v1/);
const pages=await readFile('.github/workflows/pages-after-qa.yml','utf8');
assert.match(pages,/install -m 644 studio-owner-preview\/\{index.html,preview.css,preview.js,auth.mjs\} _pages\/studio-owner-preview\//);
assert.match(pages,/test ! -e _pages\/www\/studio-owner-preview/);
const native=await readFile('scripts/build-native-web.mjs','utf8');
assert.match(native,/if \(!entry.isFile\(\)\) continue;/);
for(const file of ['index.html','games.html','www/index.html','www/games.html'])assert.doesNotMatch(await readFile(file,'utf8'),/studio-owner-preview/);
console.log('Owner web preview: verified read-only auth, denial, stale sessions and packaging boundaries.');
