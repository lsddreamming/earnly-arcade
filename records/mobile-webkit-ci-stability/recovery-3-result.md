# Recovery 3 result: mobile-webkit-ci-stability

- Task: `mobile-webkit-ci-stability`
- Pull request: #591
- Previous head: `2177bd1196a68275389a099bcc1c0c90ede32424`
- Corrected head: `408a1d6b4f29a5b6e1d8bc5482fcf9120aa8d3cb`
- Authorization: Justin explicitly approved one additional narrowly scoped corrective slot.
- Result state: correction-pushed-checks-pending
- Recorded at: `2026-12-05T05:18Z`

The mocked first lost-receipt request intentionally waits for the second tab's claim before aborting its receipt. The previous test order waited for the first-tab error before starting that second claim, so the expected error could never occur. The correction waits for the second tab's button to be enabled, dispatches its existing click handler without changing browser focus, and then verifies the first-tab lost-receipt message.

Only `tests/mobile-density.spec.js` changed. Product code, reward amount and eligibility, the stable claim key, two-request idempotency, final 50-coin balance, claimed state, persistent success confirmation, reload reconciliation, retries, timeouts, accounts, security, ads, purchases, native settings, and Studio/Realms exclusions are unchanged. The failed workflow was not rerun; the new head must earn a fresh complete workflow set.

## Exact next action

Fetch every pull-request workflow and job for exact head `408a1d6b4f29a5b6e1d8bc5482fcf9120aa8d3cb`. Ignore all earlier-head results and stay quiet while checks are pending. Stop for any deterministic failure or ambiguous infrastructure result. If every applicable exact-head workflow/job, review, status, and branch rule passes, claim and perform only the normal expected-head merge, then verify descendant main QA, authoritative Pages publication, live routes/assets/navigation, and post-deploy mobile WebKit before completing the task.
