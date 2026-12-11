# Safe Cracker direction beacon — atomic claim

- Task: `safe-cracker-direction-beacon`
- Owner: Earnly Arcade development coordinator
- Claimed: 2026-12-11
- Base: `main@b4a2fe0df9023a2042816744aba58d00fe9774e8`
- Branch: `automation/queue-safe-cracker-direction-beacon`
- Authorization: Justin's direct request that Safe Cracker be easier to understand because the left/right cue at the bottom was aggravating and easy to miss.
- Overlap check: no configured Earnly Arcade queue PR is open; unrelated paused Studio draft PRs remain untouched. The prior Safe Cracker vault-face task is complete and verified live.

## Trusted evidence

A fresh public guest inspection measured the vault canvas at the top of the console while the existing direction card begins below the canvas and below the initial viewport. The cue is therefore easy to miss during play even though the mechanics are working.

## Bounded brief

Put a prominent, persistent direction beacon directly over the primary vault face without covering the dial. Show a large directional arrow and explicit `TURN LEFT` or `TURN RIGHT` text, update it whenever the active tumbler changes, and keep the lower sequence card as secondary detail. Use text plus shape, not color alone, and expose the current instruction accessibly.

Preserve combination generation, alternating-direction math, contact/tumbler mechanics, timing, lives, plays, rewards, settlement, accounts, economy, ads, purchases, security, native release settings, reduced-motion behavior, root/`www/` parity, and Studio/Realms exclusions.

## Acceptance criteria

1. The active LEFT/RIGHT instruction is visible at the vault face before and during dial interaction on 320–440px phone viewports.
2. A large arrow and `TURN LEFT`/`TURN RIGHT` label communicate direction without relying on color.
3. The beacon updates on each tumbler and its accessible label matches the current direction.
4. It does not cover the dial, vault controls, or Set button and remains readable in desktop/landscape layouts.
5. Root and `www/` assets match; focused direction/layout tests and every applicable exact-head workflow pass.
6. Merge only through the normal expected-head path, then verify exact main QA, authoritative Pages, live root/`www/`, and post-deploy mobile WebKit.

## Exact next action

Create the deterministic queue branch from the recorded base, implement the beacon and focused tests, then open one same-repository PR.
