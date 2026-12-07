# Paddle Rally verified live

- PR #607 merged at `0b32a23b031c590b6d0fdba6af6fb8a784cbe4bc`. Exact-main QA `47707219179`, Pages `47711226293` and post-deploy mobile WebKit `146277232961` passed.
- Fresh guest Chromium playtest on the deployed route at 390×664: entered a match, checked the 378×408 viewport-filling court, moved the paddle with a touch, paused and resumed, and let the game reach the normal Rally Over dialog. The earlier live verification confirmed the landing marker is absent.
- Root and www Games routes include a working Paddle Rally link and neither exposes Studio or Realms. Root and www game routes serve version 3 of the engine.
- Notification key: `pr-607-live-0b32a23`.
- Next: inspect and playtest Brick Breaker on a phone viewport as the next catalog candidate. Check current queue claims and open PR paths before selecting any implementation.
