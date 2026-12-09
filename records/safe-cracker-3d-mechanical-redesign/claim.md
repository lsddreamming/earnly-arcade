# Atomic claim — Safe Cracker 3D mechanical redesign

- Claimed: 2026-12-09.
- Owner: hourly/event development coordinator under Justin's standing Earnly Arcade authorization.
- Authorization: Justin explicitly requested a totally different 3D look and an experience that feels like actual safe cracking.
- Deterministic branch: `automation/queue-safe-cracker-3d-mechanical-redesign`.
- Scope: replace the current timing-strip presentation and tap-only interaction with a dimensional safe-door scene and a rotary combination-lock interaction. Players rotate the dial through alternating clockwise/counter-clockwise tumbler stages, use mechanical contact feedback to find each gate, set the sequence, and open the vault.
- Player benefit: the game reads as operating a physical lock rather than tapping a moving marker, with tactile cause-and-effect, clearer tension, and a satisfying door-open payoff.
- Acceptance:
  1. A projected 3D safe door, recessed dial, numbered ring, handle, bolts, metal depth, lighting and vault-open feedback remain readable at 320–440 px phone widths and desktop.
  2. Pointer/touch drag rotates the dial around its center; keyboard left/right provides equivalent control; the interface communicates required direction and current tumbler without revealing an automatic win.
  3. Near-contact ticks, contact confirmation, direction changes, set-tumbler feedback and the final bolt/door sequence make the mechanic understandable with sound off. Optional sound/haptics may reinforce but never gate play.
  4. Wrong-direction or badly missed sets consume only the existing life rule; input during locked feedback is ignored; pause/restart/result settlement stay correct.
  5. Existing play limits, rewards, score settlement, accounts, ads, economy, security, native configuration, Studio/Realms exclusions and root/`www` parity are preserved.
  6. Pure combination/direction/contact math, pointer and keyboard behavior, reduced motion, phone geometry, timeout/late-input regression, mirror parity and applicable full checks pass before protected merge and live verification.
- Coordination: `brick-breaker-armor-readability` remains an honest verification-only gate pending the ordinary guest-play refill. This explicit new product direction supersedes its earlier “do not create another claim” scheduling note but does not close or falsify that gate.
- Exact next action: create the deterministic branch from current main, register this brief in the protected control file, implement the mechanical dial and 3D safe-door slice with focused tests, then open one same-repository PR and require exact-head checks.
