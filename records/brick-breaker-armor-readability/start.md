# Brick Breaker armor readability

- Task ID: `brick-breaker-armor-readability`.
- Approval: Justin's December 7 request to continue upgrading Brick Breaker, under his standing game-by-game authorization.
- Base: main `9cf90a80526bcb145e06ef572b930d161b324cf2`; deterministic branch `automation/queue-brick-breaker-armor-readability`.
- Live inspection: released 3D board loaded at `/brickbreaker.html`, but this guest session has 0 plays left. No new play was purchased or claimed. Trusted source inspection shows the armored diamond disappears after the first hit and the 3-hit hexagon is not explained by the legend; subsequent hits have only a crack.
- Scope: rendering and legend only. Show remaining armor pips through the last hit, with a clear 2–3-hit legend. Mirror root and `www`; add focused browser regression. Preserve play limit, mechanics, physics, scoring, level speed, power-ups, Continue, saves, accounts, ads, rewards, security, native settings and Studio/Realms exclusions.
- Acceptance: 3→2→1 visible pips on armored bricks, lightning and ordinary bricks distinct; reduced motion unchanged; phone and desktop visibility, mirror parity and existing game regressions; all applicable exact-head CI and branch gates before normal merge, then main QA, Pages, mobile WebKit and live phone play when a normal play becomes available.
- Local browser test initially blocked by absent Playwright binary; official download returned 403. CI remains required.
- Recovery budget: at most one proven transient rerun and two corrective actions, per the continuation control file.
