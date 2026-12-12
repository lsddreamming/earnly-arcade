# Start — Neon Slice 3D visual overhaul

- Claimed: 2026-12-12
- Approval origin: Justin’s explicit December 11 request that Neon Slice receive a whole new 3D graphics upgrade, reaffirmed after PR #628.
- Dependency: PR #628 first-swipe training is merged and verified live at `45484153352807e4a4947e6ce70edbc48204aa9a`.
- Branch: `automation/queue-neon-slice-3d-visual-overhaul`
- Repository: `lsddreamming/earnly-arcade`
- Live inspection: fresh guest root and `www/` play show a narrow flat brick arena with a simple neon frame and code-rendered 2D ingredients. The new swipe coach is live and must be preserved.
- Overlap check: no open Neon Slice PR or existing 3D-overhaul branch was found; unrelated old PRs remain untouched.

## Bounded brief

Transform Neon Slice’s presentation into a dimensional night-market cutting station using repository-native HTML/CSS/canvas code: a perspective counter and stall, layered depth, richer material lighting and shadows, dimensional food and bomb rendering, a more physical blade/trail, and stronger slice-impact fragments. Preserve the existing game loop and first-swipe coach.

## Acceptance criteria

1. Root and `www/` remain byte-equivalent mirrors for every changed Neon Slice asset.
2. The arena reads as a 2.5D/3D night-market cutting station at 320, 390 and 440 px phone widths and desktop without hiding the HUD, coach, Pause, Quit or Sound controls.
3. Food, bombs and bonus burger remain immediately distinguishable by shape as well as color; bombs retain fuse warning and no exact hidden target or unsafe information is introduced.
4. Perspective/depth is visual only: spawn positions, hit boxes, physics, timing, scoring, misses, bombs, combinations and difficulty remain unchanged.
5. Slice trail, fragments and lighting provide stronger contact feedback; reduced-motion removes nonessential motion while keeping hit feedback readable.
6. Existing sound/mute, keyboard, pointer/touch, pause, replay, settlement, rewards, plays, accounts, economy, ads, purchases and security behavior remain unchanged.
7. Earnly Studio and Earnly Realms remain hidden; native release configuration is untouched and no Apple submission occurs.
8. Focused Neon Slice visual/input/replay/reduced-motion tests plus every applicable exact-head workflow and branch rule pass before a normal expected-head merge.
9. After merge, exact-main QA, authoritative Pages, live root/`www/` phone play and post-deploy mobile WebKit must pass before completion.

## Exact next action

Create the deterministic branch from current main, register this queue entry in the control document on that branch, inspect the current Neon Slice HTML/CSS/canvas and focused tests, then implement only this visual brief with mirrored assets and bounded tests.
