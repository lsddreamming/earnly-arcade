# Protected merge

- PR #615 merged normally through GitHub with expected head `c042b21ad829284ae7787f087d29577fb8c61be2`.
- GitHub merge SHA: `5526f697fdd502e78e9edda24f0fac172c6bbfd0`; PR is closed and merged. The control queue on `main` includes the product task and linked recovery.
- Main push QA has started for this SHA. Core `Earnly automated tests` run `48141320210` is queued; Safari `48141319971`, Arcade trio `48141320101`, Spuddy Turf `48141319890` are in progress; Neon Slice `48141320648` is queued. Other applicable runs may appear.
- Exact next action: require successful main QA jobs for this merge SHA, then authoritative Pages publish and post-deployment mobile WebKit. Verify live homepage, catalog, root and `www` Brick Breaker pages/assets/navigation and the Continue shortfall. Keep the release gate open and do not claim a new game or send completion until verified live.
