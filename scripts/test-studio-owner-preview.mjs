import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {isPrivatePreviewAsset} from './private-preview-assets.mjs';
import {ORIGIN,PROJECT,STORAGE_KEY,verifyOwner,verifyReviewAccess} from '../studio-owner-preview/auth.mjs';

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
// Owner-triggered moderator check must authenticate first and use only the fixed
// non-mutating admin read, not library (which may create an account).
const fixtureBody={config:{enabled:false,public_enabled:false,community_enabled:false,quote_expires:null},models:[],totals:{},jobs:[]};
let reviewCalls=[],reply=fixtureBody,edgeStatus=200;
value=JSON.stringify({access_token:'fixture-token',user:owner});
returned=owner;
const reviewRequest=async(url,options)=>{
  reviewCalls.push([url,options.method]);
  assert.equal(options.headers.Authorization,'Bearer fixture-token');
  assert.equal(options.credentials,'omit');assert.equal(options.cache,'no-store');assert.equal(options.redirect,'error');
  if(url===PROJECT+'/auth/v1/user') {
    assert.equal(options.method,'GET');return {ok:true,json:async()=>returned};
  }
  assert.equal(url,PROJECT+'/functions/v1/earnly-studio');assert.equal(options.method,'POST');
  assert.deepEqual(JSON.parse(options.body),{action:'admin'});
  return {ok:edgeStatus===200,status:edgeStatus,json:async()=>reply};
};
const review=overrides=>verifyReviewAccess({origin:ORIGIN,storage,request:reviewRequest,...overrides});
assert.equal(await review(),'verified');
assert.deepEqual(reviewCalls,[[PROJECT+'/auth/v1/user','GET'],[PROJECT+'/functions/v1/earnly-studio','POST']]);
reviewCalls=[];returned={...owner,app_metadata:{}};assert.equal(await review(),'denied');assert.equal(reviewCalls.length,1);
returned=owner;reviewCalls=[];assert.equal(await review({origin:'https://other.example'}),'origin');assert.equal(reviewCalls.length,0);
for(const config of [{enabled:true},{public_enabled:true},{community_enabled:true},{quote_expires:'2030-01-01'},{}]){
  reply={...fixtureBody,config};assert.equal(await review(),'gates-unverified');
}
reply={...fixtureBody,jobs:[{prompt:'sensitive fixture',url:'https://example.invalid/private'}]};
assert.equal(await review(),'queue-present');
for(const body of [null,{}, {...fixtureBody,jobs:null},{...fixtureBody,models:null},{...fixtureBody,totals:[]}]){
  reply=body;assert.equal(await review(),'unavailable');
}
reply=fixtureBody;
for(const [status,expected] of [[401,'sign-in'],[403,'denied'],[500,'unavailable']]){
  edgeStatus=status;assert.equal(await review(),expected);
}
edgeStatus=200;
assert.equal(await review({request:async(url,options)=>{const res=await reviewRequest(url,options);if(url.endsWith('/earnly-studio'))value=null;return res;}}),'sign-in');
value=JSON.stringify({access_token:'fixture-token',user:owner});
const abort=new AbortController();abort.abort();reviewCalls=[];assert.equal(await review({signal:abort.signal}),'sign-in');assert.equal(reviewCalls.length,1);
const names=(await readdir('studio-owner-preview')).sort();
assert.deepEqual(names,['auth.mjs','index.html','preview.css','preview.js']);
const html=await readFile('studio-owner-preview/index.html','utf8');
assert.match(html,/<section id="studio" hidden/);assert.match(html,/noindex,nofollow,noarchive/);
assert.match(html,/form-action 'none'/);assert.match(html,/Generate — disabled/);assert.match(html,/Check moderator access/);
const script=await readFile('studio-owner-preview/preview.js','utf8');
assert.doesNotMatch(script,/\bfetch\s*\(|\.innerHTML\s*=|localStorage\.setItem|sessionStorage|\.rpc\(|functions\/v1/);
const pages=await readFile('.github/workflows/pages-after-qa.yml','utf8');
assert.match(pages,/install -m 644 studio-owner-preview\/\{index.html,preview.css,preview.js,auth.mjs\} _pages\/studio-owner-preview\//);
assert.match(pages,/test ! -e _pages\/www\/studio-owner-preview/);
// Every Studio file removed from the root or native web mirror must also be
// explicitly checked for a 404/410 on both deployed origins. Keep the check
// scoped to the retired-list declaration, not unrelated workflow comments.
const retiredStart=pages.indexOf('retired = [prefix + name');
const retiredEnd=pages.indexOf('for host in hosts:',retiredStart);
assert.ok(retiredStart>=0&&retiredEnd>retiredStart,'Missing live retired asset list');
const retired=pages.slice(retiredStart,retiredEnd);
for(const dir of ['.','www']) {
  for(const entry of await readdir(dir,{withFileTypes:true})) {
    if(entry.isFile()&&/^(?:earnly-studio[.-]|studio-)/.test(entry.name)&&isPrivatePreviewAsset(entry.name)) {
      assert.ok(retired.includes("'" + entry.name + "'"),'Missing live private Studio asset check: '+dir+'/'+entry.name);
    }
  }
}
const native=await readFile('scripts/build-native-web.mjs','utf8');
assert.match(native,/if \(!entry.isFile\(\)\) continue;/);
for(const file of ['index.html','games.html','www/index.html','www/games.html'])assert.doesNotMatch(await readFile(file,'utf8'),/studio-owner-preview/);
console.log('Owner web preview: verified read-only auth, denial, stale sessions and packaging boundaries.');
