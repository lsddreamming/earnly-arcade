# Spuddy Turf Practice result loop stat — start

- Task ID: `spuddy-turf-practice-result-loop-stat`.
- Approval: Justin's December 4 standing ordinary-improvement authorization and December 5 established-game priority.
- Deterministic branch: `automation/queue-spuddy-turf-practice-result-loop-stat`.
- Live evidence (December 10, 2026): a phone-scale fresh-guest Practice run completed a capture loop, increasing territory from 1.6% to 2.4% with a clear `Patch claimed · +0.8%` toast. The result then showed `0 Rival trails you cut` even though Practice explicitly has no rivals. Battle's rival-cut wording remains useful and readable.
- Scope: make only the secondary result stat mode-specific. Practice shows `Loops closed` with `state.captures`; Turf battle continues to show `Rival trails you cut` with `state.cuts`.
- Acceptance: Practice and Battle results expose the correct label/value after a run; 320–440px presentation remains readable; root and `www/` game assets match; existing movement, capture, cut, scoring, timer, save, reward, account, economy, ad, purchase, security and native behavior is unchanged; Studio and Realms remain hidden.
- Verification: focused Spuddy Turf browser coverage plus every applicable exact-head workflow/job and branch rule, normal expected-head merge, exact main QA, authoritative Pages, live root/`www/` phone checks and post-deploy mobile WebKit.
- Dependencies/overlap: Safe Cracker PR #622 is complete; no open `automation/queue-` PR or overlapping Spuddy Turf PR was found. Existing old unrelated PRs are left untouched.
- Recovery budget: one proven transient rerun and at most two corrective actions, with atomic recovery records before use.
- Exact next action: create the deterministic branch from current `main`, add the queue entry and scoped root/`www/` implementation plus focused tests, then open one same-repository PR and await its exact-head gates.
