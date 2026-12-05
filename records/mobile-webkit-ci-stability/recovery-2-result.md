# Recovery 2 result: mobile-webkit-ci-stability

- Task: `mobile-webkit-ci-stability`
- Pull request: #591
- Previous head: `d82c37f3aa99c826cf1017ad1a3e9e982fd085d7`
- Corrected head: `2177bd1196a68275389a099bcc1c0c90ede32424`
- Initial failed workflow: `47463295141`
- Final verification workflow: `47467207681`
- Final failed jobs: `145506834562` desktop Chromium; `145506834599` mobile WebKit shard 2/3
- Result state: correction-failed-recovery-exhausted
- Recorded at: `2026-12-05T02:59Z`

Recovery 2 changed only `tests/mobile-density.spec.js`: it observes the lost-receipt error before another tab can trigger normal focus/status refresh, then requires the recovered tab's successful `+10 Arcade Coins added` confirmation to remain visible beyond the former 2.2-second auto-clear window. The test still verifies one stable claim key, exactly two idempotent requests, unchanged 50-coin balance, claimed state, and reload reconciliation.

The final exact-head core workflow `47467207681` passed simulation/contracts and mobile WebKit shards 1/3 and 3/3, but desktop Chromium and mobile WebKit shard 2/3 both failed the same assertion, including each built-in retry: `tests/mobile-density.spec.js:493` expected the first tab's `Couldn’t confirm` message while the status region remained empty for the full assertion window. Every specialized exact-head workflow passed. The result is not a proven transient infrastructure failure, so no rerun is permitted.

Both approved corrective slots are now used. PR #591 was not merged and no deployment was started.

## Exact next action

Leave PR #591 open and unchanged. Wait for Justin to authorize one additional narrowly scoped corrective slot to diagnose and correct only the remaining Daily Gift lost-receipt test/interaction, or for direction to close PR #591 without merging. Do not rerun, push, merge, or deploy before that authorization.
