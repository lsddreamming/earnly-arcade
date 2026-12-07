# Brick Breaker spectacle and audio

- Approval: Justin's December 7 request after a live play to upgrade the graphics further and add stronger sounds.
- Base: main merge `d39e50ff1065ef42228b9f62d70fcdc3ad4df292`; no open Brick Breaker PR at claim time.
- Branch: `automation/queue-brick-breaker-spectacle-audio`.
- Scope: richer code-rendered arena lighting, hit/clear/power effects, and distinct Brick Breaker audio feedback using existing shared sound, mute and ad policy. Add a visible in-game sound toggle if layout permits.
- Preserve physics, play limits, rewards, paid Continue, saves, accounts, ads, native release settings, root/`www` parity and Studio/Realms exclusions. No asset downloads or money changes.
- Acceptance: visual states at phone and desktop including reduced motion, meaningful hit/paddle/armor/power/clear sound signatures with mute/ad suppression and concurrency limits, focused gameplay regressions, every applicable exact-head CI, normal protected merge, main QA, Pages and live route smoke. Treat the previous live phone armor match gate separately.
