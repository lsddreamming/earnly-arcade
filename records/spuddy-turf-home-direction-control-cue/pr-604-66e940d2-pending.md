# PR 604 pending exact-head checks

- Date: 2026-12-06
- Pull request: #604
- Repository: `lsddreamming/earnly-arcade`
- Branch: `automation/queue-spuddy-turf-home-direction-control-cue`
- Base: `main`
- Expected head: `66e940d24cdca02e91b72319443f487bc550696a`
- Base at open: `a108e84a1aa30d7ada12082ca3cbbde1a03cdfca`
- Changed paths: `spuddy-turf.js`, `www/spuddy-turf.js`, `spuddy-turf.css`, `www/spuddy-turf.css`, `tests/spuddy-turf.spec.js`, `docs/development-continuation.md`
- Pre-PR evidence: JavaScript and Playwright files parse; root/`www` game scripts and styles are byte-identical; the branch is exactly one commit ahead of the claimed base with no unrelated paths; the commit was created atomically and the branch ref advanced with expected-head protection.
- Enrollment comment ID: `7457223219`
- Applicable exact-head workflow runs: Arcade trio polish QA `47648201745`, Earnly automated tests `47648201726`, Earnly iOS native build `47648201746`, Tower architecture QA `47648201953`, Memory polish QA `47648201780`, Safari save clarity QA `47648201806`, Neon Slice polish QA `47648201760`, Spuddy Turf QA `47648201782`; all are queued or in progress on attempt 1.
- Effective rule: active repository ruleset `Protect main` requires a pull request, strict up-to-date head, and successful `simulation-and-contracts`, desktop Chromium smoke, and all three mobile WebKit shards; deletion and non-fast-forward updates are forbidden and no bypass is available.
- Status: pending required exact-head workflows and branch-rule evaluation; no recovery slot used.
- Exact next action: on the next GitHub wake or hourly continuation, refetch `docs/development-continuation.md` and durable state, verify PR #604 still has exact head `66e940d24cdca02e91b72319443f487bc550696a` and base `main`, then evaluate all eight exact-head workflow runs, their jobs, reviews, statuses, mergeability and the active `Protect main` ruleset. Do not rerun, correct, merge or notify while checks are pending.
