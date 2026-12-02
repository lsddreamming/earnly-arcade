# Phase 1 installed-cache verification

- PR: [#575](https://github.com/lsddreamming/earnly-arcade/pull/575).
- Current reviewed head: `ea3be4c3b7121043c3f2b76f651df131b90ae4e8`.
- Chromium installed the baseline service worker and updated it to Phase 1 on the same local origin. After the new worker took control, Home, Missions, Rewards and Profile opened offline from the refreshed cache.
- The UI and the five mobile WebKit screenshots match the previous review. CI, merge and live deployment remain pending.
