# Exact-head checks progress 3 — PR #600

- Exact head remains `6660d3218b37789b9aed83d9f1a8c1f5e0986e81`; base remains `main` at `927046844874840369814db7fa0e070cec2a542c`.
- Newly verified: the exact-head Earnly iOS native build completed successfully.
- All completed exact-head workflows and jobs are successful. Protected desktop Chromium and all three mobile WebKit smoke jobs are in progress; Spuddy Turf QA and Neon Slice polish QA also remain in progress.
- No exact-head failure, review, or unresolved review thread is present. Active main protection still requires the same five strict contexts.
- Recovery slots used: 1. No retry, merge, deployment, or notification was created.
- Next action: wait for the four smoke jobs and the two remaining applicable workflows. If every exact-head result succeeds, reverify current main/base/head, rules, reviews, threads and mergeability before normal expected-head merge.
