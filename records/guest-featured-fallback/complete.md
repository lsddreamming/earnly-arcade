# Completion: guest-featured-fallback

Status: verified live
Observed: 2026-12-04
PR: https://github.com/lsddreamming/earnly-arcade/pull/587
Reviewed head: `8bfb799c82299b43e2bc8ebce4483a33e8969ee1`
Merge commit: `93cd977fb10a06e8df8c29fd71855163f246830c`

Verified evidence:
- PR #587 was a one-line regression assertion only: a clean guest Home banner must say `Featured Game`; the existing returning-player assertions still require `Continue Playing`.
- Every applicable exact-head PR workflow completed successfully before the normal GitHub merge.
- `main` still points to the signed merge commit above.
- Exact-merge main QA succeeded: https://github.com/lsddreamming/earnly-arcade/actions/runs/47393478442.
- Authoritative Pages publication run https://github.com/lsddreamming/earnly-arcade/actions/runs/47400444921 completed successfully for the exact merge SHA. Its `publish` and `Verify published catalog on mobile WebKit` jobs both passed.
- Publication verification compared the deployed root and `www/` Home/catalog assets byte-for-byte with the tested commit on both public hosts, verified the live mobile catalog and navigation, and required Earnly Studio and Earnly Realms preview routes to remain unavailable.
- A live browser smoke check loaded https://earnlyarcade.com/ successfully with the expected public Home navigation and a working game launch target. The clean-guest identity is covered by the exact-head fixture against the same byte-identical production assets; a stored-history browser continues to show `Continue Playing` as required.

Result:
The no-history fallback is protected as `Featured Game` while returning-player recency, launch behavior, account/economy controls, and public Studio/Realms exclusions remain unchanged.

Next action: this task is complete. With no active claim or unverified deployment remaining, the next coordinator pass should inspect the live public arcade for one bounded player-benefit improvement under Justin's standing authorization.
