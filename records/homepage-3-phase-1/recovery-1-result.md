# Homepage Phase 1 recovery 1 result

- December 2, 2026. Updated [PR #575](https://github.com/lsddreamming/earnly-arcade/pull/575) to `cbbdba204d39efda455e375ecf0108c0aaa23668` against `3707a7ce853a89d9b5d92154dda7997bf9151f15`.
- Preserved static public navigation, the legacy Home account shortcut, the relocated Profile account link, account deletion discoverability, and Profile shortcut checks. Confirmed 22 targeted Chromium and WebKit cases locally, including the Neon Slice bomb-hit test and 320px Games mirror. No Neon Slice code or assertion changed.
- The tested tree matched the GitHub commit tree. GitHub confirmed the updated PR head and scheduled 12 workflows, including [required QA](https://github.com/lsddreamming/earnly-arcade/actions/runs/46845662754) and [Neon Slice QA](https://github.com/lsddreamming/earnly-arcade/actions/runs/46845662726). Full CI and the recorded protected-merge gate remain pending.
