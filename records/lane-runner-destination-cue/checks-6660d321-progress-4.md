# Exact-head checks progress 4 — PR #600

- Exact head remains `6660d3218b37789b9aed83d9f1a8c1f5e0986e81`; base remains `main` at `927046844874840369814db7fa0e070cec2a542c`.
- Newly verified successful exact-head workflows: Spuddy Turf QA and Neon Slice polish QA.
- Every applicable workflow except the aggregate Earnly automated tests workflow is now complete and successful. Inside that workflow, `simulation-and-contracts` passed and protected desktop Chromium plus all three mobile WebKit smoke jobs remain in progress.
- No exact-head failure, review, or unresolved review thread is present. Main protection remains active and strict with the same five contexts.
- Recovery slots used: 1. No retry, merge, deployment, or notification was created.
- Next action: wait for the four protected smoke jobs. If they all pass, re-fetch current main and PR state, confirm exact head/base, all workflow conclusions, active rules, reviews, threads and mergeability, then merge normally with the expected head SHA.
