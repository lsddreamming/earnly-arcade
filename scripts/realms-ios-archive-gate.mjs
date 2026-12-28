import {createPrivateKey, sign} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const bundle = 'com.earnly.arcade';
const repo = 'lsddreamming/earnly-arcade';
const ascOrigin = 'https://api.appstoreconnect.apple.com';
const ghOrigin = 'https://api.github.com';
export const deliveryVersion = '1.14.4';
export const deliveryBuild = '1311';
export const qaNames = [
  'Earnly automated tests', 'Earnly Studio private iOS QA', 'Spuddy Turf QA',
  'Safari save clarity QA', 'Tower architecture QA', 'Memory polish QA',
  'Neon Slice polish QA', 'Arcade trio polish QA','Realms unsigned iPhone preview',
];
class GateError extends Error {}
const requireGate = (ok, label) => { if (!ok) throw new GateError(label); };
const fields = (query) => new URLSearchParams(query).toString();
const raw64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

export function buildNumber(value) {
  requireGate(typeof value === 'string' && /^[1-9][0-9]{0,3}$/.test(value), 'Build number must be 1–9999, without leading zeros');
  return Number(value);
}
export function ascToken(env, now = Math.floor(Date.now()/1000)) {
  const keyId=env.ASC_KEY_ID?.trim(), issuer=env.ASC_ISSUER?.trim(), pem=env.ASC_PRIVATE_KEY?.trim();
  requireGate(keyId && issuer && pem, 'Existing ASC API key unavailable');
  // Accept only the original PKCS#8 PEM with harmless clipboard whitespace normalized.
  const match=pem.match(/^-----BEGIN PRIVATE KEY-----([A-Za-z0-9+/=\s]+)-----END PRIVATE KEY-----$/);
  requireGate(match, 'ASC private key must be complete PKCS#8 PEM');
  const body=match[1].replace(/\s/g,'');
  requireGate(/^[A-Za-z0-9+/]+={0,2}$/.test(body)&&body.length%4===0, 'ASC private key PEM body invalid');
  let key;
  try { key=createPrivateKey('-----BEGIN PRIVATE KEY-----\n'+body.match(/.{1,64}/g).join('\n')+'\n-----END PRIVATE KEY-----\n'); }
  catch { throw new GateError('ASC private key could not be parsed'); }
  requireGate(key.asymmetricKeyType === 'ec' && key.asymmetricKeyDetails?.namedCurve === 'prime256v1', 'ASC key type invalid');
  const data = raw64({alg:'ES256',kid:keyId,typ:'JWT'}) + '.' +
    raw64({iss:issuer,iat:now,exp:now+300,aud:'appstoreconnect-v1'});
  try { return data + '.' + sign('sha256',Buffer.from(data),{key,dsaEncoding:'ieee-p1363'}).toString('base64url'); }
  catch { throw new GateError('ASC JWT signing failed'); }
}
export function client(origin, token, transport = fetch) {
  return async (route) => {
    const url = new URL(route, origin);
    requireGate(url.origin === origin && !url.username && !url.password && !url.hash, 'Unexpected API URL');
    let res;
    try { res = await transport(url,{method:'GET',redirect:'error',headers:{
      Authorization:'Bearer '+token,Accept:'application/json',
      'User-Agent':'Earnly-Realms-Internal-QA',
    },signal:AbortSignal.timeout(25000)}); }
    catch { throw new GateError('Read-only API connection failed'); }
    requireGate(res.ok, 'Read-only API refused request (HTTP '+res.status+')');
    try { return await res.json(); }
    catch { throw new GateError('Read-only API response was not valid JSON'); }
  };
}
export async function allPages(get, route) {
  const results=[], seen=new Set(), ids=new Set();
  let total;
  for(let i=0;route && i<100;i++) {
    requireGate(!seen.has(route),'Repeated API page');
    seen.add(route);
    const page=await get(route);
    requireGate(Array.isArray(page.data)&&page.links&&Object.hasOwn(page.links,'self'),'Incomplete API response');
    const reported=page.meta?.paging?.total;
    if(reported!==undefined) {
      requireGate(Number.isSafeInteger(reported)&&reported>=0&&(total===undefined||total===reported),'Inconsistent API page total');
      total=reported;
    }
    for(const item of page.data) {
      requireGate(typeof item.id==='string'&&!ids.has(item.id),'Missing or repeated resource ID');
      ids.add(item.id);results.push(item);
    }
    const next=page.links.next;
    requireGate(next===undefined||next===null||typeof next==='string','Invalid pagination');
    route=next;
  }
  requireGate(!route,'API page limit reached');
  requireGate(total===undefined||total===results.length,'Incomplete API page total');
  return results;
}
export async function checkApple(get, number, ownerEmail, setPhase=()=>{}, delivery=false) {
  setPhase('Apple build number');
  const n=buildNumber(number);
  if(delivery) requireGate(number===deliveryBuild && typeof ownerEmail==='string' && ownerEmail.trim(), 'Fixed delivery candidate and owner identity required');
  const list=(route,query={})=>allPages(get,route+'?'+fields({limit:'200',...query}));
  setPhase('Apple app lookup');
  const apps=await list('/v1/apps',{'filter[bundleId]':bundle,'fields[apps]':'bundleId'});
  requireGate(apps.length===1&&apps[0].attributes?.bundleId===bundle,'Existing Arcade app not uniquely verified');
  const app='/v1/apps/'+encodeURIComponent(apps[0].id);
  setPhase('Apple build history');
  const builds=await list(app+'/builds',{'fields[builds]':'version'});
  setPhase('Apple upload history');
  const uploads=await list(app+'/buildUploads',{'fields[buildUploads]':delivery?'cfBundleVersion,cfBundleShortVersionString,platform':'cfBundleVersion'});
  setPhase('Apple build collision');
  for(const version of [...builds.map(x=>x.attributes?.version),...uploads.map(x=>x.attributes?.cfBundleVersion)]) {
    requireGate(typeof version==='string'&&/^\d+(\.\d+){0,2}$/.test(version),'Unrecognized existing build version');
    requireGate(n>Number(version.split('.')[0]),'Build number is not above all existing builds and upload records');
  }
  if(delivery) {
    // Keep the real 1.14 release's 1200+run_number namespace and planned 1.15
    // separate. Apple identifies iOS builds by the version/build pair.
    // Each owner-only delivery must use an entirely unused version train.
    setPhase('Apple isolated delivery version');
    const validVersion=value=>typeof value==='string'&&/^\d+(\.\d+){0,2}$/.test(value);
    const sameVersion=value=>validVersion(value)&&[0,1,2].every(i=>Number(value.split('.')[i]??0)===Number(deliveryVersion.split('.')[i]??0));
    const trains=await list(app+'/preReleaseVersions',{'fields[preReleaseVersions]':'version,platform'});
    const storeVersions=await list(app+'/appStoreVersions',{'fields[appStoreVersions]':'versionString,platform'});
    requireGate(trains.every(x=>validVersion(x.attributes?.version)&&typeof x.attributes?.platform==='string')&&
      storeVersions.every(x=>validVersion(x.attributes?.versionString)&&typeof x.attributes?.platform==='string')&&
      uploads.every(x=>validVersion(x.attributes?.cfBundleShortVersionString)&&typeof x.attributes?.platform==='string'),
      'Complete marketing-version history not verified');
    requireGate(!trains.some(x=>sameVersion(x.attributes.version))&&
      !storeVersions.some(x=>sameVersion(x.attributes.versionString))&&
      !uploads.some(x=>sameVersion(x.attributes.cfBundleShortVersionString)), 'Delivery version already exists; do not reuse or retry');
    // Reconcile the first, completed owner beta before allowing a second candidate.
    requireGate(builds.filter(b=>b.attributes.version==='1310').length===1&&
      uploads.filter(u=>u.attributes.platform==='IOS'&&u.attributes.cfBundleShortVersionString==='1.14.3'&&
        u.attributes.cfBundleVersion==='1310').length===1,
      'Prior Mira delivery missing from Apple build or iOS upload history');
  }
  setPhase('Apple account holder');
  const owners=await list('/v1/users',{'filter[roles]':'ACCOUNT_HOLDER','fields[users]':'username,roles'});
  const email=(value)=>typeof value==='string'?value.trim().toLowerCase():'';
  requireGate(owners.length===1&&owners[0].attributes?.roles?.includes('ACCOUNT_HOLDER'),'Apple account holder not uniquely verified');
  const owner=email(owners[0].attributes.username);
  requireGate(owner&&(!ownerEmail||owner===email(ownerEmail)),'Account holder does not match existing owner identity');
  setPhase('Apple group distribution');
  const groups=await list(app+'/betaGroups',{'fields[betaGroups]':'name,isInternalGroup,hasAccessToAllBuilds,publicLinkEnabled,publicLink,publicLinkId'});
  requireGate(groups.every(g=>typeof g.attributes?.isInternalGroup==='boolean'),'Incomplete group visibility');
  const internal=groups.filter(g=>g.attributes.isInternalGroup);
  requireGate(internal.length>0&&internal.every(g=>g.attributes.hasAccessToAllBuilds===false),'Internal group automatic distribution not verified off');
  setPhase('Apple internal tester membership');
  const previewName='Earnly Studio Owner Preview';
  const ordinaryName='Early Internal Testers - Manual';
  requireGate(internal.every(g=>typeof g.attributes.name==='string'&&g.attributes.name.length>0),'Incomplete internal group names');
  requireGate(internal.filter(g=>g.attributes.name===previewName).length===1,'Exactly one designated Studio preview group required');
  requireGate(internal.every(g=>[previewName,ordinaryName].includes(g.attributes.name))&&
    internal.filter(g=>g.attributes.name===ordinaryName).length<=1,'Unexpected or duplicate internal tester group');
  if(delivery) requireGate(internal.filter(g=>g.attributes.name===ordinaryName).length===1,
    'Manual owner group missing; never use the Studio group for Mira');
  for(const group of internal) {
    // Apple documents public links as applicable only to external groups:
    // https://developer.apple.com/documentation/appstoreconnectapi/betagroupupdaterequest/data-data.dictionary/attributes-data.dictionary
    // The internal type was explicitly verified above. Accept only false or the
    // inapplicable null/omitted flag, and require both requested link fields absent.
    // A true/malformed flag or any link URL/ID remains a hard block.
    const {isInternalGroup,publicLinkEnabled,publicLink,publicLinkId}=group.attributes;
    requireGate(isInternalGroup===true&&
      (publicLinkEnabled===false||publicLinkEnabled===null||publicLinkEnabled===undefined)&&
      (publicLink===null||publicLink===undefined)&&(publicLinkId===null||publicLinkId===undefined),
      'Internal group public link not verified off');
    const testers=await list('/v1/betaGroups/'+encodeURIComponent(group.id)+'/betaTesters',{'fields[betaTesters]':'email'});
    requireGate(testers.length===1&&email(testers[0].attributes?.email)===owner,'Internal group is not owner-only');
  }
  return {buildNumber:n};
}
// GitHub's filtered repository runs endpoint is capped at 1,000 results.
// Never assume its first page is the entire set; a changing, truncated,
// malformed or capped snapshot is not evidence that a competing run is absent.
const competingWorkflow = /testflight|archive|app.store|apple.upload|release/i;
// Repository-wide status totals can disagree with the returned page even on
// page one. Use a different, documented API scope to establish complete
// evidence in that case, rather than believing the partial list or its total.
async function workflowCatalog(get, base) {
  const workflows=new Map(), paths=new Set();
  let total;
  for(let page=1;page<=10;page++) {
    const report=await get(base+'/actions/workflows?'+fields({per_page:'100',page:String(page)}));
    const count=report?.total_count, rows=report?.workflows;
    requireGate(Number.isSafeInteger(count)&&count>0&&count<1000&&Array.isArray(rows),
      'Incomplete workflow catalog evidence');
    if(total===undefined) total=count;
    requireGate(count===total&&rows.length===Math.min(100,Math.max(0,total-(page-1)*100)),
      'Incomplete workflow catalog page');
    for(const w of rows) {
      // GitHub supplies its own Pages workflow outside .github/workflows.
      // Keep it in both catalog snapshots and query all its runs by ID.
      const builtInPages=w?.name==='pages-build-deployment'&&w.path==='dynamic/pages/pages-build-deployment';
      requireGate(w&&Number.isSafeInteger(w.id)&&w.id>0&&!workflows.has(w.id)&&
        typeof w.name==='string'&&w.name.trim()&&typeof w.path==='string'&&
        (builtInPages||/^\.github\/workflows\/[^/]+\.ya?ml$/.test(w.path))&&!paths.has(w.path),
        'Incomplete or duplicate workflow catalog identity');
      workflows.set(w.id,{id:w.id,name:w.name,path:w.path}); paths.add(w.path);
    }
    if(workflows.size===total) break;
  }
  requireGate(workflows.size===total&&[
    '.github/workflows/ios-v1-14-testflight.yml',
    '.github/workflows/studio-ios-internal-delivery.yml',
    '.github/workflows/studio-ios-internal-archive.yml',
    '.github/workflows/realms-ios-internal-delivery.yml',
  ].every(p=>paths.has(p)),'Incomplete workflow catalog or missing required workflow');
  return workflows;
}
function inspectActiveRun(r, ids, status, deliveryRunId, detail, workflow=null) {
  requireGate(r&&typeof r.name==='string'&&r.name.trim()&&typeof r.path==='string'&&r.path.trim()&&
    Number.isSafeInteger(r.id)&&r.id>0&&!ids.has(r.id),'Incomplete or repeated active workflow identity'+detail);
  if(workflow) requireGate(r.workflow_id===workflow.id&&r.status===status&&
    (r.path===workflow.path||r.path.startsWith(workflow.path+'@')),
    'Scoped active workflow identity mismatch'+detail);
  ids.add(r.id);
  if(String(r.id)===deliveryRunId) {
    if(workflow) requireGate(workflow.path==='.github/workflows/realms-ios-internal-delivery.yml',
      'Current delivery workflow identity mismatch');
  } else requireGate(!competingWorkflow.test(r.name+' '+r.path+(workflow?' '+workflow.name+' '+workflow.path:'')),
    'Competing archive or release workflow active ('+status+')');
}
async function checkScopedStatus(get,base,status,deliveryRunId,partial) {
  const catalog=await workflowCatalog(get,base), ids=new Set();
  // Check ALL catalogued workflows, even QA or disabled entries. A run's
  // name can differ from the catalog; don't filter on the catalog name alone.
  // Bounded small batches avoid unbounded concurrent API calls.
  const list=[...catalog.values()];
  for(let offset=0;offset<list.length;offset+=4) {
    await Promise.all(list.slice(offset,offset+4).map(async workflow=>{
      let total, seen=0;
      for(let page=1;page<=10;page++) {
        const report=await get(base+'/actions/workflows/'+workflow.id+'/runs?'+fields({status,per_page:'100',page:String(page)}));
        const count=report?.total_count, rows=report?.workflow_runs;
        const detail=' ('+status+', workflow '+workflow.id+', page '+page+')';
        requireGate(Number.isSafeInteger(count)&&count>=0&&count<1000&&Array.isArray(rows),
          'Incomplete scoped active workflow evidence'+detail);
        if(total===undefined) total=count;
        requireGate(count===total&&rows.length===Math.min(100,Math.max(0,total-(page-1)*100)),
          'Incomplete scoped active workflow page'+detail);
        for(const r of rows) { inspectActiveRun(r,ids,status,deliveryRunId,detail,workflow); seen++; }
        if(seen===total) return;
      }
      requireGate(false,'Incomplete scoped active workflow evidence (page limit)');
    }));
  }
  requireGate(partial.every(r=>ids.has(r.id))&&(status!=='in_progress'||ids.has(Number(deliveryRunId))),
    'Scoped status evidence did not reconcile observed active runs ('+status+')');
  const again=await workflowCatalog(get,base);
  requireGate(again.size===catalog.size&&list.every(w=>again.get(w.id)?.name===w.name&&again.get(w.id)?.path===w.path),
    'Workflow catalog changed during active-run verification');
  console.log('PASS: complete workflow-scoped '+status+' evidence ('+catalog.size+' workflows, '+ids.size+' active runs).');
}
async function checkConcurrentWorkflowPages(get, base, status, deliveryRunId) {
  const ids=new Set();
  let total;
  for(let page=1;page<=10;page++) {
    const report=await get(base+'/actions/runs?'+fields({status,per_page:'100',page:String(page)}));
    const count=report?.total_count, runs=report?.workflow_runs;
    // Only fixed status names, validated numbers and page lengths are diagnostic.
    const detail=' ('+status+', page '+page+', total '+(Number.isSafeInteger(count)&&count>=0?count:'invalid')+
      ', returned '+(Array.isArray(runs)?runs.length:'invalid')+')';
    requireGate(Number.isSafeInteger(count)&&count>=0&&count<1000&&Array.isArray(runs),
      'Incomplete concurrent workflow evidence'+detail);
    if(total===undefined) total=count;
    if(page===1&&runs.length<Math.min(100,count)) {
      // Preserve checks on the returned runs, then independently enumerate
      // complete per-workflow status pages. Any ambiguity remains a blocker.
      for(const r of runs) inspectActiveRun(r,ids,status,deliveryRunId,detail);
      console.log('INFO: repository status count mismatch'+detail+'; verifying workflow-scoped evidence.');
      await checkScopedStatus(get,base,status,deliveryRunId,runs);
      return;
    }
    requireGate(count===total&&runs.length===Math.min(100,Math.max(0,total-(page-1)*100)),
      'Incomplete concurrent workflow evidence'+detail);
    for(const r of runs) {
      inspectActiveRun(r,ids,status,deliveryRunId,detail);
    }
    if(ids.size===total) return;
  }
  requireGate(false,'Incomplete concurrent workflow evidence (page limit)');
}
export async function checkGitHub(get, sha, deliveryRunId=null) {
  requireGate(/^[a-f0-9]{40}$/.test(sha),'Invalid exact source SHA');
  const base='/repos/'+repo;
  const branch=await get(base+'/branches/main');
  requireGate(branch.commit?.sha===sha,'Source is no longer exact main');
  const qa=await get(base+'/actions/runs?'+fields({head_sha:sha,event:'push',per_page:'100'}));
  requireGate(Array.isArray(qa.workflow_runs)&&qa.total_count===qa.workflow_runs.length,'Incomplete exact-main QA evidence');
  const minimumJobs=[5,2,3,2,2,2,2,2,1];
  for(const [index,name] of qaNames.entries()) {
    const runs=qa.workflow_runs.filter(r=>r.name===name);
    requireGate(runs.length>0&&runs.every(r=>r.head_sha===sha&&r.head_branch==='main'&&r.event==='push'&&r.status==='completed'&&r.conclusion==='success'),'Exact-main QA incomplete: '+name);
    for(const run of runs) {
      requireGate(Number.isSafeInteger(run.id),'Missing exact-main run ID');
      const report=await get(base+'/actions/runs/'+run.id+'/jobs?filter=latest&per_page=100');
      requireGate(Array.isArray(report.jobs)&&report.total_count===report.jobs.length&&
        report.jobs.length>=minimumJobs[index]&&report.jobs.every(j=>j.status==='completed'&&j.conclusion==='success'),'Exact-main jobs incomplete: '+name);
      if(name==='Realms unsigned iPhone preview') requireGate(report.jobs.some(j=>j.name==='prepare-preview'&&
        j.steps?.some(s=>s.name==='Test activity and movement, sync Mira and compile without signing'&&s.conclusion==='success')),
        'Mira device build missing');
      if(name==='Earnly Studio private iOS QA') {
        requireGate(['sandbox-device-compile','internal-same-app-device-compile'].every(n=>report.jobs.some(j=>j.name===n)),'Missing arm64 device QA');
      }
    }
  }
  requireGate(qa.workflow_runs.every(r=>r.status==='completed'&&r.conclusion==='success'),'Other exact-main push workflow not successful');
  for(const status of ['queued','in_progress','requested','waiting','pending']) {
    const release=await get(base+'/actions/workflows/ios-v1-14-testflight.yml/runs?'+fields({status,per_page:'1'}));
    requireGate(release.total_count===0,'Normal release workflow active or unknown');
    if(deliveryRunId!==null) {
      requireGate(/^[1-9]\d*$/.test(deliveryRunId),'Invalid delivery run ID');
      await checkConcurrentWorkflowPages(get,base,status,deliveryRunId);
    }
  }
  if(deliveryRunId!==null) requireGate((await get(base+'/branches/main')).commit?.sha===sha,'Source is no longer exact main');
}
export async function checkDeliveryPreflight(get, sha, id, currentRun, currentAttempt) {
  requireGate(currentAttempt==='1'&&/^[1-9]\d*$/.test(id??'')&&id!==currentRun,
    'One fresh delivery requires a distinct completed read-only preflight run');
  const base='/repos/'+repo+'/actions/runs/'+id;
  const run=await get(base);
  requireGate(String(run.id)===id&&run.head_sha===sha&&run.head_branch==='main'&&
    run.event==='workflow_dispatch'&&run.path==='.github/workflows/realms-ios-internal-delivery.yml'&&
    run.status==='completed'&&run.conclusion==='success','Exact delivery preflight not successful');
  const result=await get(base+'/jobs?filter=latest&per_page=100');
  requireGate(result.total_count===1&&Array.isArray(result.jobs)&&result.jobs.length===1,
    'Delivery preflight job evidence incomplete');
  const job=result.jobs[0];
  requireGate(job.name==='verify'&&job.status==='completed'&&job.conclusion==='success'&&
    Array.isArray(job.steps),'Delivery preflight job not successful');
  for(const [name,conclusion] of [
    ['Verify exact main and read-only Apple prerequisites','success'],
    ['Prepare sandbox-only project without signing resources','success'],
    ['Recheck exact main and Apple immediately before profile validation','success'],
    ['Validate delivery readiness without signing or upload','success'],
    ['Deliver one owner-only build','skipped'],
  ]) requireGate(job.steps.filter(s=>s.name===name&&s.status==='completed'&&s.conclusion===conclusion).length===1,
    'Delivery preflight did not prove read-only readiness');
}
export async function checkPriorAttempts(get, currentRun) {
  const base='/repos/'+repo+'/actions';
  const report=await get(base+'/workflows/realms-ios-internal-delivery.yml/runs?per_page=100');
  requireGate(Array.isArray(report.workflow_runs)&&report.total_count===report.workflow_runs.length&&
    report.workflow_runs.filter(r=>String(r.id)===currentRun).length===1,'Incomplete Realms delivery history');
  const previousDelivery=50996196952;
  requireGate(report.workflow_runs.filter(r=>r.id===previousDelivery).length===1&&
    currentRun!==String(previousDelivery),'Prior Mira delivery history is incomplete');
  for(const run of report.workflow_runs) {
    if(String(run.id)===currentRun) continue;
    requireGate(run.status==='completed'&&run.run_attempt===1&&Number.isSafeInteger(run.id),
      'Another Realms run or rerun requires reconciliation');
    const result=await get(base+'/runs/'+run.id+'/jobs?filter=latest&per_page=100');
    const steps=result.jobs?.[0]?.steps;
    requireGate(result.total_count===1&&result.jobs?.length===1&&Array.isArray(steps),
      'Incomplete prior delivery job history');
    const deliveries=steps.filter(s=>s.name==='Deliver one owner-only build');
    if(run.id===previousDelivery) {
      // Only the reconciled, successful 1.14.3 (1310) delivery may have uploaded.
      // checkApple independently requires the matching Apple receipt on every check.
      requireGate(run.head_sha==='659ef5a019228d546306774122e0afdb6fcbc558'&&
        run.event==='workflow_dispatch'&&run.head_branch==='main'&&run.conclusion==='success'&&
        run.path==='.github/workflows/realms-ios-internal-delivery.yml'&&
        result.jobs[0].id===157438169398&&result.jobs[0].name==='verify'&&result.jobs[0].conclusion==='success'&&
        deliveries.length===1&&deliveries[0].conclusion==='success','Prior Mira delivery receipt mismatch');
    } else {
      requireGate(deliveries.length===1&&deliveries[0].conclusion==='skipped',
        'Prior delivery may have started. Check Apple history before any further action');
    }
  }
}

export async function checkPublication(get,sha) {
  const base='/repos/'+repo+'/actions';
  const report=await get(base+'/workflows/pages-after-qa.yml/runs?'+fields({head_sha:sha,event:'workflow_run',per_page:'100'}));
  requireGate(Array.isArray(report.workflow_runs)&&report.workflow_runs.length===report.total_count,'Incomplete Pages history');
  for(const r of report.workflow_runs) {
    if(r.event!=='workflow_run'||r.head_branch!=='main'||r.head_sha!==sha||r.status!=='completed'||
        r.conclusion!=='success'||!Number.isSafeInteger(r.id)) continue;
    const jobs=await get(base+'/runs/'+r.id+'/jobs?filter=latest&per_page=100');
    if(Array.isArray(jobs.jobs)&&jobs.jobs.length===jobs.total_count&&jobs.jobs.length>=2&&
       jobs.jobs.every(j=>j.status==='completed'&&j.conclusion==='success')&&
       jobs.jobs.some(j=>j.name==='publish'&&j.steps?.some(s=>s.name==='Deploy to GitHub Pages'&&s.conclusion==='success'))&&
       jobs.jobs.some(j=>j.name==='Verify published catalog on mobile WebKit')) return;
  }
  throw new GateError('No successful exact-main Pages deployment and live verification');
}
async function run() {
  requireGate(process.env.GITHUB_REPOSITORY===repo&&process.env.GITHUB_REF==='refs/heads/main','Manual exact-main only');
  requireGate(process.env.GITHUB_TOKEN,'GitHub read token missing');
  let phase='GitHub QA';
  try {
    const delivery=process.env.REALMS_DELIVERY_MODE==='1';
    requireGate(delivery&&process.env.GITHUB_RUN_ID,'Delivery run identity missing');
    const github=client(ghOrigin,process.env.GITHUB_TOKEN);
    await checkGitHub(github,process.env.GITHUB_SHA,delivery?process.env.GITHUB_RUN_ID:null);
    phase='Pages publication';
    await checkPublication(github,process.env.GITHUB_SHA);
    phase='Delivery attempt history';
    requireGate(process.env.GITHUB_RUN_ATTEMPT==='1','Rerun not authorized');
    await checkPriorAttempts(github,process.env.GITHUB_RUN_ID);
    if(delivery&&process.env.REALMS_CONFIRM_UPLOAD==='true') {
      phase='GitHub delivery preflight';
      await checkDeliveryPreflight(github,process.env.GITHUB_SHA,process.env.REALMS_DELIVERY_PREFLIGHT_RUN,process.env.GITHUB_RUN_ID,process.env.GITHUB_RUN_ATTEMPT);
      console.log('PASS: exact-source read-only delivery preflight and first attempt verified.');
    }
    console.log('PASS: exact main QA and inactive normal release workflow.');
    phase='Apple JWT preparation';
    const token=ascToken(process.env);
    if(delivery) requireGate(process.env.GITHUB_WORKFLOW==='Earnly Realms owner-only TestFlight delivery'&&process.env.GITHUB_EVENT_NAME==='workflow_dispatch'&&process.env.EARNLY_IOS_MARKETING_VERSION===deliveryVersion,'Invalid delivery workflow or version');
    await checkApple(client(ascOrigin,token),process.env.REALMS_BUILD_NUMBER,process.env.ASC_OWNER_EMAIL,step=>{phase=step;},delivery);
    console.log('PASS: existing bundle, fresh collision check, owner-only manual group, Studio isolation and automatic distribution flags.');
    if(delivery) console.log('PASS: isolated 1.14.4 (1311) delivery version unused and above all existing build/upload records.');
  } catch (error) {
    // Do not print API bodies, IDs, email, tokens, exception objects, or raw diagnostics.
    console.error('BLOCKED: '+phase+'; '+(error instanceof GateError?error.message:'unavailable or malformed evidence'));
    process.exitCode=1;
  }
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  run().catch(()=>{console.error('BLOCKED: exact-main archive gate configuration.');process.exitCode=1;});
}
