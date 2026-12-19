import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {allPages, ascToken, client} from './studio-ios-archive-gate.mjs';

const repo = 'lsddreamming/earnly-arcade';
const base = '/repos/' + repo;
const workflow = '.github/workflows/studio-ios-internal-delivery.yml';
const original = '7cb2e34cfaf9d6f1d1fd4ae8e982e572656a073a';
const bundle = 'com.earnly.arcade';
const validVersion = v => typeof v === 'string' && /^\d+(\.\d+){0,2}$/.test(v);
const same = (v, target) => validVersion(v) &&
  [0,1,2].every(i => Number(v.split('.')[i] ?? 0) === Number(target.split('.')[i] ?? 0));
class Blocked extends Error {}
function requireEvidence(ok, label) { if (!ok) throw new Blocked(label); }

// Read the actual workflow's unfiltered history, not the inconsistent
// repository-wide filtered status count. A missing run cannot establish that
// GitHub rejected an earlier dispatch; never infer that from this audit.
export async function history(get) {
  const ids = new Set(), numbers = new Set(), rows = [];
  let total;
  for (let p = 1; p <= 10; p++) {
    const result = await get(base + '/actions/workflows/studio-ios-internal-delivery.yml/runs?per_page=100&page=' + p);
    requireEvidence(Number.isSafeInteger(result.total_count) && result.total_count >= 0 &&
      result.total_count < 1000 && (total === undefined || total === result.total_count) &&
      Array.isArray(result.workflow_runs), 'Incomplete delivery history');
    total = result.total_count;
    requireEvidence(result.workflow_runs.length === Math.min(100, total - rows.length), 'Short or inconsistent delivery history page');
    for (const r of result.workflow_runs) {
      requireEvidence(Number.isSafeInteger(r.id) && r.id > 0 && !ids.has(r.id) &&
        Number.isSafeInteger(r.run_number) && r.run_number > 0 && !numbers.has(r.run_number) &&
        r.path === workflow && r.event === 'workflow_dispatch' && r.head_branch === 'main' &&
        /^[a-f0-9]{40}$/.test(r.head_sha ?? '') &&
        ['queued','in_progress','completed','requested','waiting','pending'].includes(r.status) &&
        (r.status !== 'completed' || typeof r.conclusion === 'string'), 'Malformed delivery run record');
      ids.add(r.id); numbers.add(r.run_number);
      rows.push({id:r.id,number:r.run_number,sha:r.head_sha,status:r.status,conclusion:r.conclusion ?? null});
    }
    if (rows.length === total) break;
  }
  requireEvidence(rows.length === total, 'Incomplete delivery history total');
  // Known positive controls: the real 1300 delivery and the prior 1301
  // read-only preflight. Do not treat a wrong workflow or empty response as proof.
  requireEvidence(rows.some(r => r.id===50301782303 && r.number===4 && r.status==='completed' && r.conclusion==='success') &&
    rows.some(r => r.id===50345420695 && r.number===5 && r.sha===original && r.status==='completed' && r.conclusion==='success'), 'Known historical runs not verified');
  return rows.sort((a,b)=>a.number-b.number);
}

export async function appleHistory(get) {
  const list = (route, query) => allPages(get, route + '?' + new URLSearchParams({limit:'200',...query}));
  const apps = await list('/v1/apps', {'filter[bundleId]':bundle,'fields[apps]':'bundleId'});
  requireEvidence(apps.length===1 && apps[0].attributes?.bundleId===bundle, 'Existing Arcade app not uniquely verified');
  const app='/v1/apps/'+encodeURIComponent(apps[0].id);
  const builds=await list(app+'/builds',{'fields[builds]':'version'});
  const uploads=await list(app+'/buildUploads',{'fields[buildUploads]':'cfBundleVersion,cfBundleShortVersionString,platform'});
  const trains=await list(app+'/preReleaseVersions',{'fields[preReleaseVersions]':'version,platform'});
  const versions=await list(app+'/appStoreVersions',{'fields[appStoreVersions]':'versionString,platform'});
  requireEvidence(builds.every(x=>validVersion(x.attributes?.version)) &&
    uploads.every(x=>validVersion(x.attributes?.cfBundleVersion) && validVersion(x.attributes?.cfBundleShortVersionString) && typeof x.attributes?.platform==='string') &&
    trains.every(x=>validVersion(x.attributes?.version) && typeof x.attributes?.platform==='string') &&
    versions.every(x=>validVersion(x.attributes?.versionString) && typeof x.attributes?.platform==='string'), 'Incomplete Apple build or version history');
  requireEvidence(builds.some(x=>same(x.attributes.version,'1300')) &&
    uploads.some(x=>same(x.attributes.cfBundleVersion,'1300') && same(x.attributes.cfBundleShortVersionString,'1.14.1') && x.attributes.platform==='IOS'), 'Previous 1300 upload not independently verified');
  return {
    buildRecords:builds.length, uploadRecords:uploads.length,
    targetBuilds:builds.filter(x=>same(x.attributes.version,'1301')).length,
    targetUploads:uploads.filter(x=>same(x.attributes.cfBundleVersion,'1301') || same(x.attributes.cfBundleShortVersionString,'1.14.2')).length,
    targetTrains:trains.filter(x=>same(x.attributes.version,'1.14.2')).length,
    targetStoreVersions:versions.filter(x=>same(x.attributes.versionString,'1.14.2')).length
  };
}

export async function reconcile(github, apple, sha) {
  requireEvidence(/^[a-f0-9]{40}$/.test(sha ?? '') && (await github(base+'/branches/main')).commit?.sha===sha, 'Source is no longer exact main');
  const before=await history(github);
  const appleCounts=await appleHistory(apple);
  const after=await history(github);
  requireEvidence(JSON.stringify(before)===JSON.stringify(after) &&
    (await github(base+'/branches/main')).commit?.sha===sha, 'Delivery history or main changed during reads');
  return {deliveryRuns:after.length, newerRuns:after.filter(r=>r.number>5).map(r=>({id:r.id,number:r.number,status:r.status})), ...appleCounts};
}

async function main() {
  const env=process.env;
  requireEvidence(env.GITHUB_REPOSITORY===repo && env.GITHUB_REF==='refs/heads/main' &&
    env.GITHUB_EVENT_NAME==='workflow_dispatch' && env.GITHUB_WORKFLOW==='Earnly Studio historical upload reconciliation' &&
    env.GITHUB_RUN_ATTEMPT==='1' && env.GITHUB_TOKEN, 'Manual exact-main historical audit only');
  const counts=await reconcile(client('https://api.github.com',env.GITHUB_TOKEN),
    client('https://api.appstoreconnect.apple.com',ascToken(env)),env.GITHUB_SHA);
  console.log('PASS: complete historical read-only evidence: '+JSON.stringify(counts));
  console.log('NOTE: absence of a run or build is not definitive dispatch nonacceptance. No new preflight, signing, upload, assignment or retry was performed.');
}
if (process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  main().catch(e=>{console.error('BLOCKED: historical read-only reconciliation; '+(e instanceof Blocked?e.message:'API evidence unavailable or malformed'));process.exitCode=1;});
}
