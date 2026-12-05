# Blocker: games-favorites-empty-state main QA instability

- Task: `games-favorites-empty-state`
- Pull request: #590
- Merge SHA: `e01882d82e70834f72a29b0b784cdc4378c58af9`
- Workflow: Earnly automated tests
- Run: `47449342391`
- State: blocked
- Recorded at: `2026-12-05T01:29Z`

## Verified evidence

PR #590 merged normally after all applicable exact-head checks passed. On the exact merge SHA, main QA failed only mobile WebKit shard 2/3.

Attempt 1 failed the Neon Drift offline-cache launch test after both the initial test and Playwright retry timed out waiting for navigation. The one permitted transient failed-job rerun was claimed in `recovery-1.md`.

Attempt 2 did not reproduce Neon Drift. It instead failed the unrelated Neon Slice personal-best result assertion after Playwright's internal retry; the unrelated Daily Gift message assertion also failed once and then passed on retry. The remaining 217 tests passed. This changing failure set is unclassified mobile-WebKit CI instability, not evidence that the Favorites empty-state change regressed those features.

The single transient rerun is consumed. The control file says to stop for unclassified infrastructure and forbids weakening tests or creating duplicate attempts. Pages-after-QA run `47461248688` was skipped, so no authoritative deployment exists for the merge.

## Exact blocker requiring Justin

A separately authorized CI-stabilization decision is required before changing unrelated Neon Slice, Daily Gift, or shared test infrastructure. The current task's brief does not permit that scope expansion.

## Exact next action

Do not rerun, merge, deploy, or start another improvement while this blocker remains active. Await Justin's authorization for a bounded CI-stabilization task. After such a task is independently tested and merged, require successful main QA for the exact Favorites merge or a verified descendant, then correlate the authoritative Pages deployment and perform live root/`www` plus post-deploy mobile-WebKit verification before completing this queue item.
