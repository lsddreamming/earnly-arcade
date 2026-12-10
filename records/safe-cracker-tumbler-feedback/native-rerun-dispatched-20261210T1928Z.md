# Safe Cracker PR #625 — native rerun dispatched

- Observed: 2026-12-10 19:28 UTC.
- Justin's single native CI rerun authorization was atomically recorded in `native-rerun-approved-20261210T192730Z.md`.
- GitHub accepted the scoped rerun request for cancelled job 149390585603 only.
- Same workflow run 48613122459 is now queued on attempt 2 with replacement `simulator-build` job 149445209299.
- Exact PR head remains `1199d524cb59cc14053b38d93a5be577c18864b6`; all 18 other checks previously passed.
- Exact next action: await job 149445209299. Do not trigger another rerun. If it succeeds, reverify current head/base, reviews, threads, rules and all applicable checks before a normal expected-head merge; then verify descendant main QA, authoritative Pages, live Safe Cracker root/`www`, navigation and post-deploy WebKit. If it fails or is cancelled, preserve evidence and stop because no further retry/correction is authorized.
