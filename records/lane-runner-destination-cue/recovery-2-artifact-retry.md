# Recovery 2 — artifact-only WebKit retry

- Task: `lane-runner-destination-cue`
- PR: #600
- Exact head: `6660d3218b37789b9aed83d9f1a8c1f5e0986e81`
- Workflow: Earnly automated tests
- Workflow run: `47595890970`
- Original failed job: `145912732391` — `smoke (mobile-webkit, shard 2/3)`
- Failure classification: GitHub artifact-service timeout in `Upload game discovery previews`; every gameplay, contract, Lane Runner destination-cue, catalog, and smoke test in the job completed successfully before the upload failure.
- Recovery action: one targeted re-run of the failed job only.
- Verified retry: run attempt `2`, replacement job `145923000574`, exact head unchanged, in progress.
- Recovery slots used: 2.
- Exact next action: wait for attempt 2 to finish, then re-verify the exact-head workflow/job matrix, active main ruleset, reviews, PR head/base, and current main SHA. Do not retry or correct again unless the checked-in control file explicitly authorizes another bounded slot.
