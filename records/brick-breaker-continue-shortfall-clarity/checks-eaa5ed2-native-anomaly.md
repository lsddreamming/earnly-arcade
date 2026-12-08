# PR #615 checks — native run anomaly

- GitHub bot comment 7521684882 pointed to iOS native build run 48089436118; verified the run directly for PR head `eaa5ed2dd66711600426488d5e67fb9e8623df85`.
- Run 48089436118 attempt 1 completed with workflow conclusion `failure`, while its sole `simulator-build` job 147558709294 concluded `cancelled`, recorded no steps, and its logs endpoint returned BlobNotFound. It had been queued since 15:06 UTC and ended 15:24 UTC. Cause is not yet classified; do not infer a code failure or use the transient rerun slot from the relay comment alone.
- `.github/workflows/ios-native-build.yml` on main applies to changed `www/**` and uses a per-PR concurrency group with cancel-in-progress; no second run appeared in the workflow's branch listing at this read. The exact cause of cancellation remains uncertain.
- Core Earnly automated tests run 48089435962 is still in progress: simulation/contracts succeeded, while desktop Chromium and all three mobile WebKit shards are in progress. Other applicable PR suites succeeded as recorded previously.
- PR #615 remains open, non-draft and blocked at unchanged head and base/main. No rerun, code correction, merge, deployment or notification was attempted.
- Exact next action: await core QA and recheck whether a later native attempt supersedes the cancelled job. If none does, diagnose the cancellation with fresh GitHub run/job evidence and claim an unused `recovery-1.md` slot only if a transient retry is supported by evidence; otherwise record an exact blocker without bypassing the applicable native gate.
