# Exact-main QA progress 1

- Date: 2026-12-06
- Pull request: #604
- Merge commit: `e98d9e601b743788b692fdcd492283bd61e22244`
- Verified events: the PR #604 merge event matches the recorded expected-head merge. Bot comment `7457770555` belongs to already-completed PR #603 and merge `a108e84a1aa30d7ada12082ca3cbbde1a03cdfca`; it is stale relay evidence and was ignored.
- Main state: `main` resolves exactly to `e98d9e601b743788b692fdcd492283bd61e22244`; PR #604 is closed and merged with corrected head `402fdebde0992aba2812a6830a8380ad06e66dd9`.
- Exact-main workflows: Earnly automated tests `47652203728`, Arcade trio polish QA `47652203715`, Tower architecture QA `47652203667`, Memory polish QA `47652203692`, Neon Slice polish QA `47652203675`, Spuddy Turf QA `47652203686`, and Safari save clarity QA `47652203727` are queued or in progress.
- Exact-main jobs: `simulation-and-contracts` and six focused desktop jobs have passed. Desktop Chromium smoke, all three mobile WebKit smoke shards, both remaining Turf WebKit jobs, and the remaining focused WebKit jobs are pending. No exact-main job has failed or been cancelled.
- Recovery budget: correction slot 1 of 2 consumed before merge; no workflow rerun slot used.
- Exact next action: on the next GitHub wake, refetch the control file and durable state, verify `main` still contains merge `e98d9e601b743788b692fdcd492283bd61e22244`, then require all seven exact-main workflows and every job to conclude successfully before identifying and verifying the authoritative Pages deployment. Stay quiet and do not rerun, deploy, notify or start another task while main QA is pending.
