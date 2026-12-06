# Atomic claim — Spuddy Turf home-direction control cue

- Claimed: 2026-12-06T12:10:00Z
- Approval origin: Justin's December 4 standing ordinary-improvement authorization and December 5 established-playable-game priority in `docs/development-continuation.md`.
- Repository: `lsddreamming/earnly-arcade`
- Trusted main at claim: `a108e84a1aa30d7ada12082ca3cbbde1a03cdfca`
- Deterministic branch: `automation/queue-spuddy-turf-home-direction-control-cue`
- Existing same-repository PR: none
- Existing deterministic branch: none
- Overlap check: no open PRs; the prior Spuddy Turf pause, island, capture-feedback, and new-territory-reveal tasks are completed and this cue does not alter their behavior or files beyond the shared game assets required here.

## Live fresh-guest evidence

A live public Spuddy Turf playtest completed a full capture loop on the phone-width game surface. Practice coverage increased from 1.6% to 2.1% and battle coverage increased from 1.6% to 3.9%. The newly claimed-cell reveal was clear, and rival territory/trail colors remained distinct. While exposed, the HUD provided useful text such as `Blue land 3 tiles RIGHT`, but all four direction buttons remained visually identical. The player had to look away from the island, read a small direction word, and mentally map it back to the pad during a time-sensitive return.

## Bounded brief

Add one mechanics-neutral home-direction cue to the existing Spuddy Turf direction pad. While the local player has an exposed trail and `trailStatus` supplies a home direction, visually and accessibly identify the matching existing direction button. Clear the cue immediately when the player returns home, pauses, the match ends, or no route exists. Keep the existing text guide and rival-danger treatment.

## Acceptance criteria

1. The exact matching Up, Right, Down, or Left control receives a stable homeward state derived only from existing read-only `SpuddyTurfEngine.trailStatus(state).homeDirection`.
2. The matching button exposes concise assistive text without replacing its existing action name; nonmatching buttons remain unchanged.
3. The cue is absent when safe at home, during ready/countdown/paused/ended states, and whenever no home direction exists.
4. Rival-near-trail danger remains visually distinct and does not remove the homeward cue.
5. Reduced-motion mode uses a stable, non-pulsing treatment.
6. Steering rules, speed, collision, capture math, territory ownership, bots, scoring, timer, saved bests, rewards, economy, ads, accounts, purchases, pause behavior, Studio/Realms exclusions, and native release configuration are unchanged.
7. Root and `www/` JavaScript/CSS mirrors remain byte-identical.
8. Focused engine/browser tests cover all four directions, clearing states, pause/end cleanup, danger coexistence, accessible text, and 320–440px phone readability; existing Spuddy Turf and applicable repository tests pass.
9. Every applicable exact-head workflow/job and active branch rule passes before a normal expected-head merge; exact-merge main QA, authoritative Pages deployment, live root/`www` guest checks, and post-deploy mobile WebKit are required before completion.

## Expected paths

- `spuddy-turf.js`
- `www/spuddy-turf.js`
- `spuddy-turf.css`
- `www/spuddy-turf.css`
- `tests/spuddy-turf.spec.js`
- `docs/development-continuation.md`

## Allowed operations and gates

Ordinary scoped implementation, focused tests, commits, same-repository PR creation/enrollment, at most two corrective actions and one proven-transient rerun, normal protected expected-head merge, existing Pages deployment, and read-only live verification are authorized. Stop for credentials, personal authentication, spending, unavailable authority, required human/device approval, exhausted recovery, or a major product decision. Do not alter secrets, money controls, live customer data, native submissions, branch rules, security controls, Studio visibility, or Realms visibility.

## Exact next action

Create the deterministic branch from the verified main commit, implement only this brief with root/`www` parity and focused tests, then run trusted local checks before opening the scoped PR.
