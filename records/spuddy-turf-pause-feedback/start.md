# Spuddy Turf pause feedback

Justin's December 5 priority authorizes bounded upgrades inside established playable games. After the completed Big Fish Energy release, a fresh-guest live Spuddy Turf playtest on 2026-12-05 found the direction pad working but the adjacent pause control rendered as an empty square instead of recognizable pause bars. The control remained accessible as `Pause match` and opened the existing pause panel, so this is a bounded visual-feedback defect rather than a gameplay redesign.

Branch: `automation/queue-spuddy-turf-pause-feedback`
Base main: `a5c24e2adcb4cb3ab8b9616ba64fc37e4e89c20b`

No active automation task or configured automation PR exists. Open Spuddy Defense PRs #525 and #471 and inspection PR #467 do not touch Spuddy Turf files.

## Approved brief

Replace the fragile Unicode Roman numeral `Ⅱ` pause glyph with a reliable CSS-drawn two-bar icon on the root and `www/` Spuddy Turf pages. Preserve the existing button, accessible name, disabled pre-match state, click and Space pause behavior, pause panel, resume/end controls, steering, timer, bots, scoring, saved personal bests, and all economy/reward behavior.

## Acceptance criteria

- The pause button displays two crisp bars without depending on font glyph coverage.
- The visual remains recognizable in ready, running, disabled, focus, and active states.
- `aria-label="Pause match"` and the existing pause/resume flow remain unchanged.
- Root and `www/` HTML/CSS mirrors remain byte-identical where applicable.
- Regression coverage verifies the two-bar markup, accessible name, 44px minimum phone target, pause activation, and resume behavior at 320–440px.
- Every applicable exact-head workflow and protected-main requirement passes before a normal expected-head merge.
- Exact main QA, authoritative Pages publication, post-deploy mobile WebKit, and live root/`www/` play verification complete before notification.

No spending, paid generation, secrets, customer data, account/economy changes, native release work, Studio/Realms exposure, or review/security bypass is allowed.

## Exact next action

Create the deterministic branch from the recorded main SHA, register this queue entry in the branch copy of `docs/development-continuation.md`, implement only the pause-feedback change and tests, then run scoped tests before opening the same-repository PR.
