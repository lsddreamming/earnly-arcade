# Exact-main QA progress 2

- Date: 2026-12-06
- Pull request: #604
- Merge commit: `e98d9e601b743788b692fdcd492283bd61e22244`
- Verified event: bot comment `7457805997` refers to Tower architecture QA run `47652203667`, attempt 1, on the exact merge commit.
- Main state: `main` still resolves exactly to `e98d9e601b743788b692fdcd492283bd61e22244`.
- Exact-main workflows: Tower architecture QA, Memory polish QA and Safari save clarity QA completed successfully. Neon Slice polish QA, Spuddy Turf QA and Arcade trio polish QA remain in progress; Earnly automated tests is queued. No exact-main workflow has failed or been cancelled.
- Exact-main jobs: `simulation-and-contracts`, all completed focused desktop jobs, Safari clarity WebKit, and several focused polish WebKit jobs passed. Desktop Chromium smoke, all three mobile WebKit smoke shards, the remaining two Turf WebKit jobs, and other active focused WebKit jobs remain pending. Skipped `prove-delivery` jobs are workflow-condition skips and are not required deployment evidence.
- Recovery budget: correction slot 1 of 2 consumed before merge; no workflow rerun slot used.
- Exact next action: on the next GitHub wake, refetch the control file and durable state, verify `main` still contains merge `e98d9e601b743788b692fdcd492283bd61e22244`, then require all seven exact-main workflows and every applicable job to conclude successfully before identifying and verifying the authoritative Pages deployment. Stay quiet and do not rerun, deploy, notify or start another task while main QA is pending.
