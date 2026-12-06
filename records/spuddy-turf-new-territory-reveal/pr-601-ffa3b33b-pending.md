# PR #601 pending exact-head checks

- Observed: 2026-12-05 23:11 America/Chicago
- Pull request: https://github.com/lsddreamming/earnly-arcade/pull/601
- Repository: lsddreamming/earnly-arcade
- Base: `main` at `10507d8a8db713fd46ea2ca994073e82e70ca2e8`
- Head: `automation/queue-spuddy-turf-new-territory-reveal` at `ffa3b33b4cf782b5243a93103ba6c904bf3f4c8e`
- State: open, same-repository, non-draft, mergeable, blocked on checks
- Enrollment: top-level relay marker posted as issue comment `7452077088`
- Scope verification: seven files only — the queue control row, root/`www` Spuddy Turf engine and renderer mirrors, and focused engine/browser tests.
- Local verification: `node --test tests/spuddy-turf-engine.cjs` passed 12/12; root/`www` engine and renderer assets matched; JavaScript syntax and diff checks passed. Local Playwright execution was unavailable because this runner could not obtain or launch a browser; no recovery slot was consumed because hosted exact-head browser jobs started normally.

## Exact-head workflow evidence

All observed runs are pull-request runs associated with PR #601 and exact head `ffa3b33b4cf782b5243a93103ba6c904bf3f4c8e`:

- Earnly automated tests: run `47611800586`, pending
- Spuddy Turf QA: run `47611801155`, pending
- Earnly iOS native build: run `47611801153`, pending
- Safari save clarity QA: run `47611801144`, pending
- Memory polish QA: run `47611800596`, pending
- Neon Slice polish QA: run `47611800592`, pending
- Arcade trio polish QA: run `47611800622`, pending
- Tower architecture QA: run `47611800587`, pending

One observed Tower architecture Ubuntu job had completed successfully; all remaining required jobs were queued or in progress. No failure, retry, merge, deployment, or notification action is warranted.

## Exact next action

On the next webhook wake-up, refetch the control file and durable state, verify PR #601 still has exact head `ffa3b33b4cf782b5243a93103ba6c904bf3f4c8e`, then reconcile every applicable workflow job, commit status, review, and effective branch rule. If all exact-head gates pass and `main` has not advanced incompatibly, atomically claim the merge for that head and use only the normal expected-head GitHub merge. Otherwise persist only genuinely new evidence or use the next bounded recovery slot for a proven in-scope failure.
