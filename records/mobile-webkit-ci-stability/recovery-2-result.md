# Recovery 2 result: mobile-webkit-ci-stability

- Task: `mobile-webkit-ci-stability`
- Pull request: #591
- Previous head: `d82c37f3aa99c826cf1017ad1a3e9e982fd085d7`
- Corrected head: `2177bd1196a68275389a099bcc1c0c90ede32424`
- Failed workflow: `47463295141`
- Failed jobs: `145494118309` mobile WebKit shard 2/3; `145494118431` desktop Chromium
- Result state: correction-pushed-checks-pending
- Recorded at: `2026-12-05T02:24Z`

The two failed jobs reproduced one deterministic Daily Gift cross-tab harness mismatch. The test now observes the lost-receipt error before another tab can trigger normal focus/status refresh, then requires the recovered tab's successful `+10 Arcade Coins added` confirmation to remain visible beyond the former 2.2-second auto-clear window. The test still verifies one stable claim key, exactly two idempotent requests, unchanged 50-coin balance, claimed state, and reload reconciliation.

Only `tests/mobile-density.spec.js` changed. No product code, reward semantics, retries, workflow configuration, timeouts, assertions unrelated to the approved confirmation behavior, or security/account logic changed. No failed workflow was manually rerun; the new head must earn a fresh full workflow set.

## Exact next action

Fetch PR #591 and every pull-request workflow/job for exact head `2177bd1196a68275389a099bcc1c0c90ede32424`. Ignore all earlier-head results. Stay quiet while checks are pending. Because both corrective slots are now used, stop and record a blocker for any new deterministic failure or unclassified infrastructure result. If all applicable exact-head workflows/jobs, reviews, statuses, and branch rules pass, perform only the normal expected-head merge, then verify descendant main QA, authoritative Pages publication, live routes/assets, and post-deploy mobile WebKit.
