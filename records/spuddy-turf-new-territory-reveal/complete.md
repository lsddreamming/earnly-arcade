# Complete

- Completed: 2026-12-06 00:39 America/Chicago
- Task: `spuddy-turf-new-territory-reveal`
- PR: [#601](https://github.com/lsddreamming/earnly-arcade/pull/601)
- Tested head: `ffa3b33b4cf782b5243a93103ba6c904bf3f4c8e`
- Merge/main SHA: `61239d806725a80fc238a93acc58e30f51f5fd6a`

## Verified release evidence

- Every applicable exact-head PR workflow and active protected-main requirement passed before the normal expected-head squash merge.
- All exact-main push workflows passed. Earnly automated tests run `47614505162` passed `simulation-and-contracts`, desktop Chromium, and all three mobile WebKit shards.
- Exact-main Spuddy Turf QA run `47614505131` passed engine tests and `tests/spuddy-turf.spec.js` on desktop Chromium plus mobile WebKit on macOS and Ubuntu. This includes exact newly-owned-cell coverage and the stable reduced-motion reveal at a 390×844 viewport.
- Authoritative Pages run `47618120593` initially hit a proven transient artifact-metadata race. Checked-in recovery 1 reran only failed jobs. Recovery publish job `145983314213` and post-deployment mobile WebKit job `145983402862` both succeeded for the exact merge SHA.
- Live `https://earnlyarcade.com/spuddy-turf.html` loaded as a fresh guest. A full Practice capture loop increased coverage from 1.6% to 3.4%, reported `Patch claimed · +1.9%`, visibly highlighted only the newly claimed cells in gold/white, and cleared into normal blue territory after the brief reveal.
- Live root and `/www` `spuddy-turf-engine.js` assets were byte-identical and contained the exact-cell claim event. Live root and `/www` renderer assets were byte-identical and contained the 1.2-second local-player reveal.
- `/www/spuddy-turf.html` loaded with its `/www/games.html` navigation, the public `www` hostname redirected safely to the canonical live page, and the game returned to the live Games catalog.
- The live Games catalog exposed Spuddy Turf and no Studio or Realms link/text. Post-deploy WebKit also verified Studio and Realms assets unavailable on root and `/www`.

## Player benefit

Players can now see exactly where a completed loop added territory instead of having the new patch immediately blend into existing blue land. Rival-cut feedback remains a separate existing event, and mechanics, scoring, saves, economy, ads, purchases, security, and native release configuration were unchanged.

## Notification and exact next action

Send the approved four-line completion update once. On the next scheduled or webhook pass, refetch the control/state and inspect the next established playable game without a verified polish pass. Do not resume Studio work, duplicate this task, or claim another improvement before reconciling any newer active record.
