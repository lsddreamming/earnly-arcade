import assert from 'node:assert/strict';
import {generateKeyPairSync,verify} from 'node:crypto';
import {checkPriorAttempts,checkPublication,ascToken,buildNumber,checkApple,checkGitHub,checkDeliveryPreflight,allPages,client,qaNames} from './realms-ios-archive-gate.mjs';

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
    const jobs=Array.from({length:[5,2,3,2,2,2,2,2,1][index]},(_,j)=>({name:index===1?['sandbox-device-compile','internal-same-app-device-compile'][j]:(index===8?'prepare-preview':'fixture'),steps:[{name:'Test activity and movement, sync Mira and compile without signing',conclusion:'success'}],status:'completed',conclusion:change.skipped?'skipped':'success'}));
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
// Distinct fixed version/build, complete historical version evidence, and
// final concurrent workflow check for replacement owner-only delivery.
const trainRoute='/v1/apps/app/preReleaseVersions',storeRoute='/v1/apps/app/appStoreVersions';
const uploadRoute='/v1/apps/app/buildUploads';
const deliveryFixture={...both,
  '/v1/apps/app/builds':[item('mira',{version:'1310'})],
  [trainRoute]:[item('train',{version:'1.14',platform:'IOS'}),item('studioTrain',{version:'1.14.1',platform:'IOS'})],
  [storeRoute]:[item('store',{versionString:'1.13',platform:'IOS'})],
  [uploadRoute]:[item('miraUpload',{cfBundleShortVersionString:'1.14.3',cfBundleVersion:'1310',platform:'IOS'}),
    item('u',{cfBundleShortVersionString:'1.14',cfBundleVersion:'1231',platform:'IOS'}),item('studioUpload',{cfBundleShortVersionString:'1.14.1',cfBundleVersion:'1300',platform:'IOS'})]};
const owner='test@example.invalid';
assert.deepEqual(await checkApple(apple(deliveryFixture),'1311',owner,()=>{},true),{buildNumber:1311});
for(const [number,mail,changes,err] of [
  ['1205',owner,{},/Fixed delivery/],
  ['1300',owner,{},/Fixed delivery/],
  ['1310',owner,{},/Fixed delivery/],
  ['1311',owner,{'/v1/apps/app/builds':[]},/Prior Mira delivery/],
  ['1311',owner,{[uploadRoute]:[]},/Prior Mira delivery/],
  ['1311','',{},/Fixed delivery/],
  ['1311',owner,{[trainRoute]:[item('t',{version:'1.14.4',platform:'IOS'})]},/already exists/],
  ['1311',owner,{[storeRoute]:[item('s',{versionString:'1.14.04',platform:'IOS'})]},/already exists/],
  ['1311',owner,{[uploadRoute]:[item('u',{cfBundleShortVersionString:'1.14.4',cfBundleVersion:'1231',platform:'IOS'})]},/already exists/],
  ['1311',owner,{[uploadRoute]:[item('u',{cfBundleVersion:'1231',platform:'IOS'})]},/Complete marketing-version/],
  ['1311',owner,{[uploadRoute]:[item('u',{cfBundleShortVersionString:'1.14',cfBundleVersion:'1311',platform:'IOS'})]},/Build number/],
]) await assert.rejects(checkApple(apple({...deliveryFixture,...changes}),number,mail,()=>{},true),err);
const ownRun={id:99,name:'Earnly Realms owner-only TestFlight delivery',path:'.github/workflows/realms-ios-internal-delivery.yml'};
const competingRun={id:100,name:'Earnly 1.15 archive prep',path:'.github/workflows/ios-v1-15.yml'};
const activeGitHub=(runs,total=runs.length,mutate=(p)=>p,scoped=null)=>async route=>{
  if(route.includes('/actions/runs?')&&route.includes('status=')) {
    const params=new URLSearchParams(route.split('?')[1]);
    const page=Number(params.get('page'));
    assert.equal(params.get('per_page'),'100');
    assert.ok(Number.isSafeInteger(page)&&page>=1);
    // The current job is in_progress; the other active statuses are empty.
    if(params.get('status')!=='in_progress') return {total_count:0,workflow_runs:[]};
    return mutate({total_count:total,workflow_runs:runs.slice((page-1)*100,page*100)},page);
  }
  if(scoped&&route.includes('/actions/workflows?')) return scoped.catalog(route);
  if(scoped&&/\/actions\/workflows\/\d+\/runs\?/.test(route)) return scoped.runs(route);
  if(route.includes('/actions/workflows?')) return {total_count:1,workflows:[]};
  return gh()(route);
};
await checkGitHub(activeGitHub([ownRun]),sha,'99');
await assert.rejects(checkGitHub(activeGitHub([ownRun,competingRun]),sha,'99'),/Competing archive/);
await assert.rejects(checkGitHub(activeGitHub([ownRun],2),sha,'99'),/Incomplete workflow catalog page/);
const otherRuns=Array.from({length:100},(_,i)=>({id:1000+i,name:'Background QA',path:'.github/workflows/background-qa.yml'}));
const fullRunSet=[ownRun,...otherRuns];
await checkGitHub(activeGitHub(fullRunSet),sha,'99');
await assert.rejects(checkGitHub(activeGitHub([ownRun,...otherRuns.slice(0,99),competingRun]),sha,'99'),/Competing archive/);
await assert.rejects(checkGitHub(activeGitHub(fullRunSet,101,(p,page)=>page===2?{...p,total_count:102}:p),sha,'99'),/Incomplete concurrent/);
await assert.rejects(checkGitHub(activeGitHub(fullRunSet,101,(p,page)=>page===2?{...p,workflow_runs:[ownRun]}:p),sha,'99'),/repeated active workflow identity/);
await assert.rejects(checkGitHub(activeGitHub(fullRunSet,101,(p,page)=>page===2?{...p,workflow_runs:[]}:p),sha,'99'),/Incomplete concurrent/);
await assert.rejects(checkGitHub(activeGitHub(fullRunSet,1000),sha,'99'),/Incomplete concurrent/);
await assert.rejects(checkGitHub(activeGitHub(fullRunSet,-1),sha,'99'),/Incomplete concurrent.*total invalid/);
await assert.rejects(checkGitHub(activeGitHub([ownRun,{id:3,name:'',path:'.github/workflows/qa.yml'}]),sha,'99'),/active workflow identity/);
// Real repository status discrepancy: total 62, one returned run. A
// separately complete catalog and workflow-specific status pages are required.
const catalogRows=[
  {id:201,name:'Normal release',path:'.github/workflows/ios-v1-14-testflight.yml'},
  {id:202,name:'Studio TestFlight delivery',path:'.github/workflows/studio-ios-internal-delivery.yml'},
  {id:203,name:'Studio archive',path:'.github/workflows/studio-ios-internal-archive.yml'},
  {id:204,name:ownRun.name,path:ownRun.path},
  ...Array.from({length:97},(_,i)=>({id:300+i,name:'Background QA',path:'.github/workflows/background-'+i+'.yml'})),
];
const scopedOwn={...ownRun,workflow_id:204,status:'in_progress'};
const scopedCompetitor={...competingRun,path:catalogRows[1].path,workflow_id:202,status:'in_progress'};
function scopedFixture({catalog=catalogRows,byId={[204]:[scopedOwn]},alterCatalog=p=>p,alterRuns=p=>p,status='in_progress'}={}) {
  let catalogCalls=0;
  return {
    catalog:route=>{
      const params=new URLSearchParams(route.split('?')[1]),page=Number(params.get('page'));
      assert.equal(params.get('per_page'),'100');
      return alterCatalog({total_count:catalog.length,workflows:catalog.slice((page-1)*100,page*100)},page,++catalogCalls);
    },
    runs:route=>{
      const id=Number(route.match(/\/workflows\/(\d+)\/runs/)[1]);
      const params=new URLSearchParams(route.split('?')[1]),page=Number(params.get('page'));
      assert.equal(params.get('status'),status); assert.equal(params.get('per_page'),'100');
      const runs=byId[id]??[];
      return alterRuns({total_count:runs.length,workflow_runs:runs.slice((page-1)*100,page*100)},id,page);
    },
  };
}
const discrepancy=scope=>checkGitHub(activeGitHub([ownRun],62,p=>p,scope),sha,'99');
await discrepancy(scopedFixture());
await assert.rejects(discrepancy(scopedFixture({byId:{204:[scopedOwn],202:[scopedCompetitor]}})),/Competing archive/);
// A queued total of 12 with 11 rows must still inspect the generated
// Pages workflow, including when it is on the second catalog page.
const pagesWorkflow={id:397,name:'pages-build-deployment',path:'dynamic/pages/pages-build-deployment'};
const queuedQA=otherRuns.slice(0,11).map(r=>({...r,status:'queued',workflow_id:300,path:catalogRows[4].path}));
const queuedPages={...pagesWorkflow,id:2000,status:'queued',workflow_id:397};
const queuedCheck=(pages=pagesWorkflow,run=queuedPages)=>{
  const scope=scopedFixture({catalog:[...catalogRows,pages],status:'queued',byId:{300:queuedQA,397:[run]}});
  const normal=activeGitHub([ownRun],1,p=>p,scope);
  return checkGitHub(route=>route.includes('/actions/runs?')&&route.includes('status=queued')
    ?{total_count:12,workflow_runs:queuedQA}:normal(route),sha,'99');
};
await queuedCheck();
await assert.rejects(queuedCheck(pagesWorkflow,{...queuedPages,name:'Another archive'}),/Competing archive/);
await assert.rejects(queuedCheck(pagesWorkflow,{...queuedPages,workflow_id:300}),/Scoped active workflow identity/);
for(const invalid of [{name:'Other'}, {path:'dynamic/pages/other'}, {id:201}]) {
  await assert.rejects(queuedCheck({...pagesWorkflow,...invalid}),/duplicate workflow catalog/);
}
// A renamed run in an ordinary catalog entry is still detected, including the
// last entry on catalog page two.
await assert.rejects(discrepancy(scopedFixture({byId:{204:[scopedOwn],396:[{id:101,name:'Renamed release',path:catalogRows.at(-1).path,workflow_id:396,status:'in_progress'}]}})),/Competing archive/);
await assert.rejects(discrepancy(scopedFixture({byId:{}})),/did not reconcile/);
await assert.rejects(discrepancy(scopedFixture({byId:{204:[{...scopedOwn,workflow_id:203}]}})),/Scoped active workflow identity mismatch/);
await assert.rejects(discrepancy(scopedFixture({byId:{204:[{...scopedOwn,status:'queued'}]}})),/Scoped active workflow identity mismatch/);
await assert.rejects(discrepancy(scopedFixture({byId:{204:[scopedOwn],202:[{...scopedOwn,workflow_id:202,path:catalogRows[1].path}]}})),/repeated active workflow identity|Current delivery workflow identity mismatch/);
await assert.rejects(discrepancy(scopedFixture({alterCatalog:(p,page)=>page===2?{...p,workflows:[]}:p})),/Incomplete workflow catalog page/);
await assert.rejects(discrepancy(scopedFixture({catalog:catalogRows.filter(w=>w.id!==202)})),/missing required workflow/);
await assert.rejects(discrepancy(scopedFixture({catalog:[...catalogRows,catalogRows[0]]})),/duplicate workflow catalog/);
await assert.rejects(discrepancy(scopedFixture({alterCatalog:(p,page,calls)=>calls===3?{...p,workflows:p.workflows.map((w,i)=>i===0?{...w,name:'Changed'}:w)}:p})),/catalog changed/);
await assert.rejects(discrepancy(scopedFixture({alterRuns:(p,id)=>id===202?{total_count:1,workflow_runs:[]}:p})),/Incomplete scoped active workflow page/);
await assert.rejects(discrepancy(scopedFixture({alterRuns:(p,id)=>id===202?{total_count:1000,workflow_runs:[]}:p})),/Incomplete scoped active workflow evidence/);
// Independent scoped pages must cover every run, not just the first hundred.
const lateRuns=Array.from({length:100},(_,i)=>({id:4000+i,name:'Background QA',path:catalogRows.at(-1).path,workflow_id:396,status:'in_progress'}));
await assert.rejects(discrepancy(scopedFixture({byId:{204:[scopedOwn],396:[...lateRuns,{...lateRuns[0],id:5000,name:'Late release'}]}})),/Competing archive/);
await assert.rejects(discrepancy(scopedFixture({byId:{204:[scopedOwn],396:[...lateRuns,{...lateRuns[0],id:5000}]},alterRuns:(p,id,page)=>id===396&&page===2?{...p,workflow_runs:[]}:p})),/Incomplete scoped active workflow page/);
const preflight=async route=>{
  if(route.includes('/jobs?')) return {total_count:1,jobs:[{name:'verify',status:'completed',conclusion:'success',steps:[
    ...['Verify exact main and read-only Apple prerequisites','Prepare sandbox-only project without signing resources','Recheck exact main and Apple immediately before profile validation','Validate delivery readiness without signing or upload'].map(name=>({name,status:'completed',conclusion:'success'})),
    {name:'Deliver one owner-only build',status:'completed',conclusion:'skipped'},
  ]}]};
  return {id:98,head_sha:sha,head_branch:'main',event:'workflow_dispatch',path:'.github/workflows/realms-ios-internal-delivery.yml',status:'completed',conclusion:'success'};
};
await checkDeliveryPreflight(preflight,sha,'98','99','1');
await assert.rejects(checkDeliveryPreflight(preflight,sha,'98','99','2'),/fresh delivery/);
await assert.rejects(checkDeliveryPreflight(preflight,sha,'99','99','1'),/fresh delivery/);
await assert.rejects(checkDeliveryPreflight(preflight,'b'.repeat(40),'98','99','1'),/not successful/);
await assert.rejects(checkDeliveryPreflight(async route=>{
  const data=await preflight(route);
  if(data.jobs) data.jobs[0].steps.at(-1).conclusion='success';
  return data;
},sha,'98','99','1'),/did not prove/);
console.log('PASS: read-only exact-main, ASC identity, pagination, collision, group and delivery-version gates.');

await assert.rejects(checkApple(apple({...deliveryFixture,[betaGroups]:[preview]}),'1311',owner,()=>{},true),/Manual owner group missing/);
const publication=({source=sha,deploy='success',live='success'}={})=>async route=>{
  if(route.includes('/workflows/pages-after-qa.yml/runs?'))return {total_count:1,workflow_runs:[
    {id:37,event:'workflow_run',head_branch:'main',head_sha:source,status:'completed',conclusion:'success'}]};
  assert.match(route,/runs\/37\/jobs/);
  return {total_count:2,jobs:[
    {name:'publish',status:'completed',conclusion:'success',steps:[{name:'Deploy to GitHub Pages',conclusion:deploy}]},
    {name:'Verify published catalog on mobile WebKit',status:'completed',conclusion:live}]};
};
await checkPublication(publication(),sha);
for(const bad of [{source:'a0'},{live:'failure'},{deploy:'skipped'}]) {
  await assert.rejects(checkPublication(publication(bad),sha),/Pages deployment/);
}
const receipt={id:50996196952,status:'completed',run_attempt:1,conclusion:'success',
  head_sha:'659ef5a019228d546306774122e0afdb6fcbc558',head_branch:'main',event:'workflow_dispatch',
  path:'.github/workflows/realms-ios-internal-delivery.yml'};
const history=(conclusion,run_attempt=1,old=receipt)=>async route=>{
  if(route.includes('/workflows/')) {
    const rows=[{id:99},{id:98,status:'completed',run_attempt}];
    if(old)rows.push(old);
    return {total_count:rows.length,workflow_runs:rows};
  }
  const previous=route.includes('/runs/50996196952/');
  return {total_count:1,jobs:[{name:'verify',id:previous?157438169398:1,conclusion:'success',
    steps:[{name:'Deliver one owner-only build',conclusion:previous?'success':conclusion}]}]};
};
await checkPriorAttempts(history('skipped'),'99');
for(const prior of ['success','failure','cancelled',null]) await assert.rejects(checkPriorAttempts(history(prior),'99'),/Prior delivery/);
await assert.rejects(checkPriorAttempts(history('skipped',2),'99'),/reconciliation/);
for(const bad of [null,{...receipt,head_sha:sha},{...receipt,conclusion:'failure'},{...receipt,run_attempt:2}]) {
  await assert.rejects(checkPriorAttempts(history('skipped',1,bad),'99'),/Prior Mira delivery|reconciliation/);
}
