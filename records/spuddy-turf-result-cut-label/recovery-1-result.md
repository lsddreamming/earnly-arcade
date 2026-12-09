# Recovery slot 1 result — rerun queued

- Date: 2026-12-09.
- Linked release: PR #618, merge/main SHA `18d3e1644d10ad29e36fb4b6a440548bb808ad78`.
- After atomically claiming `recovery-1.md`, GitHub still reported Earnly automated tests push run 48268262144 failed at attempt 1 with only job 148179124543 (mobile WebKit shard 3/3) failed.
- One GitHub rerun request targeted that failed job only and returned success.
- GitHub now reports run 48268262144 at attempt 2, queued, with new shard 3/3 job 148201174071 queued. The sole transient rerun budget is consumed; no code correction used.
- The original Pages publish run was skipped, so the release remains unverified and unpublished at this merge.

## Exact next action

Refetch main control, journal, current main, run 48268262144 and all its latest-attempt jobs. Await completion of attempt 2. If successful, require authoritative Pages publication correlated to this merge, then live routes/assets/navigation and post-deployment mobile WebKit. If failed, diagnose the exact new failure and evaluate a separately scoped atomic repair within the remaining two correction slots; do not retry this run again or notify as live.