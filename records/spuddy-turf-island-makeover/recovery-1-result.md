# Recovery 1 result — attempt 2 pending

- Task: `spuddy-turf-island-makeover`
- Repository: `lsddreamming/earnly-arcade`
- Recorded at: 2026-12-05T18:27:00Z
- Exact merge/main SHA: `06866784e27eb9082599ce306050ee12a3a70323`
- Recovery claim: `recovery-1.md`
- Action: one run-level “re-run failed jobs” request for `Earnly automated tests` run 47548611655
- GitHub response: `success: true`
- Reconciled run: run 47548611655 is attempt 2, queued, with no conclusion
- New required retry jobs:
  - mobile WebKit shard 1/3 job 145779077196 — queued
  - mobile WebKit shard 2/3 job 145779077542 — in progress
- Exact-merge gates shown successful in attempt 2:
  - mobile WebKit shard 3/3 job 145779078615
  - `simulation-and-contracts` job 145779078893
  - desktop Chromium job 145779079191
- Recovery budget used: 1 of 1 transient reruns; 1 of 2 total corrective actions
- No code, tests, rules, deployment or product scope changed

## Exact next action

Refetch current main, run 47548611655 attempt 2 and its latest jobs. Wait while either retried WebKit shard is pending. Require both new jobs to succeed. If any required job fails, is cancelled or is ambiguous, preserve its logs and classify it before considering the remaining corrective-action slot; the transient rerun allowance is exhausted. Only after attempt 2 and every applicable exact-merge workflow are successful may the coordinator verify the authoritative `Publish Earnly Pages after QA` run, deployment, post-deploy WebKit and live root/`www` match.
