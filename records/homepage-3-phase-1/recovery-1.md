# Homepage Phase 1 recovery 1

- December 2, 2026. [PR #575](https://github.com/lsddreamming/earnly-arcade/pull/575), head `ea3be4c3b7121043c3f2b76f651df131b90ae4e8`.
- [Required QA](https://github.com/lsddreamming/earnly-arcade/actions/runs/46838374889) reproduced smoke failures on desktop Chromium and two mobile WebKit shards. The failing tests cover static navigation, the moved signup and account options, and Profile shortcuts.
- Validate a scoped correction that preserves those behaviors, integrate the current main `3707a7ce853a89d9b5d92154dda7997bf9151f15`, and verify relevant tests before updating this PR only. Keep the Neon Slice failure evidence and require fresh full CI. No change to branch rules or production.
