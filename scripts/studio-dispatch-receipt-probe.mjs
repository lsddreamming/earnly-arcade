import { fileURLToPath } from 'node:url';
import path from 'node:path';

// Diagnostic only. The target is this no-op workflow's receive mode, never an
// archive/delivery workflow. No Apple/provider secrets or signing resources.
const repo = 'lsddreamming/earnly-arcade';
const workflow = 'studio-dispatch-receipt-probe.yml';
const api = `https://api.github.com/repos/${repo}`;
const html = `https://github.com/${repo}/actions/runs/`;
const workflowName = 'Earnly Studio dispatch receipt probe';
class Blocked extends Error {}
const require = (condition, message) => { if (!condition) throw new Blocked(message); };
const validId = value => typeof value === 'string' && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value));

export async function sendReceiptProbe(env, transport = fetch) {
  require(env.GITHUB_REPOSITORY === repo && env.GITHUB_REF === 'refs/heads/main' &&
    env.GITHUB_EVENT_NAME === 'workflow_dispatch' && env.GITHUB_WORKFLOW === workflowName &&
    env.GITHUB_RUN_ATTEMPT === '1' && /^[a-f0-9]{40}$/.test(env.GITHUB_SHA ?? '') &&
    validId(env.GITHUB_RUN_ID) && env.PROBE_MODE === 'probe' && env.PROBE_PARENT_RUN_ID === '',
    'Not a fresh exact-main manual diagnostic sender');
  require(typeof env.GITHUB_TOKEN === 'string' && env.GITHUB_TOKEN.trim(), 'Repository job token unavailable');
  const headers = {
    Authorization: `Bearer ${env.GITHUB_TOKEN}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2026-03-10',
    'User-Agent': 'Earnly-Studio-Receipt-Probe',
  };
  const opts = { redirect: 'error', headers, signal: AbortSignal.timeout(20000) };
  let branch;
  try {
    const res = await transport(`${api}/branches/main`, { ...opts, method: 'GET' });
    require(res.status === 200, 'Read-only exact-main check refused');
    branch = await res.json();
  } catch (error) {
    throw new Blocked(error instanceof Blocked ? error.message : 'Read-only exact-main check unavailable');
  }
  require(branch?.commit?.sha === env.GITHUB_SHA, 'Source is no longer exact main');

  // Deliberately exactly one POST. Any missing/invalid receipt is ambiguous;
  // never retry automatically, including after a network failure or old 204.
  let receipt;
  try {
    const res = await transport(`${api}/actions/workflows/${workflow}/dispatches`, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20000),
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ref: 'main', inputs: { mode: 'receive', parent_run_id: env.GITHUB_RUN_ID } }),
    });
    require(res.status === 200, `No valid receipt from diagnostic POST (HTTP ${Number.isInteger(res.status) ? res.status : 'unknown'}); do not retry`);
    receipt = await res.json();
  } catch (error) {
    throw new Blocked(error instanceof Blocked ? error.message : 'Diagnostic POST receipt unavailable; do not retry');
  }
  const id = receipt?.workflow_run_id;
  require(Number.isSafeInteger(id) && id > 0 && String(id) !== env.GITHUB_RUN_ID &&
    receipt.run_url === `${api}/actions/runs/${id}` && receipt.html_url === `${html}${id}`,
    'Malformed or mismatched diagnostic POST receipt; do not retry');
  return { id, url: `${html}${id}` };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  sendReceiptProbe(process.env).then(({ id, url }) => {
    console.log(`PASS: harmless diagnostic receipt run ${id} (${url}); not a delivery or upload.`);
  }).catch(error => {
    // Never print API response bodies, token, error objects or request headers.
    console.error(`BLOCKED: ${error instanceof Blocked ? error.message : 'Diagnostic request unavailable; do not retry'}`);
    process.exitCode = 1;
  });
}
