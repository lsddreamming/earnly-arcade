# Atomic claim — Spuddy Turf anchored player standing

- Claimed: 2026-12-14T07:41:40.154Z
- Approval origin: Justin's standing ordinary public-web improvement authorization and December 5 established-playable-game priority in `docs/development-continuation.md`.
- Repository: `lsddreamming/earnly-arcade`
- Trusted main at claim: `ba18738009ee56e21845c87af1fdafe9da7d27ed`
- Deterministic branch: `automation/queue-spuddy-turf-player-rank-anchor`
- Existing same-repository PR: none
- Existing deterministic branch: none
- Overlap check: current open PRs are stale unrelated branches; no open PR or active journal changes Spuddy Turf standings, `spuddy-turf.js`, `spuddy-turf.css`, their mirrors, or the focused test.

## Live fresh-guest evidence

A full live Practice capture loop increased coverage from 1.6% to 10.8%; the new claimed area was visibly distinct and the existing `Patch claimed · +9.3%` feedback fired. A live Turf battle then showed green, purple, orange, and blue territory/trails remain visually distinct. As bots captured, the sorted standings repeatedly moved the `You` chip from first to last across the narrow row. Tracking the player's own standing required scanning a different position while steering.

## Bounded brief

Keep the local player's standings chip first and visually distinct during Turf battle while preserving the engine's true ranking. Show the player's current ordinal rank in that anchored chip, keep rivals sorted by rank, and expose concise accessible rank/coverage text. Practice remains a single uncomplicated player chip.

## Acceptance criteria

1. Derive ordinals from the existing read-only `SpuddyTurfEngine.rank(state)` result; do not change engine sorting, territory, scoring, bot, cut, or capture behavior.
2. During Turf battle, render the local player chip first at every update and include the true ordinal rank, such as `#4 You`.
3. Keep rival chips in their existing rank order and retain color, coverage, and dead-state treatments.
4. Give every chip a concise accessible label with name, rank of total, and coverage; identify the local chip without relying on color.
5. Practice keeps one stable `You` chip without redundant `#1 of 1` clutter.
6. The anchored player treatment remains readable at 320–440px and does not obscure controls or the island.
7. Preserve capture/cut notices, home-direction cue, pause/results behavior, saved bests, rewards, economy, ads, accounts, purchases, security, native release settings, Studio/Realms exclusions, and root/`www/` parity.
8. Focused browser coverage verifies reorder changes, true ordinal updates, rival ordering, Practice behavior, accessibility, and phone layout.
9. Require every applicable exact-head workflow/job and active branch rule before normal expected-head merge, then exact-main QA, authoritative Pages, live root/`www/` guest verification, and post-deploy mobile WebKit.

## Expected paths

- `spuddy-turf.js`
- `www/spuddy-turf.js`
- `spuddy-turf.css`
- `www/spuddy-turf.css`
- `tests/spuddy-turf.spec.js`
- `docs/development-continuation.md`

## Recovery budget

At most one proven-transient workflow rerun and two corrective actions total for this queue item. Never weaken tests or controls.

## Exact next action

Create the deterministic branch from exact main `ba18738009ee56e21845c87af1fdafe9da7d27ed`, implement only this brief with root/`www/` parity and focused coverage, then open the scoped same-repository PR and await exact-head checks.
