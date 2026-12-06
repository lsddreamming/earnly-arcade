# Recovery slot 1 result — corrected head pending checks

- Date: 2026-12-06
- Pull request: #603
- Previous failed head: `a37dcb0381190af00e4e585eebc63de219d70e77`
- Corrected exact head: `aadb2b22d80fa3f98246be87bd509157cac5ed39`
- Correction commit: `aadb2b22d80fa3f98246be87bd509157cac5ed39`
- Changed paths in the correction: `spiral-drop-game.js`, `www/spiral-drop-game.js`
- Correction: added the shared adapter's existing `setPaused` lifecycle hook, which clears input and synchronizes the presentation-only gap target immediately on pause and resume. No engine, steering, collision, speed, scoring, Flow, reward, result or economy logic changed.
- Static verification: corrected root and `www` scripts are byte-identical; JavaScript parses; the queue ref advanced by expected-head lease from the failed head; PR #603 now reports the corrected same-repository head against `main`.
- New exact-head workflows: fresh pull-request runs were created only for `aadb2b22d80fa3f98246be87bd509157cac5ed39`: Spiral Drop polish QA `47635875653`, Earnly automated tests `47635875660`, Earnly iOS native build `47635875628`, Tower architecture QA `47635875654`, Spuddy Turf QA `47635875669`, Neon Slice polish QA `47635875620`, Memory polish QA `47635875682`, and Arcade trio polish QA `47635875689`. All are pending or queued on attempt 1.
- Recovery budget: correction slot 1 of 2 consumed; no rerun slot used.
- Status: pending a completely new exact-head check set and the active `Protect main` ruleset; do not reuse any result from the failed head.
- Exact next action: on the next GitHub wake, refetch the control file and durable state, verify PR #603 remains open at corrected head `aadb2b22d80fa3f98246be87bd509157cac5ed39` against `main`, then inspect every applicable new exact-head workflow/job, reviews, statuses, mergeability and active branch rules. Stay quiet while pending; do not rerun, correct again, merge or notify without conclusive evidence.
