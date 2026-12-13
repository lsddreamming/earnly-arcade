# Shape Fit 3D start — 2026-12-13

Owner: Justin, direct complete rebuild authorization.
Deterministic branch: `automation/queue-shape-fit-3d`.
Existing shape-fit branch and state claim: absent at inspection; open PR search found no Shape Fit PR. Current `main` is `6447fdeedb591e2a10b9febb440fae043dc1a54b`.
Scope: Shape Fit game engine, renderer, mobile layout, guide, focused tests and persistent checklist. Preserve the existing game key, scoring unit (one successful wall = one correct fit), three lives, play-limit and reward/leaderboard integration. Separate watchdog trigger blocker remains open. Prior Snake/Neon Slice artwork task is complete.
This Work session owns initial setup; hourly and webhook workers should avoid a duplicate branch/PR. Pending: inspect and implement, exact-head checks, protected merge and production verification.
