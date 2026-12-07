# Brick Breaker video clarity claim

- Owner input: December 7 iPhone screen recording through levels 1–3, including level clear, ball loss, and paid Continue.
- The recorded flow advances correctly and Continue returns to the same board. The large `HIT STREAK` canvas overlay persists in the moving ball lane, and `DRAG TO STEER` is drawn beneath the paddle during play. The recording shows the sound button muted; preserve the player's setting.
- Unique branch: `automation/queue-brick-breaker-video-clarity`. Scope: compact streak into header and show steering hint only while ready, with root/`www` parity and focused tests. Preserve physics, level progression, rewards, plays, paid Continue, audio policy and native settings.
- No other claim/branch with this task slug existed at claim time. Require exact-head CI and protected merge, then main QA and Pages/live verification.
