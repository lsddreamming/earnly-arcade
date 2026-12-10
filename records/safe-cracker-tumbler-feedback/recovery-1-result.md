# Recovery 1 result — PR #625

- Recorded: 2026-12-10
- Prior failed head: `5cbfc8e9bbb0b6f97d8a9fa3025e8b80a735fc2f`
- Failed job: Earnly automated tests run 48585008846, desktop Chromium job 149288972554, Safe Cracker step. Four failures were observed: wheel accessibility copy twice, a random opening-guide fixture, and a short-landscape dial height of 126.14 px.
- Correction: wheel accessibility copy now matches meaningful "Three/Four ... none/1/..." wording; guide fixture begins away from contact; compact landscape margins and mechanical panel size are reduced to regain dial height.
- Updated PR head: `57752c656cc9ab51a8d11bd1040fe7b3d55e0835`
- Root/`www` HTML and CSS parity verified; inline game script and Playwright spec syntax verified.
- Applicable new-head runs observed: Earnly automated tests 48586565569; iOS simulator 48586565405; Memory 48586565485; Neon Slice 48586565486; Safari save clarity 48586565508; Spuddy Turf 48586565358; Tower architecture 48586565406; Arcade trio 48586565549. They are queued or pending.
- Budget: one corrective action used of two; zero transient reruns.
- Exact next action: wait for the new-head runs and inspect every applicable job, especially Safe Cracker desktop and mobile WebKit. Re-read current PR/base/head, reviews, check runs and ruleset before any merge. Do not count the old failed head as passing.
