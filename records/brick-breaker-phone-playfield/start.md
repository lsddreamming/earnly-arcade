# Brick Breaker phone playfield

- Game key: `brickBreaker`. Justin approved widening the portrait phone playfield after a live 390×664 guest playtest showed a 234px-wide board despite usable space.
- Base: `0b32a23b031c590b6d0fdba6af6fb8a784cbe4bc`; Paddle Rally verified complete and no active queue PR. Branch: `automation/queue-brick-breaker-phone-playfield`.
- Scope: widen the portrait court while keeping its original proportions and physics. Trim in-run chrome and keep the level HUD, pause/quit, power-up timers and next-level action usable. Preserve lobby, landscape, desktop, results, continuation, rewards, accounts, native release settings, and root/www parity.
- Verify short and tall phones, drag scaling, next-level geometry, pause/replay, current Brick Breaker tests and normal exact-head checks, protected merge, exact-main QA and Pages. Verify a live phone guest run before advancing.
