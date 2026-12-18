import {createPrivateKey, sign} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const bundle = 'com.earnly.arcade';
const repo = 'lsddreamming/earnly-arcade';
const ascOrigin = 'https://api.appstoreconnect.apple.com';
const ghOrigin = 'https://api.github.com';
export const qaNames = [
  'Earnly automated tests', 'Earnly Studio private iOS QA', 'Spuddy Turf QA',
  'Safari save clarity QA', 'Tower architecture QA', 'Memory polish QA',
  'Neon Slice polish QA', 'Arcade trio polish QA',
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
      'User-Agent':'Earnly-Studio-Internal-QA',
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
export async function checkApple(get, number, ownerEmail, setPhase=()=>{}) {
  setPhase('Apple build number');
  const n=buildNumber(number);
  const list=(route,query={})=>allPages(get,route+'?'+fields({limit:'200',...query}));
  setPhase('Apple app lookup');
  const apps=await list('/v1/apps',{'filter[bundleId]':bundle,'fields[apps]':'bundleId'});
  requireGate(apps.length===1&&apps[0].attributes?.bundleId===bundle,'Existing Arcade app not uniquely verified');
  const app='/v1/apps/'+encodeURIComponent(apps[0].id);
  setPhase('Apple build history');
  const builds=await list(app+'/builds',{'fields[builds]':'version'});
  setPhase('Apple upload history');
  const uploads=await list(app+'/buildUploads',{'fields[buildUploads]':'cfBundleVersion'});
  setPhase('Apple build collision');
  for(const version of [...builds.map(x=>x.attributes?.version),...uploads.map(x=>x.attributes?.cfBundleVersion)]) {
    requireGate(typeof version==='string'&&/^\d+(\.\d+){0,2}$/.test(version),'Unrecognized existing build version');
    requireGate(n>Number(version.split('.')[0]),'Build number is not above all existing builds and upload records');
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
export async function checkGitHub(get, sha) {
  requireGate(/^[a-f0-9]{40}$/.test(sha),'Invalid exact source SHA');
  const base='/repos/'+repo;
  const branch=await get(base+'/branches/main');
  requireGate(branch.commit?.sha===sha,'Source is no longer exact main');
  const qa=await get(base+'/actions/runs?'+fields({head_sha:sha,event:'push',per_page:'100'}));
  requireGate(Array.isArray(qa.workflow_runs)&&qa.total_count===qa.workflow_runs.length,'Incomplete exact-main QA evidence');
  const minimumJobs=[5,2,3,2,2,2,2,2];
  for(const [index,name] of qaNames.entries()) {
    const runs=qa.workflow_runs.filter(r=>r.name===name);
    requireGate(runs.length>0&&runs.every(r=>r.head_sha===sha&&r.head_branch==='main'&&r.event==='push'&&r.status==='completed'&&r.conclusion==='success'),'Exact-main QA incomplete: '+name);
    for(const run of runs) {
      requireGate(Number.isSafeInteger(run.id),'Missing exact-main run ID');
      const report=await get(base+'/actions/runs/'+run.id+'/jobs?filter=latest&per_page=100');
      requireGate(Array.isArray(report.jobs)&&report.total_count===report.jobs.length&&
        report.jobs.length>=minimumJobs[index]&&report.jobs.every(j=>j.status==='completed'&&j.conclusion==='success'),'Exact-main jobs incomplete: '+name);
      if(name==='Earnly Studio private iOS QA') {
        requireGate(['sandbox-device-compile','internal-same-app-device-compile'].every(n=>report.jobs.some(j=>j.name===n)),'Missing arm64 device QA');
      }
    }
  }
  requireGate(qa.workflow_runs.every(r=>r.status==='completed'&&r.conclusion==='success'),'Other exact-main push workflow not successful');
  for(const status of ['queued','in_progress','requested','waiting','pending']) {
    const release=await get(base+'/actions/workflows/ios-v1-14-testflight.yml/runs?'+fields({status,per_page:'1'}));
    requireGate(release.total_count===0,'Normal release workflow active or unknown');
  }
}
async function run() {
  requireGate(process.env.GITHUB_REPOSITORY===repo&&process.env.GITHUB_REF==='refs/heads/main','Manual exact-main only');
  requireGate(process.env.GITHUB_TOKEN,'GitHub read token missing');
  let phase='GitHub QA';
  try {
    await checkGitHub(client(ghOrigin,process.env.GITHUB_TOKEN),process.env.GITHUB_SHA);
    console.log('PASS: exact main QA and inactive normal release workflow.');
    phase='Apple JWT preparation';
    const token=ascToken(process.env);
    await checkApple(client(ascOrigin,token),process.env.STUDIO_BUILD_NUMBER,process.env.ASC_OWNER_EMAIL,step=>{phase=step;});
    console.log('PASS: existing bundle, fresh collision check, designated owner-only Studio preview, allowed manual group isolation and automatic distribution flags.');
  } catch (error) {
    // Do not print API bodies, IDs, email, tokens, exception objects, or raw diagnostics.
    console.error('BLOCKED: '+phase+'; '+(error instanceof GateError?error.message:'unavailable or malformed evidence'));
    process.exitCode=1;
  }
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  run().catch(()=>{console.error('BLOCKED: exact-main archive gate configuration.');process.exitCode=1;});
}
