# Atomic claim — Bounce Run hazard-ahead cue

- Claimed: 2026-12-05 (America/Chicago)
- Approval origin: Justin's standing Earnly Arcade improvement authorization and December 5 priority for upgrades inside established playable games.
- Repository: `lsddreamming/earnly-arcade`
- Base branch: `main`
- Base SHA: `65089f2c0fd7075272fe0fa8188203b599552db1`
- Deterministic branch: `automation/queue-bounce-run-hazard-cue`
- Open configured queue PRs before claim: none.
- Overlap check: no open PR changes Bounce Run or its `mini.html` / `mini-games.js` runtime. The only search hit was an unrelated historical note in draft PR #467; its scoped files do not overlap this task.

## Fresh-guest evidence

Played the shipped Bounce Run at `https://earnlyarcade.com/mini.html?game=bounceRun` in the responsive phone-style game surface. Tap-anywhere jumping, the dedicated jump strip, countdown, pause, result coaching, collision and rewards work. The illustrated course is readable once a red crystal is on-screen, but an approaching hazard has no edge cue before it reaches the visible playfield. A fresh player can lose the first run before learning where to watch.

## Bounded brief

Add one restrained, mechanics-neutral hazard-ahead cue to Bounce Run.

- Derive cue visibility from the nearest live, unpassed obstacle group already owned by the engine.
- Show a high-contrast right-edge cue shortly before the crystals enter the main playfield; fade/remove it once the hazard is clearly on-screen, passed, absent, or the run ends.
- Keep the cue readable on phone viewports and understandable without motion or sound.
- Do not change spawn positions, speed curves, jump physics, collision boxes, input timing, scoring, rewards, ads, accounts, economy controls, navigation, or native release configuration.
- Preserve root/`www` parity. Keep Earnly Studio and Earnly Realms hidden.

## Acceptance criteria

1. A small pure helper returns a bounded warning strength for an approaching obstacle and zero for missing, passed, already-clear/oncoming-complete, or invalid obstacles.
2. Active Bounce Run rendering shows a right-edge “hazard ahead” cue before the nearest red crystal is fully visible.
3. The cue disappears once the hazard is clearly visible or no longer relevant, and never appears on idle, countdown-only, paused, result, or ended surfaces.
4. Reduced-motion mode keeps a static, non-animated cue.
5. Existing jump buffering, pause/interruption, obstacle reachability, scoring/reward and responsive tests continue to pass.
6. Add focused automated coverage for cue thresholds and a phone-sized running-state assertion.
7. Mirror every changed public file under `www/`.
8. Require every applicable exact-head workflow/job and branch rule, then normal expected-head merge, exact main QA, authoritative Pages publication, live root/`www/` smoke checks and post-deploy mobile WebKit.

## Allowed operations and gates

Ordinary implementation, tests, commits, same-repository PR, bounded CI recovery, normal expected-head merge, existing Pages deployment, fresh-guest live smoke and post-deploy WebKit are authorized. No spending, secrets, customer-data mutation, Apple submission, protection bypass, reward/economy changes, Studio/Realms exposure, or unrelated game changes.

## Exact next action

Create the deterministic branch from the recorded base SHA, register this task in the queue control file, implement the pure warning helper and Bounce Run canvas cue with root/`www` parity, extend focused tests, run the applicable local suite, and open the scoped PR.
