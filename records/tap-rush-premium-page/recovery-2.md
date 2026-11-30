# Recovery 2

- November 30, 2026. [PR #561](https://github.com/lsddreamming/earnly-arcade/pull/561), head `deb63d091e91f5d9c40ccf3dcb266d4d22a30a40`.
- [Desktop Chromium smoke](https://github.com/lsddreamming/earnly-arcade/actions/runs/46512322253/job/142178636641) failed twice because the classic clarity test queried the pre-overhaul Tap Rush stat markup. The test now targets four lobby stat cards and checks the inline instructions and guide link. The existing overflow, font, tap-target, viewport, and native parity constraints remain in effect.
- 35 local Chromium cases passed across classic clarity and Tap Rush. Publish the test-only change on the existing branch with a fast-forward from the investigated head. Hosted CI, including WebKit, is still required.
