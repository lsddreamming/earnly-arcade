# Recovery 2: mobile-webkit-ci-stability

- Task: `mobile-webkit-ci-stability`
- Pull request: #591
- Head before action: `d82c37f3aa99c826cf1017ad1a3e9e982fd085d7`
- Failed workflow: `47463295141`
- Failed jobs: `145494118309` mobile WebKit shard 2/3; `145494118431` desktop Chromium
- Claimed at: `2026-12-05T02:22Z`
- Action: one scoped test-harness correction in `tests/mobile-density.spec.js`

Both failed jobs reproduce the same cross-tab Daily Gift assertion. The test waits until after the second tab acts before checking the first tab's lost-receipt error, allowing normal focus/status refresh to clear it. It then requires the second tab's confirmed success message to be empty, which contradicts this task's approved persistent-confirmation behavior and the earlier targeted coverage.

Change only the test ordering and assertions: verify the first tab's lost-receipt error before the second tab acts; then require the recovered second tab to show `+10 Arcade Coins added` and retain it beyond the former 2.2-second auto-clear window. Preserve the single claim key, unchanged balance, claimed state, reload reconciliation, reward amount, product code, retries, and timeouts.

## Exact next action

Update only `tests/mobile-density.spec.js` on `automation/queue-mobile-webkit-ci-stability`, verify the resulting exact diff and head, record the recovery result, then require a fresh full exact-head workflow set. Do not manually rerun the failed workflow.
