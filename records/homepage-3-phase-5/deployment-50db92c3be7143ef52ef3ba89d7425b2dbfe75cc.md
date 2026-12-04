# Homepage 3.0 Phase 5 deployment

- Status: verified
- Verified at: 2026-12-03T18:36:03-06:00
- Pull request: https://github.com/lsddreamming/earnly-arcade/pull/583
- Exact merge: `50db92c3be7143ef52ef3ba89d7425b2dbfe75cc`
- Main QA: https://github.com/lsddreamming/earnly-arcade/actions/runs/47231150750
- Pages workflow: https://github.com/lsddreamming/earnly-arcade/actions/runs/47236249645
- Pages publish job: `144716059228`, success
- Post-deployment mobile WebKit job: `144716314264`, success
- GitHub Pages deployment: `8273007136`, success for the exact merge
- Production URL: https://earnlyarcade.com/#dailyBonusButton
- Exact public parity: 48 root/www file checks passed across both public hosts.
- Public exclusions: 32 Studio, admin, and Realms route and asset checks passed.
- Independent read-only mobile WebKit: Home Daily Gift, guest copy, one Claim action, Rewards navigation, catalog visibility, and root/www routes passed across both public hosts.
- Preserved: current reward value, cooldown and streak rules, server validation, balances, advertisements, prior homepage phases, and public Studio/Realms exclusions.
- Pending acceptance gates: a real signed-in production claim, physical iPhone Safari/native acceptance, and live rewarded-ad fill were not independently exercised. No native release was submitted.
