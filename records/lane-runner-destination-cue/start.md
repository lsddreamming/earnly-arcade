# Lane Runner destination-lane cue

- Claimed: 2026-12-05 (America/Chicago)
- Approval origin: Justin’s December 5 standing priority to upgrade established playable games one at a time.
- Repository: `lsddreamming/earnly-arcade`
- Base branch/SHA: `main` at `927046844874840369814db7fa0e070cec2a542c`
- Deterministic branch: `automation/queue-lane-runner-destination-cue`
- Game key: `laneRunner`
- Live route: `https://earnlyarcade.com/lanerunner.html`
- Overlap check: no open `automation/queue-*` PR, matching branch, durable record, or open PR changing Lane Runner paths was found.

## Fresh-guest playtest evidence

A live guest run survived 18 seconds and passed three cars. The fixed lane arrows and lane label worked, the board became crowded as intended, and the result feedback was clear. During a rightward lane change, however, the destination lane already contained approaching traffic; the control gave no warning until the collision ended the run. On a phone, the player’s thumb and the low control strip make that destination-lane risk harder to judge at the moment of input.

## Brief

Add one mechanics-neutral destination-lane danger cue to Lane Runner’s existing left/right arrow controls. Derive it only from current obstacle positions and the lane the corresponding arrow would enter. Show the cue only while a car is inside a bounded near-approach window; clear it outside active play and when the lane is unavailable. Preserve traffic generation, speed, collision, player interpolation, input, time, passed count, rewards, plays, account/economy behavior and existing layout.

## Acceptance criteria

- The left or right arrow receives a visible, non-flashing danger state only when its destination lane contains near-approaching traffic.
- The accessible name also identifies approaching traffic without replacing the existing movement action.
- The cue clears when the threat leaves the bounded window, play pauses/ends, or that direction is unavailable.
- No cue appears for distant traffic or for the current lane.
- Existing swipe, pointer, keyboard, pause/resume, collision, scoring and reward behavior is unchanged.
- Root and `www` Lane Runner files remain byte-identical.
- Add deterministic coverage for near/distant lanes and active/paused/ended visibility, plus phone-sized Chromium/WebKit interaction.
- Require every applicable exact-head workflow/job and active branch rule before normal expected-head merge, then exact-main QA, authoritative Pages, live root/`www` smoke and post-deploy mobile WebKit.

## Allowed operations and limits

Ordinary scoped code/tests, commits, same-repository PR, bounded CI correction, protected expected-head merge and existing Pages deployment are authorized. Do not change accounts, economy/reward amounts, ads/purchases, anti-cheat, server validation, secrets, native release settings, Studio or Realms. Recovery slots used: none.

## Exact next action

Register the same brief in the control file on `automation/queue-lane-runner-destination-cue`, inspect the current Lane Runner tests/workflow, implement only this cue in mirrored files, add deterministic regression coverage, run focused tests, commit, and open the scoped same-repository PR.
