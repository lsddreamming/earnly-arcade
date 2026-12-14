# Recovery 1 — remove 320px standing overflow

- Claimed: 2026-12-14T08:26:00Z
- Task: `spuddy-turf-player-rank-anchor`
- Parent pull request: #638
- Failed exact head: `57855116c08c12fd0871f5547c409caa8ba2a668`
- Failed workflows: Spuddy Turf QA `49237853651`, Earnly automated tests `49237853723`
- Proven failure: desktop Chromium job `151476958010` reported `document.documentElement.scrollWidth === 324` at a 320px viewport in the existing onboarding/result tests and the new rank-anchor test. The new `.rank.player { white-space: nowrap }` rule is the only scoped CSS addition capable of forcing a four-chip standings row beyond its flexible 300px content width. The same exact-head Spuddy jobs failed on mobile WebKit, while all non-layout assertions in the focused test reached the final overflow assertion.
- Separate evidence: Neon Slice mobile-WebKit job `151476958143` timed out waiting for its result overlay after a successful slice; its desktop matrix passed. Treat it as an unrelated exact-head failure to re-evaluate on the corrected head, not as authority for a separate retry or production change.

## Fixed action

Remove only the player-row `white-space: nowrap` declaration from both root and `www/` Spuddy Turf CSS. Preserve the player highlight, true rank, accessible label, standings order, every test assertion, and all gameplay behavior.

## Budget

This is corrective action 1 of 2. No transient rerun is used.

## Exact next action

Commit the root and `www/` CSS correction on `automation/queue-spuddy-turf-player-rank-anchor`, record the new exact head, and await all automatically triggered exact-head workflows without manual reruns.
