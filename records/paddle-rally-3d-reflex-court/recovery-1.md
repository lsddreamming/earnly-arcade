# Recovery 1 — Paddle Rally court sizing and tuned speed assertion

- PR #607, head `148bc91e52d5c48e9abaa8ac63612e279d9ea578`.
- The Arcade trio Chromium and WebKit jobs expected the former 780 speed ceiling; the approved curve is 920. Mobile WebKit and shared smoke reported an undelivered ResizeObserver notification when sizing the canvas backing buffer changed its intrinsic layout. The focused WebKit sound/reduced-motion case also timed out at a full-page load wait during reload.
- Correct the layout dependency by reserving lobby aspect ratio, taking the active canvas out of layout, observing the wrapper and updating backing dimensions on the next animation frame. Keep every existing browser assertion, pin the published 920 cap, and wait for DOM readiness plus the existing assertions on the sound test’s reloads.
- Finish local regression checks and push one non-force correction commit. Require all applicable CI on the new head and preserve release order behind Perfect Drop.
