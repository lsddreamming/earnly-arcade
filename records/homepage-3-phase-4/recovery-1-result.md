# Phase 4 recovery 1 result

December 3, 2026. [PR #580](https://github.com/lsddreamming/earnly-arcade/pull/580) advanced normally to b1d3132c0afcc1f733a8f40f278e4b03ed55e284, tested source tree dc292ff04a01cccb4be44d269aea89ac660cbec7, on base 152ff0166029ea222fc5a5d2ea2f3e21f2c337b6. Only tests/neonbreach.spec.js changed. The native smoke now checks Discover Games and three links in each row, while still asserting that the App Store promotion is hidden. The focused case passed in Chromium and emulated Mobile WebKit.

The complete local replay of the failing CI step passed 67 of 68 cases, including both corrected cases. The only local failure was the unchanged Games tab's randomized 320px density case. With the same Spud’s Kitchen first-pick seed, baseline Phase 3 and this Phase 4 checkout both measure the Play button bottom at 512.375px against the existing 504px bound. No Games code or assertion was changed. This unrelated local failure was not the reported GitHub regression. Require a clean GitHub run on the new head.

Fresh [main PR QA](https://github.com/lsddreamming/earnly-arcade/actions/runs/47050214486) and [iOS simulator](https://github.com/lsddreamming/earnly-arcade/actions/runs/47050214667) queued, with the other eight applicable workflows. Do not rerun the old head. One bounded recovery action remains.
