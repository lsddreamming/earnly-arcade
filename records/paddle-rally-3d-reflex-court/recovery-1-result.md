# Recovery 1 result

- Pushed expected-head correction `ecdbdb162ccffe4b78d87f37c4413a1cc41d97c0` to PR #607.
- Seven engine and 19 focused local Chromium tests passed, including the shared speed-cap assertion, smoke page load, viewport fit, and sound/reduced-motion test.
- The wrapper owns the active layout, the lobby has a fixed CSS aspect ratio, and the ResizeObserver schedules backing-buffer changes after notification delivery. No warnings or assertions were suppressed.
- Require exact-head Chromium and mobile WebKit results and retain the preceding release gate for #606. No reruns or merge requests were issued.
