# Verified completion — Spuddy Turf home-direction control cue

- Completed: 2026-12-06 (America/Chicago)
- Repository: `lsddreamming/earnly-arcade`
- Pull request: #604
- Tested head: `402fdebde0992aba2812a6830a8380ad06e66dd9`
- Merge SHA: `e98d9e601b743788b692fdcd492283bd61e22244`
- Merge: normal GitHub expected-head merge.
- Recovery slots used: 1 of 2 correction slots; no workflow rerun slot.

## Release verification

- Exact-main QA and the authoritative Pages workflow completed successfully.
- `Publish Earnly Pages after QA` run `47655420235` succeeded for the exact merge SHA.
- Publish job `146100609424` and post-deploy mobile WebKit job `146100732351` succeeded.
- Production root and `www/` Spuddy Turf JavaScript and CSS matched the exact merge.
- A fresh-guest phone-width Practice loop verified the homeward cue moved with the route, preserved accessible labels, cleared on returning home, and left capture feedback and navigation intact.
- Earnly Studio and Earnly Realms remained unavailable.
- Completion notification key `live-pr-604-e98d9e6` remains reserved in `live-e98d9e6.md`.

## Player benefit

When a player leaves safe territory, the matching direction control now points toward home, reducing the need to translate a small HUD word while steering under pressure.

## Exact next action

Before any new claim, re-fetch `main`, this state branch, open same-repository PRs, configured queue branches, and coordinator status. If no active work exists, play a full Spuddy Turf capture loop on a phone viewport, assess claimed-area and rival-cut readability, and register at most one worthwhile bounded controls, challenge, readability, or feedback improvement. Keep Studio work paused and Realms hidden.
