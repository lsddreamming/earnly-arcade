# Corrected-head checks progress 6

- Date: 2026-12-06
- Pull request: #603
- Corrected exact head: `aadb2b22d80fa3f98246be87bd509157cac5ed39`
- Verified relay: comment `7455573040` correctly identifies successful corrected-head Arcade trio polish QA run `47635875689`, attempt 1.
- PR state: open, same-repository, based on `main`, mergeable but blocked by pending corrected-head required checks.
- Corrected-head checks: 21 total; 17 successful and 4 in progress, with no queued, failed or cancelled jobs.
- Workflow conclusions: Spiral Drop polish QA `47635875653`, Tower architecture QA `47635875654`, Arcade trio polish QA, Safari save clarity QA, Earnly iOS native build, Spuddy Turf QA, Memory polish QA and Neon Slice polish QA all succeeded on attempt 1.
- Remaining workflow: Earnly automated tests `47635875660` is in progress. Its `simulation-and-contracts` job is successful; required desktop Chromium smoke and all three mobile WebKit shards are in progress.
- Reviews: none required or submitted. Active `Protect main` ruleset remains enforced, and the four running required smoke contexts prevent merge.
- Recovery budget: correction slot 1 of 2 remains consumed; no rerun slot used.
- Exact next action: on the next GitHub wake, refetch the control file and durable state, verify PR #603 remains open at corrected head `aadb2b22d80fa3f98246be87bd509157cac5ed39` against `main`, then inspect Earnly automated tests run `47635875660`, its four required smoke jobs, reviews, mergeability and active rules. Stay quiet and do not rerun, correct, merge or notify while any required smoke job remains pending.
