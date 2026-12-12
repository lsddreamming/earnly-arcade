# Blocker — Neon Slice first-swipe training recovery exhausted

- Recorded: 2026-12-12
- PR: #628
- Exact head: `edd6be233bc0aa4e4531f928909e011ddb2656c1`
- Workflow run: `48892037970` (`Earnly automated tests`, pull_request)
- Failed job: `150361071097` (`smoke (mobile-webkit, shard 2/3)`)
- Deterministic failure: `tests/neon-slice.spec.js:330` failed on the initial attempt and Playwright retry. After the test-triggered result, clicking `#sliceStart` did not hide `#sliceOverlay`; `#sliceCoach` remained hidden.
- Other exact-head evidence: Neon Slice polish QA passed; simulation/contracts, desktop Chromium, mobile WebKit shards 1/3 and 3/3, and the native simulator workflow passed.
- Recovery state: corrective actions 1 and 2 are spent. The unused transient rerun is not applicable because the same product/test behavior reproduced twice; rerunning would conceal a known failure.

## Exact next action

Justin must authorize one additional narrowly scoped correction for PR #628. The correction may only repair replay-start state so the overlay closes and the first-swipe coach resets, then run the affected Neon Slice test and every applicable exact-head check. Do not merge or begin the separate 3D visual-overhaul task until PR #628 is green, merged, deployed, and verified live.
