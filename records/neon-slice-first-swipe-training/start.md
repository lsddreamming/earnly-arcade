# Neon Slice first-swipe training — atomic claim

- Task: `neon-slice-first-swipe-training`
- Owner: Earnly Arcade development coordinator
- Claimed: 2026-12-11
- Base: `main@62a513cbc7872052358c25168401afe210c34b3a`
- Branch: `automation/queue-neon-slice-first-swipe-training`
- Authorization: Justin's direct request to upgrade the next established playable game after the verified Safe Cracker release.
- Overlap check: no configured Earnly Arcade queue PR is open; older unrelated draft, Studio, native, and unconfigured PRs remain untouched. Safe Cracker is complete and verified live.

## Trusted evidence

A fresh public guest play of Neon Slice confirmed the game loads and runs. The opening overlay says to swipe, but once play begins the arena immediately switches to the compact service labels `Opening prep` and `3 food · one swipe`. The first ingredient appears without an in-arena gesture cue, so a new phone player has to infer where and how to begin while the ingredient is already moving.

## Bounded brief

Add a short, non-blocking first-swipe coach inside the arena: show an explicit `SWIPE THROUGH THE FOOD` instruction with a simple directional swipe trail while the player has not yet made a successful cut. Clear it immediately after the first successful slice and replace it briefly with the existing combo goal, without changing spawns, physics, scoring, misses, bombs, timing, rewards, or input handling.

Preserve three-miss rules, item generation, combinations, score and reward settlement, accounts, economy, ads, purchases, security, native release settings, reduced-motion behavior, root/`www/` parity, and Studio/Realms exclusions.

## Acceptance criteria

1. A first-time run shows a readable `SWIPE THROUGH THE FOOD` cue inside the arena before the first successful slice at 320–440px phone widths.
2. The cue uses text plus a visible swipe path and does not cover rising ingredients, bombs, the HUD, or controls.
3. The cue disappears immediately after the first successful slice and does not return during that run; replay/reset starts a fresh coach.
4. Reduced motion uses a static path; screen readers receive one concise start instruction without repeated live announcements.
5. Root and `www/` assets match; focused Neon Slice input/layout tests and every applicable exact-head workflow pass.
6. Merge only through the normal expected-head path, then verify exact main QA, authoritative Pages, live root/`www/`, and post-deploy mobile WebKit.

## Exact next action

Create the deterministic queue branch from the recorded base, implement the first-swipe coach and focused tests, amend the main control document, and open one same-repository PR.
