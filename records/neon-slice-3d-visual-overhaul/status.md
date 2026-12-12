# Status — Neon Slice 3D visual overhaul

- Updated: 2026-12-12
- State: claimed and registered; product implementation has not started yet.
- Branch: `automation/queue-neon-slice-3d-visual-overhaul`
- Branch head: `6efbc712b5510adec73e254e8ea7e17261a1c147`
- Base: `main@45484153352807e4a4947e6ce70edbc48204aa9a`
- PR: none yet.
- Approval: Justin explicitly requested a whole new 3D graphics upgrade.
- Live evidence: PR #628 is fully published and verified; current Neon Slice still uses a flat brick arena, simple neon frame and mostly 2D code-rendered food. The live first-swipe coach works and must be preserved.
- Scope record: `records/neon-slice-3d-visual-overhaul/start.md`.
- Control registration: added on the deterministic branch at `6efbc712b5510adec73e254e8ea7e17261a1c147`.
- Overlap: no open Neon Slice PR or competing 3D branch found.

## Exact next action

Inspect `neon-slice-presentation.js`, `neon-slice.js`, `neon-slice.css`, their `www/` mirrors, and focused tests. Implement the bounded dimensional night-market cutting station, richer shape-distinct food/bombs, physical blade trail and stronger fragments without changing mechanics. Add focused visual/reduced-motion/layout assertions, enforce root/`www/` parity, run focused tests, then open the scoped same-repository PR.
