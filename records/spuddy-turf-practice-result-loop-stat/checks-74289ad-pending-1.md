# PR #623 exact-head checks — pending

- Observed: 2026-12-10 UTC.
- Repository/PR: `lsddreamming/earnly-arcade#623`; same-repository, open, non-draft, mergeable.
- Exact head: `74289ad223adba747437ff1f40e5b06b3ad7a66a`; base: `main` at `9e92f3d318a516ba991616b03c6f79d460b895ab`.
- Scope: six expected paths only; enrollment comment `7578739985`; no reviews or unresolved review threads.
- Rules: active `Protect main` ruleset `28564909` requires strict up-to-date status checks for `simulation-and-contracts`, desktop Chromium, and all three mobile WebKit shards; no bypass actor is available.
- Exact-head runs: Earnly automated tests, Spuddy Turf QA, native simulator, Tower architecture, Memory polish, Safari save clarity, Arcade trio polish, and Neon Slice polish are registered for the pull-request event. Some desktop jobs have succeeded; required core jobs, native simulator, Spuddy Turf WebKit, and other applicable macOS jobs remain queued or in progress.
- Recovery use: none.
- Exact next action: wait for every applicable run and latest-attempt job on exact head `74289ad223adba747437ff1f40e5b06b3ad7a66a` to complete. Do not rerun, repair, merge, deploy, claim another task, or notify while pending. On the next wake-up, refetch main control/state, PR base/head, rules, reviews, commit statuses, workflow runs, and jobs; if all gates pass, create the atomic merge claim before a normal expected-head merge.
