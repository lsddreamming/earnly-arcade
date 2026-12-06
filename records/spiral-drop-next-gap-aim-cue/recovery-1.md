# Recovery slot 1 — Spiral Drop pause lifecycle

- Date: 2026-12-06
- Pull request: #603
- Failed exact head: `a37dcb0381190af00e4e585eebc63de219d70e77`
- Workflow: Spiral Drop polish QA, run `47635546932`, attempt 1
- Job: `polish (ubuntu-latest, desktop-chromium, chromium)`, job `146037730145`
- Authoritative result: engine unit tests passed; 9 focused Playwright cases passed; the new lifecycle case failed twice at line 138 because `.spiral-steering-track` still lacked `aria-hidden="true"` immediately after the shared pause button was clicked.
- Diagnosis: the shared mini-game pause controller calls `engine.setPaused(true)` when pausing and calls `adjustPauseTime` only while resuming. Spiral Drop implemented `adjustPauseTime` but not `setPaused`, so its mechanics correctly stopped while the presentation-only aim marker remained visible until resume.
- Bounded correction: add a mechanics-neutral `setPaused` method to the Spiral Drop adapter that clears input and synchronizes the aim cue against the authoritative `isPaused()` state. Keep the existing resume-time `adjustPauseTime` behavior and all engine state unchanged. Apply byte-identically to root and `www`.
- Recovery budget: correction slot 1 of 2; no workflow rerun slot used.
- Exact next action: verify PR #603 and the queue branch still point to `a37dcb0381190af00e4e585eebc63de219d70e77`, commit only the root/`www` Spiral Drop adapter lifecycle correction with an expected-head lease, then require a completely new exact-head workflow set before any merge.
