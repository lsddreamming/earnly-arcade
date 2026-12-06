# Spuddy Turf new-territory reveal

- Claimed: 2026-12-05 (America/Chicago)
- Status: active
- Approval origin: Justin's December 5 established-game priority and specific request to return to the released Spuddy Turf island for further polish after a phone capture-loop playtest.
- Repository: lsddreamming/earnly-arcade
- Base branch: main
- Base SHA: 10507d8a8db713fd46ea2ca994073e82e70ca2e8
- Deterministic work branch: automation/queue-spuddy-turf-new-territory-reveal
- Existing configured queue PR: none
- Overlap check: no open same-repository `automation/queue-*` PR and no active durable claim, recovery slot, deployment verification, or recorded next action was present when claimed.

## Trusted evidence

A fresh-guest phone-viewport Practice match on the deployed Spuddy Turf completed a full capture loop. Coverage increased from 1.6% to 2.6%, the HUD reported `SAFE AT HOME`, and the feedback read `Patch claimed · +1.0%`. The gain is clear, but the newly claimed cells immediately use the same blue treatment as older territory, so the player cannot readily see where the new land was added.

Trusted main-source inspection found that the engine's claim event includes the actor, gain, and return position but not the exact cells newly claimed. The renderer therefore shows only a short ring at the return point. Existing rival-cut feedback and named player-cut copy are distinct and already verified live.

## Bounded brief

Add a brief, mechanics-neutral reveal over the exact cells newly claimed by the local player. The engine may expose only the bounded set of cells that changed ownership during the existing close/capture transaction. The renderer may use that event data for a short high-contrast overlay, with a stable non-animated treatment under reduced motion. Keep the existing rival-cut effect distinct.

Do not change territory rules, capture math, bot behavior, movement, controls, scoring, timers, saved bests, rewards, accounts, economy, ads, purchases, anti-cheat, server validation, native release settings, or public Studio/Realms visibility.

## Acceptance criteria

1. A completed player capture identifies the exact cells that changed to the player's ownership, without including cells that were already owned.
2. Those newly claimed cells receive a brief readable reveal before settling into the normal territory color; existing territory is not highlighted.
3. Rival-cut feedback remains visually distinct and gameplay-neutral.
4. Reduced-motion rendering uses a stable non-pulsing reveal and introduces no continuous animation.
5. Existing capture, cut, scoring, pause, input, bot, and save behavior remains unchanged.
6. Root and `www/` game assets remain byte-equivalent.
7. Focused engine/browser tests cover claimed-cell accuracy, reveal clearing, reduced motion, phone layout, and existing capture/cut behavior.
8. Every applicable exact-head workflow/job and branch rule passes before a normal expected-head merge; exact main QA, authoritative Pages, live root/`www/` play checks, and post-deploy WebKit are required before completion.

## Allowed operations and limits

Normal same-repository implementation, tests, commits, PR creation/update, at most the checked-in bounded recovery slots, normal protected merge, existing Pages deployment verification, and read-only guest smoke/play checks are allowed. No spending, paid media, secrets, live customer-data mutation, money-control changes, native submission, control bypass, or unrelated game work.

## Exact next action

Create the deterministic branch at the recorded base SHA, register this brief on that branch, implement only the new-territory reveal with root/`www/` parity, run focused tests, and open the single scoped same-repository PR.
