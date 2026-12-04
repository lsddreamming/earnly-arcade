# Homepage 3.0 Phase 6 deployment

- Verified: 2026-12-03 America/Chicago (2026-12-04 UTC)
- PR: https://github.com/lsddreamming/earnly-arcade/pull/584
- Reviewed final head: `16071c7bb316c0c492af8ebc3159a33e7b69dd1d`
- Protected merge commit: `5e95fb5d0c774ff91d3861b3cedb86b236352db3`
- Main at publication: `5e95fb5d0c774ff91d3861b3cedb86b236352db3`

## Main QA

Earnly automated tests push run 47259463702 completed successfully for the merge commit:
https://github.com/lsddreamming/earnly-arcade/actions/runs/47259463702

Successful jobs included simulation-and-contracts, desktop Chromium, and mobile WebKit shards 1/3, 2/3 and 3/3. All other path-applicable main push workflows also completed successfully: Tower architecture, Safari save clarity, Memory polish, Spuddy Turf, Neon Slice polish and Arcade trio polish.

## Pages publication

Publish run 47265318176 completed successfully for the exact merge commit:
https://github.com/lsddreamming/earnly-arcade/actions/runs/47265318176

- Pages artifact: `github-pages-1`, artifact ID `15808246607`, SHA-256 `0151d2eb58383e885bdacfa2e929d02701b67ab33d643b17362cc7c1055323c1`
- Pages build version/deployment ID: `5e95fb5d0c774ff91d3861b3cedb86b236352db3`
- GitHub reported the deployment successful.
- Published environment URL: https://earnlyarcade.com/
- The run rechecked that main still equaled the tested commit immediately before deployment.

## Post-deployment verification

Hosted job `Verify published catalog on mobile WebKit` completed successfully after publication. It verified exact deployed root and `www` catalog assets on both production hosts, the public game catalog and native mirror, and the configured Studio/admin/Realms exclusions.

A fresh read-only live inspection also confirmed:

- Home renders Continue Playing, Quick Games, Big Adventure Games, Daily Gift, Arcade Shop, Ranks and Chat.
- The six Home/Games/World/Missions/Rewards/Profile navigation destinations remain present.
- `home-phase-6.css?v=1`, `home-phase-6.js?v=1` and all three Phase 6 shortcut icons are loaded on the public root.
- The same Phase 6 assets and sections load under `/www/index.html`.
- `www.earnlyarcade.com` resolves to the canonical HTTPS homepage.
- Earnly Studio and Earnly Realms are absent from the rendered public homepage.
- No native release was submitted.

Physical iPhone/native-device and real production-account acceptance remain pending as explicitly non-blocking manual evidence.
