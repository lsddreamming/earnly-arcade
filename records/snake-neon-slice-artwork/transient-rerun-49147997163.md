# Reserved transient failed-job rerun — 2026-12-13

Task: `snake-neon-slice-artwork`, PR #634, merged exact main `6447fdeedb591e2a10b9febb440fae043dc1a54b`.
Run: 49147997163, `Spuddy Turf QA`, attempt 1. Failed job 151188083717, Ubuntu 24.04 desktop Chromium.
Evidence: Playwright browser dependency installation aborted because Microsoft Ubuntu apt InRelease returned HTTP 403. The failure was before tests; the other two jobs in this run passed. See `main-qa-infra-failure.md`.
Action: one `rerun-failed-jobs` request for this exact run only. This consumes the task's one proven transient CI rerun slot. Do not send another rerun request for this run. Inspect attempt 2 and its jobs before deciding whether a corrective PR is justified. No test or security gate is disabled. Core main QA remains in progress and Pages is pending.
