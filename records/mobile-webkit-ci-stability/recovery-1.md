# Recovery 1: mobile-webkit-ci-stability

- Task: `mobile-webkit-ci-stability`
- Pull request: #591
- Failed head: `3ae3d426ef438711692f0747ed4689f69dbffc15`
- Failed workflow: Neon Slice polish QA `47462368140`
- Failed jobs: desktop Chromium `145490758088`; mobile WebKit `145490758321`
- Action type: scoped corrective commit
- State: claimed
- Claimed at: `2026-12-05T01:44Z`

## Verified diagnosis

Both browser jobs failed both result-reason cases after their internal Playwright retries. The test invoked `Game.slice()` or `Game.step()` directly between animation frames. That moved the engine to `over` before the page frame entered its `state === 'running'` block, so the private UI `result()` renderer was never called and `#sliceOverlay` correctly remained hidden. This is a deterministic test-harness error introduced on the current PR head, not infrastructure.

## Bounded correction

Keep the real engine transitions, but schedule them for the next real game-loop step: install a one-shot instance step for the bomb case that restores the original step then calls the engine's real slice method; for the missed-items case, leave the prepared third miss for the normal engine step. The page frame then observes the transition and invokes the production result renderer naturally.

Do not retry the failed workflow manually. Push one corrective commit and require fresh exact-head workflows.

## Exact next action

Update only `tests/neon-slice.spec.js` as described, re-read PR #591 and its exact head, record the new head and wait for every fresh applicable workflow/job.
