# Perfect Drop 3D recovery slot 1

- PR: #606, same-repository head `802cb85fe73e29ce1bcb6af28081d4a2bacf8528`, base `ca960c0f6bf4753ba8acc567bd6788ca781b5b24`.
- Required `Earnly automated tests` run `47675135583` attempt 1 cancelled only mobile WebKit shard 3/3, job `146163062724`; all other jobs passed.
- The trusted main `playwright.yml` limits smoke jobs to 50 minutes. The shard completed all preceding steps and reached 201 of 220 broad smoke tests before the job limit cancelled it. No failing assertion is shown. This is a reproducible time-budget issue for the required suite, not evidence that remaining tests passed.
- Bounded corrective action: raise only the smoke job timeout from 50 to 60 minutes on #606's existing branch. Retain all tests, all three mobile shards, branch rules, and review gates. Require fresh exact-head CI after the change. Do not rerun the old cancelled job.
- PR #607 is a separate Paddle Rally task already recorded to wait until #606 is published and verified; do not merge or advance it now.

Exact next action: update the existing #606 branch workflow timeout once, then inspect fresh exact-head workflow/job results. Record the outcome in `recovery-1-result.md`. Do not merge while required jobs are pending.
