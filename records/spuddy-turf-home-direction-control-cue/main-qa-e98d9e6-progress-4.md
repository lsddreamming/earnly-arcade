# Exact-main QA progress 4

- Date: 2026-12-06
- Pull request: #604
- Merge commit: `e98d9e601b743788b692fdcd492283bd61e22244`
- Verified event: bot comment `7457836166` refers to Spuddy Turf QA `47652203686`, attempt 1, on the exact merge commit.
- Main state: `main` still resolves exactly to `e98d9e601b743788b692fdcd492283bd61e22244`.
- Exact-main workflows: six of seven applicable workflows completed successfully, including Spuddy Turf QA and Arcade trio polish QA. Earnly automated tests `47652203728` remains in progress. No exact-main workflow has failed or been cancelled.
- Exact-main jobs: all focused jobs are successful. Desktop Chromium smoke and all three mobile WebKit smoke shards remain in progress on the exact merge commit.
- Recovery budget: correction slot 1 of 2 consumed before merge; no workflow rerun slot used.
- Exact next action: on the next GitHub wake, refetch the control file and durable state, verify `main` still contains merge `e98d9e601b743788b692fdcd492283bd61e22244`, then require Earnly automated tests and its four remaining smoke contexts to conclude successfully before identifying and verifying the authoritative Pages deployment. Stay quiet and do not rerun, deploy, notify or start another task while main QA is pending.
