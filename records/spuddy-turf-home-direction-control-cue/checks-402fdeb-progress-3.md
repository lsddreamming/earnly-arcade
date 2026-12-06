# Corrected-head checks progress 3

- Date: 2026-12-06
- Pull request: #604
- Corrected exact head: `402fdebde0992aba2812a6830a8380ad06e66dd9`
- Verified event: bot comment `7457364285` refers to Earnly iOS native build `47648780878`, attempt 1, on the corrected exact head.
- PR state: open, non-draft, same-repository, based on `main`, exact corrected head, mergeable but blocked by pending required checks.
- Corrected-head workflows: seven of eight workflows completed successfully, including corrected Spuddy Turf QA `47648780848`; all three turf jobs passed on macOS mobile WebKit, Ubuntu desktop Chromium and Ubuntu mobile WebKit. Earnly automated tests `47648780838` remains in progress.
- Required contexts: `simulation-and-contracts` passed. Desktop Chromium smoke and all three mobile WebKit smoke shards are in progress on the corrected exact head. No exact-head job has failed or been cancelled.
- Reviews: none required or submitted. Active `Protect main` ruleset remains enforced.
- Recovery budget: correction slot 1 of 2 consumed; no workflow rerun slot used.
- Exact next action: on the next GitHub wake, refetch the control file and durable state, verify PR #604 still has corrected head `402fdebde0992aba2812a6830a8380ad06e66dd9` against `main`, then require Earnly automated tests and all four remaining protected smoke contexts to conclude successfully before evaluating a normal expected-head merge. Stay quiet and do not rerun, correct, merge or notify while any required context is pending.
