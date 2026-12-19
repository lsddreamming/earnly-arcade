import assert from 'node:assert/strict';
import { sendReceiptProbe } from './studio-dispatch-receipt-probe.mjs';

const repo = 'lsddreamming/earnly-arcade';
const sha = 'a'.repeat(40);
const api = `https://api.github.com/repos/${repo}`;
const env = { GITHUB_REPOSITORY: repo, GITHUB_REF: 'refs/heads/main', GITHUB_EVENT_NAME: 'workflow_dispatch',
  GITHUB_WORKFLOW: 'Earnly Studio dispatch receipt probe', GITHUB_RUN_ATTEMPT: '1', GITHUB_SHA: sha,
  GITHUB_RUN_ID: '123', PROBE_MODE: 'probe', PROBE_PARENT_RUN_ID: '', GITHUB_TOKEN: 'fixture-token' };
const validReceipt = { workflow_run_id: 456, run_url: `${api}/actions/runs/456`, html_url: `https://github.com/${repo}/actions/runs/456` };

function fixture({ mainSha = sha, postStatus = 200, receipt = validReceipt, throwPost = false } = {}) {
  const calls = [];
  return { calls, async transport(url, opts) {
    calls.push({ url, opts });
    if (opts.method === 'GET') return { status: 200, json: async () => ({ commit: { sha: mainSha } }) };
    assert.equal(url, `${api}/actions/workflows/studio-dispatch-receipt-probe.yml/dispatches`);
    assert.equal(opts.method, 'POST');
    assert.equal(opts.redirect, 'error');
    assert.equal(opts.headers['X-GitHub-Api-Version'], '2026-03-10');
    assert.deepEqual(JSON.parse(opts.body), { ref: 'main', inputs: { mode: 'receive', parent_run_id: '123' } });
    if (throwPost) throw Error('mock timeout');
    return { status: postStatus, json: async () => receipt };
  } };
}

const good = fixture();
assert.deepEqual(await sendReceiptProbe(env, good.transport), { id: 456, url: validReceipt.html_url });
assert.equal(good.calls.length, 2);
assert.deepEqual(good.calls.map(c => c.opts.method), ['GET', 'POST']);
for (const change of [ { GITHUB_REPOSITORY: 'fake/repo' }, { GITHUB_REF: 'refs/heads/pr' },
  { GITHUB_RUN_ATTEMPT: '2' }, { PROBE_MODE: 'receive' }, { PROBE_PARENT_RUN_ID: '789' },
  { GITHUB_EVENT_NAME: 'push' }, { GITHUB_WORKFLOW: 'Earnly Studio owner-only TestFlight delivery' },
  { GITHUB_TOKEN: '' }, { GITHUB_SHA: 'invalid' }, { GITHUB_RUN_ID: '0' } ]) {
  const bad = fixture();
  await assert.rejects(sendReceiptProbe({ ...env, ...change }, bad.transport));
  assert.equal(bad.calls.length, 0);
}
const stale = fixture({ mainSha: 'b'.repeat(40) });
await assert.rejects(sendReceiptProbe(env, stale.transport), /no longer exact main/);
assert.equal(stale.calls.length, 1);
for (const change of [ { postStatus: 204 }, { postStatus: 403 }, { postStatus: 500 }, { throwPost: true },
  { receipt: {} }, { receipt: { ...validReceipt, workflow_run_id: 123 } },
  { receipt: { ...validReceipt, workflow_run_id: '456' } },
  { receipt: { ...validReceipt, html_url: 'https://example.com' } },
  { receipt: { ...validReceipt, run_url: `${api}/actions/runs/999` } } ]) {
  const bad = fixture(change);
  await assert.rejects(sendReceiptProbe(env, bad.transport), /do not retry/);
  assert.equal(bad.calls.filter(c => c.opts.method === 'POST').length, 1);
}
console.log('Receipt probe fixtures passed: fixed harmless target, exact-main guard, first attempt, strict receipt and no retries.');
