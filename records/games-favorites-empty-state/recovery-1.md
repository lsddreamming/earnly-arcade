# Recovery 1 claim: games-favorites-empty-state

- Task: `games-favorites-empty-state`
- Pull request: #590
- Merge SHA: `e01882d82e70834f72a29b0b784cdc4378c58af9`
- Failed workflow run: `47449342391`
- Failed job: `145446821412` — `smoke (mobile-webkit, shard 2/3)`
- Recovery classification: proven transient CI timeout
- Recovery slot: 1 of 1 allowed transient reruns
- Claimed at: `2026-12-05T00:35Z`

## Evidence

The only failing test was `tests/neondrift.spec.js:39` (`Neon Drift starts offline from the Arcade cache before its first visit`). Both the initial Playwright attempt and its internal retry timed out while `page.goto` waited for the offline navigation load event. The job completed 218 other tests successfully.

This test and the entire mobile WebKit shard 2/3 passed on PR #590's exact head `4b179cc9d5d7ec7ca1606ecb20806d0f33f77516` in run `47442069624`, job `145422078795`. The merge commit contains that exact head as its second parent and `main` remains at `e01882d82e70834f72a29b0b784cdc4378c58af9`. The other three main browser jobs, every other applicable main workflow, and 218 tests in this shard passed. No product assertion failed, and the failure is outside the Favorites empty-state brief.

## Authorized action

Rerun only failed job `145446821412` through GitHub. Do not change code, weaken tests, rerun successful jobs, create a duplicate workflow, or publish while the rerun is pending.

## Exact next action

After triggering the single job rerun, record the returned outcome in `recovery-1-result.md`. On the next wake-up, verify the new attempt and all exact-merge jobs. If the rerun succeeds, continue to the authoritative Pages workflow and live verification. If it fails again or produces a different unclassified failure, stop recovery and record the exact blocker without another retry.
