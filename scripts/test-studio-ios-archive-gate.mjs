import assert from 'node:assert/strict';
import {generateKeyPairSync,verify} from 'node:crypto';
import {ascToken,buildNumber,checkApple,checkGitHub,allPages,client,qaNames} from './studio-ios-archive-gate.mjs';

assert.equal(buildNumber('1234'),1234);
for(const v of ['', '0', '01', '1.2', '10000', '1;touch x', undefined]) assert.throws(()=>buildNumber(v));
const {privateKey,publicKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const token=ascToken({ASC_KEY_ID:'fixture',ASC_ISSUER:'fixture',
  ASC_PRIVATE_KEY:privateKey.export({format:'pem',type:'pkcs8'})},1000);
const [h,p,s]=token.split('.');
assert.equal(JSON.parse(Buffer.from(p,'base64url')).exp,1300);
assert.ok(verify('sha256',Buffer.from(h+'.'+p),{key:publicKey,dsaEncoding:'ieee-p1363'},Buffer.from(s,'base64url')));
assert.throws(()=>ascToken({}));
const cleanPem=privateKey.export({format:'pem',type:'pkcs8'});
const mobilePem=' \ufeff'+cleanPem.replace(/\n/g,' \r\n\t')+' ';
const mobileToken=ascToken({ASC_KEY_ID:' fixture ',ASC_ISSUER:' fixture ',ASC_PRIVATE_KEY:mobilePem},1000);
const [mh,mp,ms]=mobileToken.split('.');
assert.deepEqual([mh,mp],[h,p]);
assert.ok(verify('sha256',Buffer.from(mh+'.'+mp),{key:publicKey,dsaEncoding:'ieee-p1363'},Buffer.from(ms,'base64url')));
for(const [pem,error] of [
  ['fixture',/complete PKCS#8 PEM/],
  [cleanPem.replace('-----END PRIVATE KEY-----',''),/complete PKCS#8 PEM/],
  ['-----BEGIN PRIVATE KEY-----\nAAAA=\n-----END PRIVATE KEY-----',/PEM body invalid/],
  ['-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----',/could not be parsed/],
]) assert.throws(()=>ascToken({ASC_KEY_ID:'fixture',ASC_ISSUER:'fixture',ASC_PRIVATE_KEY:pem}),error);
const wrongCurve=generateKeyPairSync('ec',{namedCurve:'secp384r1'}).privateKey.export({format:'pem',type:'pkcs8'});
assert.throws(()=>ascToken({ASC_KEY_ID:'fixture',ASC_ISSUER:'fixture',ASC_PRIVATE_KEY:wrongCurve}),/key type invalid/);

const item=(id,attributes)=>({id,attributes});
const group=(id,name,attrs={})=>item(id,{name,isInternalGroup:true,hasAccessToAllBuilds:false,publicLinkEnabled:false,...attrs});
const preview=group('g','Earnly Studio Owner Preview');
const ordinary=group('ordinary','Early Internal Testers - Manual');
const fixture={
  '/v1/apps':[item('app',{bundleId:'com.earnly.arcade'})],
  '/v1/apps/app/builds':[item('b',{version:'1230'})],
  '/v1/apps/app/buildUploads':[item('u',{cfBundleVersion:'1231'})],
  '/v1/users':[item('owner',{roles:['ACCOUNT_HOLDER'],username:'test@example.invalid'})],
  '/v1/apps/app/betaGroups':[preview],
  '/v1/betaGroups/g/betaTesters':[item('tester',{email:'test@example.invalid'})],
};
const apple=(changes={})=>async route=>{
  const data={...fixture,...changes}[new URL(route,'https://api.appstoreconnect.apple.com').pathname];
  assert.ok(data);
  return {data,links:{self:route,next:null}};
};
const phases=[];
assert.deepEqual(await checkApple(apple(),'1232','TEST@example.invalid',p=>phases.push(p)),{buildNumber:1232});
assert.deepEqual(phases,['Apple build number','Apple app lookup','Apple build history','Apple upload history','Apple build collision','Apple account holder','Apple group distribution','Apple internal tester membership']);
let blockedPhase;
await assert.rejects(checkApple(async route=>{
  if(route.startsWith('/v1/users')) throw new Error('test failure');
  return apple()(route);
},'1232','TEST@example.invalid',p=>{blockedPhase=p;}),/test failure/);
assert.equal(blockedPhase,'Apple account holder');
await assert.rejects(checkApple(apple(),'1231'),/Build number/);
await assert.rejects(checkApple(apple(),'1232','other@example.invalid'),/owner identity/);
await assert.rejects(checkApple(apple({'/v1/apps/app/betaGroups':[item('g',{isInternalGroup:true,hasAccessToAllBuilds:true})]}),'1232'),/automatic distribution/);
await assert.rejects(checkApple(apple({'/v1/betaGroups/g/betaTesters':[item('x',{email:'other@example.invalid'})]}),'1232'),/owner-only/);
const betaGroups='/v1/apps/app/betaGroups';
const ordinaryTesters='/v1/betaGroups/ordinary/betaTesters';
const ownerTester=[item('ordinary-owner',{email:'test@example.invalid'})];
const both={ [betaGroups]:[preview,ordinary], [ordinaryTesters]:ownerTester };
assert.deepEqual(await checkApple(apple(both),'1232','TEST@example.invalid'),{buildNumber:1232});
for(const [groups,error] of [
  [[ordinary],/designated Studio preview/],
  [[preview,group('duplicate','Earnly Studio Owner Preview')],/designated Studio preview/],
  [[preview,ordinary,group('duplicate','Early Internal Testers - Manual')],/Unexpected or duplicate/],
  [[preview,group('unexpected','Unapproved internal group')],/Unexpected or duplicate/],
  [[preview,group('nameless',undefined)],/Incomplete internal group names/],
  [[preview,group('ordinary','Early Internal Testers - Manual',{hasAccessToAllBuilds:true})],/automatic distribution/],
  [[group('g','Earnly Studio Owner Preview',{publicLinkEnabled:true}),ordinary],/public link/],
  [[preview,group('ordinary','Early Internal Testers - Manual',{publicLinkEnabled:'false'})],/public link/],
  [[preview,group('ordinary','Early Internal Testers - Manual',{publicLinkEnabled:0})],/public link/],
  [[preview,group('ordinary','Early Internal Testers - Manual',{publicLinkEnabled:undefined,publicLink:'https://example.invalid'})],/public link/],
  [[preview,group('ordinary','Early Internal Testers - Manual',{publicLinkEnabled:null,publicLinkId:'unexpected'})],/public link/],
  [[preview,group('ordinary','Early Internal Testers - Manual',{publicLinkEnabled:false,publicLink:'https://example.invalid'})],/public link/],
  [[preview,group('ordinary','Early Internal Testers - Manual',{publicLinkEnabled:false,publicLinkId:'unexpected'})],/public link/],
  [[preview,group('ordinary','Early Internal Testers - Manual',{isInternalGroup:undefined,publicLinkEnabled:undefined})],/Incomplete group visibility/],
]) await assert.rejects(checkApple(apple({...both,[betaGroups]:groups}),'1232'),error);
for(const attrs of [{publicLinkEnabled:undefined},{publicLinkEnabled:null,publicLink:null,publicLinkId:null}]) {
  const noLink={...both,[betaGroups]:[group('g','Earnly Studio Owner Preview',attrs),group('ordinary','Early Internal Testers - Manual',attrs)]};
  assert.deepEqual(await checkApple(async route=>{
    const url=new URL(route,'https://api.appstoreconnect.apple.com');
    if(url.pathname===betaGroups) {
      const requested=url.searchParams.get('fields[betaGroups]').split(',');
      for(const field of ['isInternalGroup','publicLinkEnabled','publicLink','publicLinkId']) assert.ok(requested.includes(field));
    }
    return apple(noLink)(route);
  },'1232','TEST@example.invalid'),{buildNumber:1232});
  await assert.rejects(checkApple(apple({...noLink,[ordinaryTesters]:[]}),'1232'),/owner-only/);
}
for(const testers of [[],[item('other',{email:'other@example.invalid'})],[...ownerTester,item('other',{email:'other@example.invalid'})]]) {
  await assert.rejects(checkApple(apple({...both,[ordinaryTesters]:testers}),'1232'),/owner-only/);
}
assert.deepEqual(await checkApple(apple({...both,[betaGroups]:[preview,ordinary,item('external',{name:'External',isInternalGroup:false,publicLinkEnabled:true})]}),'1232'),{buildNumber:1232});
await assert.rejects(checkApple(apple({'/v1/apps/app/buildUploads':[item('u',{})]}),'1232'),/Unrecognized/);
await assert.rejects(allPages(async route=>({data:[],links:{self:route,next:route}}),'/same'),/Repeated/);
await assert.rejects(allPages(async()=>({data:[item('x',{})]}),'/incomplete'),/Incomplete/);
await assert.rejects(allPages(async route=>({data:[item('x',{})],links:{self:route,next:null},meta:{paging:{total:2}}}),'/truncated'),/Incomplete/);
let requestCount=0;
const transport=async()=>{requestCount++;return {ok:true,json:async()=>({})}};
const get=client('https://api.appstoreconnect.apple.com','fixture',transport);
await assert.rejects(get('https://example.invalid'),/Unexpected/);
assert.equal(requestCount,0);
await get('/v1/apps'); assert.equal(requestCount,1);
const origin='https://api.appstoreconnect.apple.com';
await assert.rejects(client(origin,'fixture',async()=>{throw new Error('DO NOT LOG');})('/v1/apps'),/Read-only API connection failed/);
await assert.rejects(client(origin,'fixture',async()=>({ok:false,status:403}))('/v1/apps'),/HTTP 403/);
await assert.rejects(client(origin,'fixture',async()=>({ok:true,json:async()=>{throw new Error('DO NOT LOG');}}))('/v1/apps'),/Read-only API response was not valid JSON/);

const sha='a'.repeat(40);
const gh=(change={})=>async route=>{
  if(route.endsWith('/branches/main')) return {commit:{sha:change.branch??sha}};
  if(route.includes('/actions/runs?')) {
    const workflow_runs=qaNames.map((name,index)=>({id:index+1,name,head_sha:sha,head_branch:'main',event:'push',status:'completed',conclusion:change.bad===name?'failure':'success'}));
    return {total_count:workflow_runs.length,workflow_runs};
  }
  if(/\/actions\/runs\/\d+\/jobs\?/.test(route)) {
    const index=Number(route.match(/\/runs\/(\d+)\/jobs/)[1])-1;
    const jobs=Array.from({length:[5,2,3,2,2,2,2,2][index]},(_,j)=>({name:index===1?['sandbox-device-compile','internal-same-app-device-compile'][j]:'fixture',status:'completed',conclusion:change.skipped?'skipped':'success'}));
    return {jobs,total_count:jobs.length};
  }
  if(route.includes('/ios-v1-14-testflight.yml/runs?')) return {total_count:change.active??0};
  throw new Error('unexpected route');
};
await checkGitHub(gh(),sha);
await assert.rejects(checkGitHub(gh({branch:'b'.repeat(40)}),sha),/exact main/);
await assert.rejects(checkGitHub(gh({bad:qaNames[0]}),sha),/QA incomplete/);
await assert.rejects(checkGitHub(gh({active:1}),sha),/release workflow active/);
await assert.rejects(checkGitHub(gh({skipped:true}),sha),/jobs incomplete/);
console.log('PASS: read-only exact-main, ASC identity, pagination, collision, group and failure gates.');
