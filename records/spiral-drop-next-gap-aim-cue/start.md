# Start — Spiral Drop next-gap aim cue

- Task ID: `spiral-drop-next-gap-aim-cue`
- Approval origin: Justin's December 4 standing ordinary-improvement authorization and December 5 established-game priority, as recorded on `main`.
- Claim creator: hourly continuation coordinator
- Claimed: 2026-12-06
- Verified base: `main` at `e353acc2031a1f874ba6cd7ea5e59a1f795164b9`
- Deterministic branch: `automation/queue-spiral-drop-next-gap-aim-cue`
- Existing same-task branch/PR/record before claim: none
- Planned PR: same repository into `main`, non-draft after scoped tests pass

## Player evidence

A fresh public catalog inspection selected the released Spiral Drop game, which has no prior verified game-by-game polish record and no open PR touching its runtime files.

In a live guest run:

- the first centered gate cleared and the next opening moved from center to the opposite side;
- the visible route message remained `CENTERED!` while the next gate approached;
- a drag toward the newly visible opening began after the clear but the run ended at one row;
- the result guidance said to watch the next opening and start the slide before the orb reaches the platform.

Trusted `main` code explains the conflict: `spiral-drop-game.js` has a useful `Next gap ← LEFT / RIGHT → / ↓ CENTER` cue, but `label(...)` retains centered/clean feedback for 1.1 seconds. At the initial 112 units/second and 180-unit row spacing, that can hide the next direction for most of the available reaction interval. The engine already exposes the exact next unpassed row and gap center.

## Bounded brief

Add one mechanics-neutral aim marker to Spiral Drop's existing drag control track. It must continuously mirror the exact next unpassed gap center during an active run, including while transient success text such as `CENTERED!` remains visible. It may identify left/center/right and the target location, but must not move the orb, change a generated gap, alter timing, or predict anything beyond the existing next row.

Only the Spiral Drop presentation, its root/`www` mirrors, focused tests, and this checked-in queue entry are in scope.

## Acceptance criteria

1. During an active run, the drag control exposes a clearly visible target marker aligned to the next unpassed gap center.
2. The target updates immediately after a clear even while centered/Flow feedback remains visible.
3. The control exposes an accessible next-gap direction/value; it is not an unlabeled decorative-only cue.
4. The cue is hidden or reset while idle, paused, stopped, or after a crash/result.
5. Pointer drag, canvas drag, keyboard steering, collision, gap generation, speed, scoring, Flow, rewards, plays, medals, results, and pause behavior remain unchanged.
6. Reduced motion uses a stable non-pulsing cue.
7. The target remains readable at 320–440 px phone widths and does not cover Pause, Quit, the game canvas, or result controls.
8. Root and `www` Spiral Drop assets remain byte-identical.
9. Focused engine/browser tests cover left, center, right, immediate post-clear update, pause/stop clearing, and unchanged steering behavior.
10. Every applicable exact-head workflow/job and active branch rule passes before a normal expected-head merge, followed by exact-main QA, authoritative Pages publication, live root/`www` checks, and post-deployment mobile WebKit.

## Overlap and preservation

Current open PRs were enumerated with changed paths. No open PR changes `spiral-drop-engine.js`, `spiral-drop-game.js`, `spiral-drop.css`, `tests/spiral-drop.spec.js`, or `scripts/test-spiral-drop-engine.cjs`. Several old unrelated PRs touch the broad `tests/smoke.spec.js`; this task will avoid that file.

Preserve security, accounts, economy/rewards, ads/purchases, anti-cheat, server validation, branch rules, native release configuration, and Justin's decisions. Keep Earnly Studio and Earnly Realms hidden. No secrets, customer data, hosted settings, paid generation, spending, deployment bypass, or Apple submission.

## Verification plan and gates

- focused pure engine contracts;
- focused Spiral Drop Chromium and mobile WebKit browser cases;
- syntax and root/`www` parity checks;
- every workflow applicable to the exact PR head, including `Earnly automated tests` required jobs and Spiral Drop-specific QA;
- active ruleset/review/check validation at the exact head;
- normal protected merge with expected head SHA only;
- exact-main QA, Pages publish, live guest smoke, and post-deploy WebKit.

## Recovery budget

At most one proven transient rerun and two total corrective actions across all commits, using only the checked-in recovery slots.

## Exact next action

Create `automation/queue-spiral-drop-next-gap-aim-cue` from verified base `e353acc2031a1f874ba6cd7ea5e59a1f795164b9`. Re-read the exact Spiral Drop runtime and focused tests, add the checked-in queue entry, implement only the target cue, test locally, then open the same-repository PR. Do not touch `tests/smoke.spec.js` or any overlapping open-PR path unless fresh evidence makes it unavoidable and separately reconciled.
