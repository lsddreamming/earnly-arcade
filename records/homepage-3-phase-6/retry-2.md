# Homepage 3.0 Phase 6 — recovery slot 2

- Task: `homepage-3-phase-6`
- PR: https://github.com/lsddreamming/earnly-arcade/pull/584
- Head before correction: `de495f094a441c93f7fd934786a950b861d58303`
- Failed exact-head run: https://github.com/lsddreamming/earnly-arcade/actions/runs/47243109822
- Failed rerun job: `144757671540`
- Claim: recovery attempt 2 of 2
- Evidence: mobile WebKit deterministically measured Home bottom padding 100px while the fixed navigation required at least 104px. The failure is within the approved Phase 6 responsive-navigation scope.
- Planned correction: increase only mirrored Home bottom clearance, preserve safe-area handling and every route, then require fresh exact-head CI.
