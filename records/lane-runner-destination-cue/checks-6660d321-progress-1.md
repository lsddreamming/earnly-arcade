# Exact-head checks progress 1 — PR #600

- Exact head remains `6660d3218b37789b9aed83d9f1a8c1f5e0986e81`; base remains `main` at `927046844874840369814db7fa0e070cec2a542c`.
- PR is open, same-repository, not draft, not merged, mergeable, and blocked only while strict checks remain pending.
- The corrected protected `simulation-and-contracts` job passed on exact-head run `47595890970`, confirming recovery 1 fixed the deterministic VM harness failure.
- All completed applicable exact-head jobs are successful. Desktop Chromium smoke, three mobile WebKit smoke shards, iOS simulator, Safari clarity, Spuddy Turf and remaining polish jobs are still queued or running.
- Reviews: none. Unresolved review threads: none.
- Recovery slots used: 1. No retry, merge, deployment, or notification was created.
- Next action: wait for every remaining applicable workflow and all four pending protected smoke contexts on this exact head. Reverify head/base/rules/reviews/threads before an expected-head normal merge only after the entire exact-head set succeeds.
