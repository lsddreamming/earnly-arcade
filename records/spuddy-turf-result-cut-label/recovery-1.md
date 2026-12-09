# Recovery slot 1 — transient main QA rerun

- Date: 2026-12-09.
- Linked blocked release: Spuddy Turf result cut-label, PR #618, merge/main SHA `18d3e1644d10ad29e36fb4b6a440548bb808ad78`.
- Exact failed run: Earnly automated tests push run 48268262144, attempt 1, head `18d3e1644d10ad29e36fb4b6a440548bb808ad78`.
- Failed job: mobile WebKit shard 3/3, job 148179124543. Simulation/contracts, desktop Chromium, and WebKit shards 1/3 and 2/3 passed. All six specialized main push workflows passed.
- Log evidence: unrelated Coin Catch and Brick Breaker tests failed during page navigation to local HTTP pages, waiting for `load` until the 60-second test timeout. This occurred across multiple pages and retries while the server returned HTTP 200 for those routes. No game assertion failed. This is consistent with a transient overloaded browser/page-load gate.
- Pages workflow run 48273988753 was skipped after failed main QA; no deployment or live release is claimed.
- Recovery budget: this claims the sole transient rerun. Zero code corrections used. No new task or game begins.

## Exact next action

Reverify run 48268262144 is still failed attempt 1, with no concurrent attempt, then rerun only failed job 148179124543 once through GitHub. Record the result under `recovery-1-result.md`. Await the rerun outcome and re-evaluate main QA, Pages publication, live checks, and post-deployment WebKit. If the rerun fails, diagnose it and use only separately scoped, atomic correction under the remaining budget where a safe fix is supported.