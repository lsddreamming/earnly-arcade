# Recovery 1 — one proven-transient main QA rerun

- Task: `spuddy-turf-island-makeover`
- Repository: `lsddreamming/earnly-arcade`
- Claimed at: 2026-12-05T18:26:00Z
- Exact merge/main SHA: `06866784e27eb9082599ce306050ee12a3a70323`
- Workflow: `Earnly automated tests` run 47548611655, attempt 1, completed failure
- Failed job: mobile WebKit shard 2/3 job 145762865959; one unrelated Daily Gift asynchronous timing test failed while 218 tests passed
- Cancelled job: mobile WebKit shard 1/3 job 145762865940; GitHub canceled the active step at the 50-minute run limit after runner execution was much slower than the identical-tree PR run
- Successful gates preserved: simulation/contracts, desktop Chromium, mobile WebKit shard 3, all game-specific QA and all other applicable exact-merge workflows
- Exact-tree evidence: PR head and merge both use tree `91f29fc051f2468ba5a162740f5a91b8849b3fa7`; the same shard 2 Daily Gift test and complete shard 1 both passed on the PR run
- Classification: proven transient CI behavior unrelated to the approved Spuddy Turf paths
- Recovery budget before action: 0 of 1 transient reruns; 0 of 2 total corrective actions
- Authorized action: exactly one run-level “re-run failed jobs” request for run 47548611655. Do not change code or retry again under this claim.

## Exact next action

Re-read this task directory, current main, run 47548611655 and exact-merge workflow runs. If another attempt or recovery exists, do not request a duplicate. Otherwise submit one run-level failed-job rerun. Reconcile the response and newest attempt through GitHub, then create `recovery-1-result.md`. Wait for all applicable jobs. If attempt 2 is not fully successful or omits a required cancelled job, classify it before any second corrective action; never bypass or publish from a failed/ambiguous run.
