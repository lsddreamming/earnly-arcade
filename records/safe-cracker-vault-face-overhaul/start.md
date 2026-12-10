# Atomic claim — Safe Cracker vault-face visual overhaul

- Claimed: 2026-12-10
- Approval origin: Justin's direct iPhone screenshot feedback that the verified PR #625 release does not look like the new version, combined with his standing Safe Cracker request to make it feel like really cracking a safe.
- Repository: `lsddreamming/earnly-arcade`
- Trusted main at claim: `a9de36ed560e09d94ee2ceded3372196dd5c21e5`
- Deterministic branch: `automation/queue-safe-cracker-vault-face-overhaul`
- Existing same-repository configured PR: none
- Existing deterministic branch: none
- Prior release: PR #625 is complete and verified live; this is a distinct visual-acceptance follow-up, not a retry or competing recovery.

## Player evidence

Justin's phone screenshot shows the new STETHOSCOPE, WHEEL PACK, vault-bolt bank and persistent SET button, proving the deployed build is current. It also shows that the main safe face remains visually close to the prior presentation, so the new mechanics read as a lower control-panel add-on instead of a rebuilt cracking experience. The canvas instruction `DRAG THE DIAL · RELEASE AT CONTACT` is visibly clipped at the right edge.

## Bounded brief

Rework only Safe Cracker's main vault-face presentation so the upgraded mechanics are unmistakably part of the safe itself. Integrate a clearly visible mechanical inspection/cutaway treatment into the primary vault scene, make live tumbler engagement and bolt withdrawal readable on the safe face, strengthen dimensional metal, depth, lighting and contact-state feedback, and remove all clipped canvas text. Keep the released lower feedback panel and controls where they aid clarity, but avoid duplicate visual noise.

## Acceptance criteria

1. At 320–440px phone widths, the primary vault scene is visibly different from the PR #625 screenshot before the player studies the lower panel.
2. The safe face itself communicates current tumbler progress and bolt state through a mechanical cutaway or equivalent integrated visual, synchronized from existing read-only game state.
3. Dial, handle, door, hinges, recesses and materials retain a coherent 2.5D/3D physical-safe presentation with stronger depth and lighting.
4. `TURN LEFT/RIGHT`, tumbler progress and contact/set/open feedback remain readable without any horizontal clipping or overlap.
5. The persistent Set, Pause and Quit controls remain reachable and the rotary drag target stays at least as usable as the released version.
6. Sound-off and reduced-motion players receive the same state clarity; reduced motion removes decorative movement without removing state.
7. Mechanics, timing, difficulty, three-life rule, play limits, rewards, settlement, accounts, economy, ads, purchases, anti-cheat, server validation, navigation, Studio/Realms exclusions and native release settings are unchanged.
8. Root and `www/` mirrors remain byte-identical for every changed gameplay asset.
9. Focused browser tests cover phone composition, no clipped text, cutaway state transitions, bolt withdrawal, reduced motion and root/`www` parity; all applicable repository checks pass.
10. Require exact-head CI and protected expected-head merge, then exact-merge main QA, authoritative Pages publication, live root/`www` phone smoke and post-deploy mobile WebKit before completion.

## Expected paths

- `safecracker.html`
- `www/safecracker.html`
- `safecracker.css`
- `www/safecracker.css`
- focused Safe Cracker browser tests
- `docs/development-continuation.md`

## Exact next action

Create the deterministic branch from trusted main, register this scoped follow-up in the protected control file on that branch, implement the integrated vault-face visual and clipping correction with root/`www` parity, and run focused tests before opening the same-repository PR.
