# PR #615 checks — core WebKit failure

- Verified exact PR head `eaa5ed2dd66711600426488d5e67fb9e8623df85`, unchanged base/main `72e6e7f1a1fdb12d9978af73cbd1f0ea0fc77d9b`, and the same open queue PR #615.
- Earnly automated tests run 48089435962 attempt 1 completed `failure`. Simulation/contracts job 147558731594, desktop Chromium 147558732432, and mobile WebKit shards 2/3 (147558732540) and 3/3 (147558732327) succeeded. Required shard 1/3 job 147558732269 failed.
- Job logs show `tests/daily-results.spec.js:61` timed out at 60 seconds on both first attempt and Playwright retry while following the results room link to World's Decor Catalog. The same job marked `tests/crystal-command.spec.js:92` flaky after its alert assertion failed once and passed on retry. These files are outside the four PR paths. The prior base's main QA run 48069029896 passed, but that alone does not prove the current timeout transient.
- The separate applicable iOS run 48089436118 ended workflow failure with its only simulator job 147558709294 cancelled before any steps and no available logs. Its cause is still unclassified.
- All other applicable PR workflows succeeded. Current merge state is blocked. No recovery slot, rerun, correction, merge, deployment or notification was attempted.
- Exact next action: inspect the failed WebKit trace/artifact and current native run status to classify both failures. Use an atomic recovery slot only for a supported bounded action; do not merge, weaken tests, bypass native or branch rules, or start another game while this gate remains unresolved.
