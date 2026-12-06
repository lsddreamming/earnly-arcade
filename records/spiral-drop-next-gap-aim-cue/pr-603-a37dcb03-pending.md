# PR 603 pending exact-head checks

- Date: 2026-12-06
- Pull request: #603
- Repository: `lsddreamming/earnly-arcade`
- Branch: `automation/queue-spiral-drop-next-gap-aim-cue`
- Base: `main`
- Expected head: `a37dcb0381190af00e4e585eebc63de219d70e77`
- Base at open: `e353acc2031a1f874ba6cd7ea5e59a1f795164b9`
- Changed paths: `spiral-drop-game.js`, `www/spiral-drop-game.js`, `spiral-drop.css`, `www/spiral-drop.css`, `tests/spiral-drop.spec.js`, `docs/development-continuation.md`
- Pre-PR evidence: JavaScript and Playwright files parse; root/`www` game scripts and styles are byte-identical; the commit was created atomically from the claimed base with expected-head ref protection.
- Enrollment comment ID: `7455453051`
- Applicable exact-head workflow runs: Spiral Drop polish QA `47635546932`, Spuddy Turf QA `47635546937`, Tower architecture QA `47635546948`, Earnly automated tests `47635546952`, Earnly iOS native build `47635546934`, Neon Slice polish QA `47635546935`, Arcade trio polish QA `47635546984`, Safari save clarity QA `47635546908`; all are queued or in progress on attempt 1.
- Effective rule: active repository ruleset `Protect main` requires a pull request, strict up-to-date head, and successful `simulation-and-contracts`, desktop Chromium smoke, and all three mobile WebKit shards; deletion and non-fast-forward updates are forbidden.
- Status: pending required exact-head workflows and branch-rule evaluation; no recovery slot used.
- Exact next action: on the next GitHub wake, refetch `docs/development-continuation.md` and durable state, verify PR #603 still has exact head `a37dcb0381190af00e4e585eebc63de219d70e77` and base `main`, then evaluate all eight exact-head workflow runs, their jobs, reviews, statuses, mergeability and the active `Protect main` ruleset. Do not rerun, correct, merge or notify while checks are pending.
