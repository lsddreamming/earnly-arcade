import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';
import {compileFunction} from 'node:vm';
import {createGuestAccountLinkHandler} from '../supabase/functions/earnly-studio-link/handler.mjs';

const projectUrl = 'https://zdwziebtbpuolusztede.supabase.co';
const guestToken = 'fixture.guest.proof';
const accountToken = 'fixture.account.proof';
const claims = {
  iss:projectUrl+'/auth/v1', aud:'authenticated', role:'authenticated',
  exp:Math.floor(Date.now()/1000)+300
};
const guest = {...claims, sub:randomUUID(), session_id:randomUUID(), is_anonymous:true};
const account = {...claims, sub:randomUUID(), session_id:randomUUID(), is_anonymous:false};
const verified = new Map([[guestToken,guest],[accountToken,account]]);
const verifications = [];
const records = [];
const lookups = [];
const signings = [];
let result = {data:true,error:null};
let library = {data:[],error:null};
const options = {
  projectUrl,
  enabled:true,
  async verify(token) {
    verifications.push(token);
    return verified.get(token);
  },
  async record(args) {
    records.push(args);
    return result;
  },
  async lookup(args) {
    lookups.push(args);
    return library;
  },
  async sign(path,seconds) {
    signings.push([path,seconds]);
    if (path === 'missing.jpg') throw Error();
    return 'https://fixture.invalid/signed';
  }
};
const request = ({
  token = accountToken, origin = 'https://earnlyarcade.com',
  body = {guestAccessToken:guestToken,confirm:true}, method = 'POST'
} = {}) => new Request('https://fixture.invalid/link',{
  method, headers:{origin,'content-type':'application/json',authorization:'Bearer '+token},
  body:method === 'POST' ? JSON.stringify(body) : undefined
});
const handler = createGuestAccountLinkHandler(options);
assert.equal((await createGuestAccountLinkHandler({...options,enabled:false})(request())).status,404);
assert.equal((await createGuestAccountLinkHandler({...options,projectUrl:'https://testing.invalid'})(request())).status,404);
assert.equal((await handler(request({origin:'https://elsewhere.invalid'}))).status,403);
assert.equal((await handler(request({method:'OPTIONS'}))).headers.get('access-control-allow-origin'),'https://earnlyarcade.com');
assert.equal((await handler(request({method:'DELETE'}))).status,405);
assert.equal((await handler(request({token:''}))).status,401);
assert.equal((await handler(request({body:{guestAccessToken:guestToken}}))).status,400);
assert.equal((await handler(request({body:{guestAccessToken:guestToken,confirm:true,extra:'x'.repeat(9000)}}))).status,400);
assert.deepEqual(verifications,[]);
assert.deepEqual(records,[]);

for (const proof of [
  undefined,
  {...account,is_anonymous:true},
  {...account,role:'service_role'},
  {...account,aud:'wrong'},
  {...account,iss:'https://testing.invalid/auth/v1'},
  {...account,session_id:undefined},
  {...account,exp:1}
]) {
  verified.set(accountToken,proof);
  assert.equal((await handler(request())).status,403);
}
verified.set(accountToken,account);
assert.equal((await handler(request({token:guestToken,body:{guestAccessToken:accountToken,confirm:true}}))).status,403);
assert.deepEqual(records,[]);

const linked = await handler(request({body:{guestAccessToken:guestToken,confirm:true,p_account:randomUUID()}}));
assert.equal(linked.status,200);
assert.equal(linked.headers.get('cache-control'),'no-store');
assert.deepEqual(await linked.json(),{linked:true,alreadyLinked:false});
assert.deepEqual(records,[{
  p_guest:guest.sub, p_guest_session:guest.session_id,
  p_account:account.sub, p_account_session:account.session_id
}]);
result = {data:false,error:null};
assert.deepEqual(await (await handler(request())).json(),{linked:true,alreadyLinked:true});
result = {data:null,error:{message:'STUDIO_LINK_ALREADY_USED'}};
assert.equal((await handler(request())).status,409);
result = {data:null,error:{code:'42501',message:'STUDIO_LINK_PILOT'}};
assert.equal((await handler(request())).status,403);
result = {data:null,error:{message:'internal fixture detail'}};
assert.deepEqual(await (await handler(request())).json(),{error:'Account linking is unavailable'});

const getImages = token => handler(request({method:'GET',token}));
assert.equal((await getImages(guestToken)).status,403);
const guestOffer = token => handler(new Request('https://fixture.invalid/link?mode=guest',{
  headers:{authorization:'Bearer '+token,origin:'https://earnlyarcade.com'}
}));
assert.deepEqual(await (await guestOffer(guestToken)).json(),{canLink:true});
assert.equal((await guestOffer(accountToken)).status,403);
assert.deepEqual(lookups,[]);
const image = {id:randomUUID(),title:'Guest image',prompt:'A nebula',ratio:'9:16',created_at:new Date().toISOString()};
library = {data:[
  {...image,private_path:'ready.jpg',expires_at:new Date(Date.now()+600_000).toISOString(),credits:7},
  {...image,private_path:'missing.jpg',expires_at:new Date(Date.now()+60_000).toISOString()},
  {...image,private_path:'expired.jpg',expires_at:new Date(Date.now()-1000).toISOString()}
],error:null};
const read = await getImages(accountToken);
assert.equal(read.status,200);
assert.equal(read.headers.get('cache-control'),'no-store');
assert.deepEqual(lookups,[{p_account:account.sub,p_account_session:account.session_id}]);
assert.deepEqual((await read.json()).images,library.data.slice(0,2).map(({private_path,credits,...row},index) => ({
  ...row,url:index === 0 ? 'https://fixture.invalid/signed' : null
})));
assert.deepEqual(signings.map(([path]) => path),['ready.jpg','missing.jpg']);
assert.equal(signings[0][1],120);
assert.ok(signings[1][1] > 0 && signings[1][1] <= 60);
library = {data:null,error:{message:'internal fixture detail'}};
assert.deepEqual(await (await getImages(accountToken)).json(),{error:'Linked images are unavailable'});

let edge;
const env = {SUPABASE_URL:projectUrl+'/', STUDIO_GUEST_LINK_ENABLED:'true'};
const runtime = {env:{get:name=>env[name] ?? name},serve:fn=>{edge = fn;}};
const source = await readFile(new URL('../supabase/functions/earnly-studio-link/index.ts',import.meta.url),'utf8');
const createClient = (url, key, clientOptions) => {
  assert.equal(url,projectUrl);
  assert.equal(clientOptions.auth.persistSession,false);
  if (key === 'SUPABASE_ANON_KEY') {
    return {auth:{getClaims:async token=>({data:{claims:await options.verify(token)}})}};
  }
  assert.equal(key,'SUPABASE_SERVICE_ROLE_KEY');
  return {
    rpc:async (name,values)=>{
      if (name === 'studio_link_guest_account') {
        assert.deepEqual(values,records[0]);
        return {data:true,error:null};
      }
      assert.equal(name,'studio_linked_guest_images');
      assert.deepEqual(values,lookups[0]);
      return {data:[{...image,private_path:'ready.jpg',expires_at:new Date(Date.now()+600_000).toISOString()}],error:null};
    },
    storage:{from(bucket) {
      assert.equal(bucket,'studio-private');
      return {async createSignedUrl(path,seconds) {
        assert.equal(path,'ready.jpg');
        assert.equal(seconds,120);
        return {data:{signedUrl:'https://fixture.invalid/signed'},error:null};
      }};
    }}
  };
};
const start = compileFunction(stripTypeScriptTypes(source.replace(/^import .*;\r?\n/gm,'')),
  ['Deno','createClient','createGuestAccountLinkHandler']);
start(runtime,createClient,createGuestAccountLinkHandler);
assert.equal((await edge(request())).status,200);
const edgeImages = await edge(request({method:'GET'}));
assert.equal(edgeImages.status,200);
assert.equal((await edgeImages.json()).images[0].url,'https://fixture.invalid/signed');
env.SUPABASE_URL = 'https://testing.invalid';
start(runtime,()=>{throw Error('Testing must not create clients');},createGuestAccountLinkHandler);
assert.equal((await edge(request())).status,404);
console.log('PASS guest-link handler checks both signed sessions and fails closed outside regular Studio.');
