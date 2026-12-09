# Recovery 1 — PR #621 exact head
- Claimed: 2026-12-09.
- Owner: event development coordinator.
- Failing head: ef9cc4852c5160ffa59999eebf1880016046f2a2.
- Run 48371370853, simulation-and-contracts job 148544219337: legacy timing-strip engine tests invoke removed sample and positional grade APIs after the explicitly approved mechanical redesign.
- Same run, desktop Chromium job 148544219628: new pointer/keyboard test forces the first direction to right but assumes the generated second direction is left; the generated first direction may have been left, so the second is right.
- Scope: replace obsolete timing-strip assertions with meaningful mechanical combination fairness, directions, wraparound, contact and grading assertions; correct the browser test fixture to explicitly set a deterministic first and second direction. Do not change gameplay, weaken assertions, or rerun a known deterministic failure.
- Budget: corrective action 1 of 2; no transient rerun used.
- Exact next action: update only the two Safe Cracker test files on the existing PR branch; run focused tests and await all applicable workflow jobs on the new head before any merge.
