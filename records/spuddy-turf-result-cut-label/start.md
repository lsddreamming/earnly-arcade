# Atomic claim — Spuddy Turf result cut-label clarity

- Claimed: 2026-12-09T08:31:00Z
- Approval origin: Justin's December 4 standing ordinary-improvement authorization, December 5 established-playable-game priority, and the recorded post-Neon instruction to inspect Spuddy Turf.
- Repository: `lsddreamming/earnly-arcade`
- Trusted main at claim: `8c19d2cf740a177d0327eb7da15b5a7db602a31a`
- Deterministic branch: `automation/queue-spuddy-turf-result-cut-label`
- Existing same-repository PR for this branch: none
- Existing deterministic branch: none
- Overlap check: current open PRs are stale or outside these Spuddy Turf result paths; completed Spuddy Turf tasks remain authoritative and are not reopened.

## Live fresh-guest evidence

The live root Spuddy Turf page loaded as a guest and a Turf battle reached the exposed-trail state. A rival cut the local player's trail, and the result panel clearly said `A rival cut your exposed trail.` Directly below it, the second result stat showed `0 Rivals cut`. Trusted source inspection confirms that `resultCuts` displays `state.cuts`, which counts rival trails cut by the player. The short label can therefore read as a contradiction: the outcome describes the rival cutting the player while the nearby stat appears to say no rivals cut anything.

The previously verified full Practice capture loop in `records/spuddy-turf-home-direction-control-cue/live-e98d9e6.md` confirmed the newly claimed area and rival colors were readable. This task changes only the ambiguous result stat wording.

## Bounded brief

Rename the result statistic from `Rivals cut` to `Rival trails you cut` in the root and `www/` Spuddy Turf pages. Keep the numeric source, outcome reason, mechanics, scoring, and layout unchanged. Add focused browser coverage proving both the player-cut and player-was-cut result messages remain understandable together.

## Acceptance criteria

1. The second result stat is labeled `Rival trails you cut` in root and `www/` pages.
2. Its value remains exactly `state.cuts`; no engine, scoring, capture, bot, reward, or save behavior changes.
3. A loss caused by a rival cutting the local trail can display `A rival cut your exposed trail.` next to `0 Rival trails you cut` without semantic ambiguity.
4. Existing player-credited cut behavior and prior capture/new-territory/home-direction feedback remain unchanged.
5. Result content fits 320–440px phone layouts and remains accessible.
6. Root and `www/` files remain byte-identical.
7. Focused Spuddy Turf tests and every applicable exact-head workflow and active branch rule pass before a normal expected-head merge.
8. Exact-main QA, authoritative Pages publication, live root/`www/` verification, and post-deploy mobile WebKit are required before completion.

## Expected paths

- `spuddy-turf.html`
- `www/spuddy-turf.html`
- `tests/spuddy-turf.spec.js`
- `docs/development-continuation.md`

## Recovery budget

At most one proven-transient rerun and two corrective actions across this task. Do not weaken tests or controls.

## Exact next action

Create `automation/queue-spuddy-turf-result-cut-label` from exact main `8c19d2cf740a177d0327eb7da15b5a7db602a31a`, update only the recorded brief and focused tests, run trusted focused verification, then open one same-repository PR and await its exact-head checks.
