# Corrected-head checks progress 7

- Date: 2026-12-06
- Pull request: #603
- Corrected exact head: `aadb2b22d80fa3f98246be87bd509157cac5ed39`
- PR state: open, non-draft, same-repository, based on unchanged `main` commit `e353acc2031a1f874ba6cd7ea5e59a1f795164b9`, mergeable but blocked by pending required checks.
- Corrected-head checks: 21 total; 18 successful and 3 in progress, with no queued, failed or cancelled jobs.
- Workflow conclusions: every applicable focused workflow succeeded on attempt 1. In Earnly automated tests run `47635875660`, `simulation-and-contracts` and required desktop Chromium smoke are successful.
- Remaining required checks: mobile WebKit smoke shards 1/3 `146038990947`, 2/3 `146038991159`, and 3/3 `146038991204` remain in progress on the corrected exact head.
- Reviews: none required or submitted. The active `Protect main` ruleset requires all three remaining WebKit shards, so merge is correctly blocked.
- Recovery budget: correction slot 1 of 2 remains consumed; no rerun slot used.
- Exact next action: on the next GitHub wake, refetch the control file and durable state, verify PR #603 remains open at corrected head `aadb2b22d80fa3f98246be87bd509157cac5ed39` against unchanged `main`, then inspect Earnly automated tests run `47635875660` and mobile WebKit shards 1/3, 2/3 and 3/3. Stay quiet and do not rerun, correct, merge or notify while any shard remains pending.
