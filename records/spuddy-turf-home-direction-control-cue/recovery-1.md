# Recovery slot 1 — frozen-clock test startup

- Date: 2026-12-06
- Pull request: #604
- Failed exact head: `66e940d24cdca02e91b72319443f487bc550696a`
- Workflow: Spuddy Turf QA, run `47648201782`, attempt 1
- Failed jobs: macOS mobile WebKit `146077963517`, Ubuntu desktop Chromium `146077963812`, and Ubuntu mobile WebKit `146077963824`.
- Authoritative result: engine unit tests and all 13 pre-existing focused Playwright cases passed in each environment. The new home-direction case failed twice in all three jobs before reaching its assertions: the shared `practice(page)` helper waited for `SAFE AT HOME` while the newly installed frozen clock still held the countdown at `Get ready`.
- Diagnosis: deterministic test setup error only. The production cue was not reached and no gameplay implementation failure was observed. Existing frozen-clock tests explicitly advance the countdown before asserting the running state.
- Bounded correction: keep the frozen clock and the 320/390/440 viewport coverage, but start Practice directly inside the new case, advance the existing 2.1-second countdown, and then assert `SAFE AT HOME` before advancing into exposed-trail play. Do not change production code, mechanics, or any other test.
- Recovery budget: correction slot 1 of 2; no workflow rerun slot used.
- Exact next action: verify PR #604 and its queue branch still point to `66e940d24cdca02e91b72319443f487bc550696a`, commit only the focused test-startup correction with an expected-head lease, then require a completely new exact-head workflow set before any merge.
