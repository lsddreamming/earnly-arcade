# PR #625 opened event reconciliation

- Recorded: 2026-12-10
- Delivery: `5512c73c-f4b1-11f1-963c-d5b87cdbca1c`
- Verified event target: `lsddreamming/earnly-arcade` PR #625
- Event action: opened
- PR state: open, non-draft, same repository, mergeable but blocked pending checks
- Base: `main` at `4380ef0be10a10c0af4b5580df92843b91aa04df`
- Head: `automation/queue-safe-cracker-tumbler-feedback` at `5cbfc8e9bbb0b6f97d8a9fa3025e8b80a735fc2f`
- Active ruleset: Protect main #28564909; strict status checks, zero approval requirement, no bypass actors
- Required contexts: simulation/contracts, desktop Chromium, and mobile WebKit shards 1/3, 2/3 and 3/3
- Passed jobs observed: simulation/contracts plus the completed Linux jobs in Memory polish, Neon Slice polish, Safari save clarity, Spuddy Turf, Tower architecture and Arcade trio polish
- Pending jobs observed: core desktop Chromium; core mobile WebKit shards 1/3, 2/3 and 3/3; macOS/mobile jobs in the applicable auxiliary workflows; iOS simulator build
- Recovery use: none
- Duplicate action check: no second branch, PR, retry, merge or deployment created
- Exact next action: wait for the existing exact-head workflow attempts to finish. On the next trusted wake, re-fetch PR/base/head, all run jobs, check runs, ruleset and reviews. Merge only after every applicable exact-head job is successful and the strict base remains unchanged; otherwise diagnose the first conclusive failure within the bounded recovery budget.
