# Recovery 2 — PR #621 exact head
- Claimed: 2026-12-09.
- Owner: event development coordinator.
- Failing head: `29c00e7472bee511b6b36637040b5e9364c7cd76`.
- Core run 48372915792: desktop job 148550498123 and mobile WebKit shard 3 job 148550497892 fail the legacy single-attempt bonus test in `tests/smoke.spec.js:981`; Safe Cracker now requires a complete alternating combination. Mobile WebKit shard 1 job 148550497957 fails `tests/safe-cracker.spec.js:25` because its fake-clock hold assertion advances beyond the timeout lock. Shard 2 and simulation passed. Native run 48372915894 failed on external artifact upload timeouts.
- Scope: update only those two Safe Cracker fixtures to exercise a full safe sequence and deterministic locked-feedback boundaries, preserving the bonus, one-life timeout, duplicate-input and settlement assertions. Do not alter gameplay, rewards, security or the CI gates.
- Budget: corrective action 2 of 2; zero of one transient reruns used. New head must receive fresh exact-head checks; if native artifact upload alone times out again, use at most the one proven-transient rerun after an atomic record.
- Exact next action: update the two test files on the existing PR branch, check focused tests and all applicable exact-head workflow jobs before any protected merge.
