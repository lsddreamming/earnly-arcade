# Atomic claim — Perfect Drop alignment cue

- Task ID: `perfect-drop-alignment-cue`
- Approval origin: Justin's December 5 established-game priority plus the standing December 4 ordinary public-web improvement authorization.
- Game key: `perfectDrop`
- Repository: `lsddreamming/earnly-arcade`
- Base branch and verified base SHA: `main` at `e98d9e601b743788b692fdcd492283bd61e22244`
- Deterministic implementation branch: `automation/queue-perfect-drop-alignment-cue`
- Existing configured queue PR: none.
- Open-PR overlap review: 17 same-repository PRs targeting `main` were checked. None changes `perfect-drop-engine.js`, `perfect-drop-game.js`, `perfect-drop.css`, their `www/` mirrors, or Perfect Drop tests. Historic PRs #10, #13 and #33 touch shared `arcade.js`; this task will not modify that file.
- Live inspection: fresh-guest catalog selected Perfect Drop as a current Fresh pick with no journal-confirmed polish release. A live run started normally and produced a clean landing with clear post-drop feedback. During the moving aim phase, safe/perfect alignment was conveyed primarily by a faint color change in the guide line and pad, while the persistent text remained generic. This makes the exact release moment unnecessarily hard to read on a phone and for players who cannot rely on color alone.
- Player benefit: a concise non-color alignment cue lets players know when a drop is safe or centered without changing timing or difficulty.

## Bounded brief

Add one mechanics-neutral aim cue derived only from the existing `PerfectDropEngine.landing(round, x)` result. While the orb is moving, show a distinct text/state for off-target, safe landing, and perfect-center alignment; carry the safe/perfect state into the existing Drop control's accessible name and presentation. Do not add prediction, auto-drop, input forgiveness, timing changes, reward changes, or new economy behavior.

## Acceptance criteria

1. During active aiming, off-target, safe-green, and perfect-gold alignment have distinct text that does not depend on color alone.
2. The Drop control preserves its action and exposes the current safe/perfect alignment in its accessible name; off-target keeps the ordinary action name.
3. Alignment state clears during flight, feedback, pause, stop, and results, and never changes engine timing, landing math, lives, score, streaks, rewards, play limits, or input behavior.
4. Safe and perfect states remain visually stable with reduced motion and readable at 320–440 px phone widths.
5. Pointer, surface-tap, Space and Enter release controls continue to work.
6. Root and `www/` Perfect Drop assets remain byte-identical.
7. Add focused regression coverage for alignment classification, visible cue, accessible name, state clearing, reduced motion, and phone layout; run existing Perfect Drop/input/pause/scoring tests.
8. Require every applicable exact-head workflow/job and branch rule, normal expected-head merge, exact-main QA, authoritative Pages publication, live root/`www` play verification, hidden Studio/Realms, and post-deploy mobile WebKit.

## Allowed files

- `docs/development-continuation.md`
- `perfect-drop-game.js`
- `perfect-drop.css`
- `www/perfect-drop-game.js`
- `www/perfect-drop.css`
- focused Perfect Drop test files only

## Preserved boundaries

Preserve security, accounts, server validation, anti-cheat, Arcade Coins, rewards, plays, ads, purchases, native release configuration, branch rules, Studio/Realms exclusions, all other games, and Justin's prior decisions. No spending, secrets, live-customer mutation, paid generation, native submission, control bypass, or unrelated redesign.

## Verification and gates

No personal authentication, device approval, spending, secret, or major product decision is required for this bounded web polish. Two recovery slots are available only under the checked-in rules; workflow reruns are bounded separately by the control file.

## Exact next action

Create `automation/queue-perfect-drop-alignment-cue` from exact base `e98d9e601b743788b692fdcd492283bd61e22244`, implement only this brief with root/`www` parity and focused tests, run proportional local verification, then open one same-repository PR.
