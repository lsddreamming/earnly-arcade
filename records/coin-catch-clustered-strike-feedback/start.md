# Coin Catch clustered strike feedback

- Status: claimed
- Approval origin: Justin's December 4 standing ordinary public improvement authorization, with the December 5 priority for play inside established games.
- Claimed: 2026-12-06
- Deterministic branch: `automation/queue-coin-catch-clustered-strike-feedback`
- Repository: `lsddreamming/earnly-arcade`
- Live evidence: A fresh guest run on the published Coin Catch page reached Level 3 and 10 catches. During a Level 2 clustered landing, the strike meter advanced from 0/5 to 4/5 while the replaceable live/canvas cue showed only the last single missed coin, making the combined penalty hard to read.
- Trusted repository evidence: `coincatch.html` processes every missed coin separately inside one animation frame, and both `catchFeedback` and `showLiveTip` replace earlier cues. `coin-catch-rules.js` already guarantees route feasibility; the problem is feedback, not spawn fairness.
- Scope: Aggregate only same-frame missed-coin feedback so players see how many coins were missed and the total strike change. Preserve one strike per missed coin, two strikes per caught bomb, the five-strike limit, spawn planning, controls, tickets, rewards, XP, local medals, leaderboard behavior, and all account/server rules. Keep root and `www` mirrors aligned.
- Acceptance criteria:
  1. One missed coin keeps the existing singular feedback and one-strike result.
  2. Two or more coins missed in the same animation frame apply the same total strikes as today but expose one combined visible/live cue naming the count and resulting strike total.
  3. A same-frame cluster that reaches five strikes ends the run normally after the combined cue state is recorded; bomb feedback remains distinct and unchanged.
  4. Root and `www` Coin Catch pages remain byte-identical, phone controls remain usable at 320–440 px, and targeted regression coverage proves singular, clustered, terminal, and bomb cases.
- Verification: targeted Coin Catch Playwright tests; exact-head required `Earnly automated tests` jobs and every applicable workflow/branch rule; normal expected-head merge; exact-main QA; authoritative Pages deployment; live root/`www` guest smoke and mobile WebKit.
- Dependencies and overlap: No open `automation/queue-*` PR, matching branch, claim, or matching PR existed at claim time. Stale PR #33 overlaps only the shared result component; this task does not modify shared results. Existing Studio work remains paused.
- Allowed operations: scoped implementation, tests, commits, same-repository PR, at most the checked-in bounded recovery slots, protected expected-head merge, existing Pages deployment verification, and read-only live checks.
- Gates: stop for personal authentication, unavailable authority, required human/device approval, credentials, spending, exhausted recovery, or a major unapproved product decision.
- Exact next action: create the deterministic queue branch from current `main`, register this brief in the control file, then implement and test the root/`www` feedback aggregation.
