# Atomic claim — Paddle Rally landing cue

- Claimed: 2026-12-05 (America/Chicago)
- Approval origin: Justin's December 4 standing Earnly Arcade improvement authorization and December 5 priority for upgrades inside established playable games.
- Repository: `lsddreamming/earnly-arcade`
- Base branch: `main`
- Base SHA: `06866784e27eb9082599ce306050ee12a3a70323`
- Deterministic branch: `automation/queue-paddle-rally-landing-cue`
- Open configured queue PRs before claim: none.
- Overlap check: no open PR changes Paddle Rally. Existing game PRs target Spuddy Defense, Harbor Getaway, Neon Breach, Star Defender, or unrelated legacy work.

## Fresh-guest evidence

Played the shipped Paddle Rally at `https://earnlyarcade.com/paddlerally.html`. Touch-strip movement, returns, score, pace, countdown and pause controls work. The bright ball and trail remain visible, but a descending ball has no projected landing cue. As speed rises, a phone player must guess which horizontal lane will reach the paddle after wall bounces.

## Bounded brief

Add a mechanics-neutral projected landing marker to Paddle Rally.

- Compute the ball's projected horizontal contact point at the paddle line while it is descending, including any side-wall reflections.
- Render a restrained, high-contrast marker on or immediately above the paddle line so it remains readable on phone viewports.
- Hide the marker while the ball rises and while the round is idle, counting down, paused, missed, or over.
- Keep the marker inside the playable court and preserve reduced-motion behavior without animation dependence.
- Do not change physics, scoring, speed progression, paddle width, input, rewards, ads, account data, economy controls, navigation, or native release configuration.
- Preserve root/`www` parity. Keep Earnly Studio and Earnly Realms hidden.

## Acceptance criteria

1. A pure engine helper returns the correct paddle-line landing X for direct descent and for left/right wall reflections, clamped inside the legal ball corridor.
2. No cue is returned for a rising, stationary, invalid, or already-below-contact ball.
3. Active rendering shows one projected landing marker only while the ball is descending.
4. Paused, countdown, idle, miss and game-over states show no marker.
5. Existing touch/keyboard, pause/interruption, scoring/reward and responsive tests continue to pass.
6. Add focused automated coverage for the projection helper and the running/paused UI state.
7. Mirror all changed public files under `www/`.
8. Require all applicable exact-head checks and normal protected merge/deployment verification.

## Allowed operations and gates

Ordinary implementation, tests, commits, same-repository PR, bounded CI recovery, normal expected-head merge, existing Pages deployment, fresh-guest live smoke and post-deploy WebKit are authorized. No spending, secrets, customer-data mutation, Apple submission, protection bypass, reward/economy changes, Studio/Realms exposure, or unrelated game changes.

## Exact next action

Create the deterministic branch from the recorded base SHA, register this task in the queue control file on that branch, implement the pure projection helper and marker with root/`www` parity, add focused tests, run the applicable local suite, and open the scoped PR.
