# Status — Neon Slice 3D visual overhaul

- Updated: 2026-12-12 10:39 CST
- State: the single allowed transient rerun is active for the cancelled exact-head WebKit shard.
- Product branch: `automation/queue-neon-slice-3d-visual-overhaul`
- Exact head: `715773c5401d5127ff006e77f0414d0ca16648e6`
- Current base/main: `45484153352807e4a4947e6ce70edbc48204aa9a`
- PR: [#629](https://github.com/lsddreamming/earnly-arcade/pull/629), same-repository, open, non-draft, mergeable.
- Scope remains the approved dimensional night-market visual overhaul.
- Recovery 1: old-head WebKit failures in jobs `150668359904` and `150668360189` shared one round-progress timing assertion. Removed two presentation-only per-frame costs; no gameplay or test behavior changed.
- Root/`www/` presentation and CSS blobs match on the new head.
- Automated-test run `48991738788`: contracts, desktop, WebKit 1/3 and WebKit 2/3 passed; WebKit 3/3 job `150687666481` was cancelled during its smoke-suite step after earlier sections passed.
- Transient rerun: atomically claimed in `transient-rerun-150687666481.md`; GitHub accepted the rerun. Replacement WebKit 3/3 job `150710223506` is in progress on the same exact head.
- Recovery budget: correction 1 of 2 used; the one transient rerun is now used.
- Other applicable exact-head workflows are successful.
- Required ruleset: `28564909` active on `main`, strict current-base policy, normal PR only, no bypass actor, required contracts/desktop/all three WebKit contexts.

## Exact next action

Wait for replacement job `150710223506` on exact head `715773c5401d5127ff006e77f0414d0ca16648e6`. Do not start another rerun. If it passes, re-read PR, current main, reviews, every exact-head job and the effective rules, then claim and perform one normal expected-head merge and verify descendant main QA, authoritative Pages, live root/`www/` phone play and post-deploy WebKit. If it fails, diagnose that exact job before deciding whether recovery 2 is safely supported.
