# Verified deployment — Spuddy Turf island makeover

- Recorded: 2026-12-05 (America/Chicago)
- Repository: `lsddreamming/earnly-arcade`
- Pull request: #596
- Tested head: `d74536ef9804d35e3a30c05bc5bf1aa8a12eed96`
- Merge and current `main`: `06866784e27eb9082599ce306050ee12a3a70323`
- Main QA: workflow run `47548611655`, attempt 2 — success
  - shard 1 `145779077196`
  - shard 2 `145779077542`
  - shard 3 `145779078615`
  - simulation `145779078893`
  - desktop `145779079191`
- Authoritative Pages deployment: workflow run `47557824529`, attempt 2 — success
  - publish job `145792794320` — success
  - post-deploy mobile WebKit job `145792891418` — success
  - artifact `github-pages-2` / `15948527952`
  - artifact digest `sha256:4d4c292717b9ec101b4dbb1fe690bd7bbca4b780eed13e1edee756316abc8cbf`

## Live verification

Verified the public release at `https://earnlyarcade.com/spuddy-turf.html` as a fresh guest after the successful deployment.

- Illustrated start screen and projected coastal-island presentation loaded.
- Active play rendered the sculpted player Spuddy, territory tiles, vulnerable trail, minimap, paths and island scenery.
- Direction-pad steering updated the live match and exposed-trail guidance.
- Pause displayed the protective pause panel; resume returned to the same active match.
- Live assets loaded with the released cache keys: `spuddy-turf.css?v=4`, `spuddy-turf-renderer.js?v=3`, and `spuddy-turf.js?v=3`.
- `https://www.earnlyarcade.com/spuddy-turf.html` resolved to the canonical root page with the same release.
- Public navigation remained intact. Earnly Studio and Earnly Realms were absent.
- The exact deployment's post-deploy mobile WebKit verification passed.

Only browser-extension metadata errors were observed; no Earnly Arcade page error was present.

## Recovery accounting

The checked-in recovery budget is exhausted: one proven-transient main-QA rerun and one Pages publish-job retry (two total corrective actions).

## Exact next action

Create the durable completion/deduplication record, send the approved four-line live notice once, then inspect another established playable game before claiming the next bounded upgrade.
