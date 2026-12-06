# Recovery 1 claim — Coin Catch clustered strike feedback

- Task: `coin-catch-clustered-strike-feedback`
- PR: #602
- Failing exact head: `5a4182646ad3e3401706dc38accdba1521132289`
- Workflow run: `47622005425` (`Earnly automated tests`, pull_request, attempt 1)
- Job: `145994967017` (`smoke (desktop-chromium, shard 1/1)`)
- Recovery slot: 1 of at most 2 total corrective actions; transient reruns used: 0

## Proven diagnosis

The Coin Catch runtime cases and the newly added clustered-feedback tests pass. The only desktop failure is the existing source-text contract at `tests/smoke.spec.js:1034-1035`, which requires the removed pre-change strings:

- singular missed coins immediately calling `addMiss(1,...)` inside the drop loop;
- bombs calling `addMiss(2,...)` without the new explicit `'bomb'` feedback kind.

The approved implementation intentionally aggregates same-frame missed coins after the loop and explicitly preserves bomb feedback with `addMiss(2,...,'bomb')`. The existing behavioral assertions in the same test still prove one strike, two bomb strikes, a five-strike limit, and continued play.

## Bounded corrective action

Update only the stale source-text assertions in `tests/smoke.spec.js` to require the new same-frame aggregation and explicit bomb-kind calls, while retaining the prohibition on instant bomb death. Do not alter gameplay, strike math, rewards, controls, workflow configuration, or protections. Commit normally to the existing queue branch, then require fresh exact-head workflows. No rerun of the failed old head.
