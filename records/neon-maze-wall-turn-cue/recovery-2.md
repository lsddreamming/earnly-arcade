# Recovery 2 — desktop arrow test targeting

- PR #617 at exact head `c331ed62c4409a7777921578c5655d16602a6396`; main `5526f697fdd502e78e9edda24f0fac172c6bbfd0`.
- Core run 48154612539: simulation/contracts and all three mobile WebKit shards passed; required desktop Chromium job 147790599226 failed only the two new Neon Maze root/`www` cases. Its exact log shows `Right` resolved, visible and enabled but outside the desktop viewport, so Playwright `.click()` timed out; 658 other desktop tests passed. The initial wall cue assertions succeeded.
- Scoped correction: in the focused smoke regression, dispatch the normal `pointerdown`/`pointerup` sequence to Right and the later Up direction rather than asking Playwright to scroll/click a deliberately off-screen active-game control. Keep UI assertions for wall feedback, chip/life/plays, same-wall reattempt and pause. Do not alter product behavior, viewport CSS, or weaken checks.
- This is corrective action 2 of 2 across the task; no transient rerun. Require fresh exact-head all applicable workflows/jobs before merge. If failures persist, stop with exact blocker.
