# Recovery 2 — rerun transient main mobile WebKit shard

- Claimed: 2026-12-05T11:58:19Z
- Task: `games-filter-status-reset`
- PR: #593
- Main merge SHA: `8eaf0c625bcac54aa9a17fa357deedebead92e72`
- Failed workflow: Earnly automated tests, run `47514321828`
- Failed job: `smoke (mobile-webkit, shard 1/3)`, job `145656342053`
- Recovery slot: 2 of 2 total corrective actions
- Transient rerun allowance: 1 of 1
- Remaining recovery after this claim: none

## Trusted failure evidence

The exact GitHub job log shows 31 passing tests and five unrelated `tests/world-onboarding.spec.js` failures. Every failure timed out while setting up a WebKit page or navigating to the local `http://127.0.0.1:4173/world.html` server; retries also timed out, including browser-context teardown. The approved Games filter files are not implicated. The same main SHA passed desktop Chromium and mobile WebKit shards 2/3 and 3/3, and all seven other applicable main-push QA workflows succeeded.

This is classified as a proven transient macOS WebKit runner/local-server hang, not a product regression. No code, test, workflow, security setting, branch rule, deployment, or customer data will be changed.

## Fixed corrective action

Use GitHub's normal single-job rerun operation exactly once for job `145656342053`. Do not rerun the whole workflow or dispatch a duplicate attempt.

## Exact next action

Rerun only job `145656342053`. Reconcile GitHub's response and the new workflow attempt, record the result, and require the rerun to pass before deployment, live verification, completion, or notification. If the rerun fails, stop with exhausted recovery and record the exact blocker.
