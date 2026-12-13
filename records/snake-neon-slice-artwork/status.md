# Snake and Neon Slice artwork status — 2026-12-13

Claim: `records/snake-neon-slice-artwork/start.md`.
PR: #634 https://github.com/lsddreamming/earnly-arcade/pull/634
Branch: `automation/queue-snake-neon-slice-artwork`
Exact head: `f304a1561dca46b8f69bff6f9269a066ea4ec6c7`
Base/main at creation: `7f1fe4bb270ce6e9d209ff09aa42958275bbee6e`
Files: only four WebP assets (Snake and Neon Slice, root and `www/`) plus `docs/development-continuation.md` task registration.
Local visual review: both game-specific 800×500 covers visually inspected; optimized sizes 25,000 and 86,572 bytes. Root/`www/` each reuse identical Git blob.
Checks: pending; inspect every applicable exact-head workflow and current branch rule before normal expected-head merge.
Merge: pending.
Deployment/live: pending. The current published site still has the old photos until PR #634 merges and Pages publishes.
Next: reconcile exact-head checks, merge eligibility, authoritative Pages, and public cards/navigation/guest play. Do not duplicate this claim or the separate watchdog gate.

## CI progress — same exact head

Seven of eight applicable PR workflows completed successfully, including native simulator, Neon Slice polish, Spuddy Turf, Safari clarity, Arcade trio, Memory, and Tower architecture. Core `Earnly automated tests` run 49143998217 has successful `simulation-and-contracts`; desktop Chromium and mobile WebKit shards 1–3 are still in progress. No retry or repair used. Do not merge until all four smoke jobs pass on the exact head and current rules/reviews/base are rechecked.

## Exact-head gate passed — 2026-12-13

PR #634 remains non-draft, same repository, mergeable/clean at exact head `f304a1561dca46b8f69bff6f9269a066ea4ec6c7` and base/main `7f1fe4bb270ce6e9d209ff09aa42958275bbee6e`. All eight applicable PR workflows and all 19 check jobs succeeded on first attempt, including native simulator, Neon Slice QA, desktop Chromium, and all three mobile WebKit smoke shards. Active main ruleset 28564909 requires five core checks (all successful), zero approving reviews, no bypass actors; no review was requested or submitted. No retry or repair used. Next: immediately refetch PR/main and merge normally with expected head; then verify exact-main QA, authoritative Pages, and public art/play.

## Protected merge — 2026-12-13

PR #634 merged normally with expected head `f304a1561dca46b8f69bff6f9269a066ea4ec6c7` after fresh main/PR reconciliation. GitHub returned merge SHA `6447fdeedb591e2a10b9febb440fae043dc1a54b`; a fresh read confirms PR merged/closed and main exactly that SHA. Exact-main QA, authoritative Pages and live public card/play verification are pending. Do not repeat merge or deployment.

## Main-QA release gate — 2026-12-13

Exact-main `Spuddy Turf QA` run 49147997163 failed in job 151188083717 before tests because the Ubuntu runner received HTTP 403 from Microsoft's apt repository while Playwright installed browser dependencies. The other two Spuddy Turf jobs passed. Diagnosis and untouched recovery budget are recorded in `main-qa-infra-failure.md`. Core main QA run 49147997166 is still in progress; Pages has not published the artwork merge. Await the full main outcome, then use only a justified bounded failed-job rerun if no conflicting attempt exists. Artwork is not verified live.

## Bounded transient recovery — 2026-12-13

Reserved and dispatched the one allowed failed-job rerun for Spuddy Turf push run 49147997163. GitHub accepted the request; run is now attempt 2 on exact main `6447fdeedb591e2a10b9febb440fae043dc1a54b`, with only the previously failed Ubuntu 24.04 desktop job in progress and the two previously successful jobs retained. See `transient-rerun-49147997163.md`. This consumes the transient rerun slot. Core exact-main QA continues. Await both results and Pages; do not re-dispatch.

## Exact-main QA passed — 2026-12-13

For exact main `6447fdeedb591e2a10b9febb440fae043dc1a54b`, core push run 49147997166 completed successfully: simulation/contracts, desktop Chromium and all three mobile WebKit smoke shards passed. The six other applicable push QA workflows succeeded; Spuddy Turf run 49147997163 succeeded on its one bounded failed-job rerun after the external apt HTTP 403. Pages workflow_run 49151979976 started for the same merge SHA and remains in progress. Await its successful publish job, exact deployed SHA and post-deploy mobile WebKit, then verify public art and navigation/play before closing.

## Authoritative Pages publish and live smoke — 2026-12-13

Pages workflow 49151979976 publish job 151200721204 succeeded. Its log checked out exact merge `6447fdeedb591e2a10b9febb440fae043dc1a54b`, uploaded the single Pages artifact with that build version, created deployment for the same SHA and reported success at 19:25:10 UTC. Post-deploy `Verify published catalog on mobile WebKit` job 151204171593 is still running.
Public `https://earnlyarcade.com/games.html` was reloaded after publish: both Snake and Neon Slice card images loaded at the new 800×500 dimensions and were visually inspected at catalog size. Home `index.html` loaded the new 800×500 Neon Slice preview. From the public cards, Neon Slice reached its guest round with the first-swipe cue; Snake reached a running round and result screen; navigation back to Games worked. This smoke run used one available Snake practice play and earned 0 Coins. No account or purchase controls were altered. Await post-deploy WebKit success before final completion.

## Verified live release — 2026-12-13

Fresh main remains `6447fdeedb591e2a10b9febb440fae043dc1a54b`, PR #634 is merged, and Pages run 49151979976 completed successfully on that exact SHA. Publish job 151200721204 and post-deploy `Verify published catalog on mobile WebKit` job 151204171593 both passed. Public `games.html` loaded both replacement 800×500 WebP photos at catalog size; home loaded the new Neon Slice art. Both public game links opened and live guest rounds started; navigation returned to the catalog. Root/`www/` binary parity was established by the same Git blob for each image. The one bounded Spuddy Turf infrastructure rerun succeeded and no further recovery was used. This artwork task is complete and live. The separate development-watchdog scheduled-delivery gate remains open; do not claim 15-minute operation from this release.
