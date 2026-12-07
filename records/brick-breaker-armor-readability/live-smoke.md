# Live web smoke — Brick Breaker armor

- Task: `brick-breaker-armor-readability`, PR #610, merge `d39e50ff1065ef42228b9f62d70fcdc3ad4df292`.
- Pages run `47877861934` published artifact `16086421384` for this exact merge; post-deployment mobile WebKit job `146834543314` succeeded.
- HTTPS `/brickbreaker.html` and `/www/brickbreaker.html` both responded 200 with identical 64,011-byte bodies and SHA-256 `e9679aba0cf4388759c160a8c8202e54f7a1bbc2a3154acfaf768812d356589e`, matching the tested source. Home and Games also responded 200.
- Public browser inspection loaded Brick Breaker Level 1 on both routes, showing the updated “Armor · 2–3 hits” legend, leaderboard, start control, and normal navigation. Games catalog exposed Brick Breaker. No Studio or Realms navigation was visible.
- Fresh guest has 0 plays left. A complete live phone match and visual confirmation of post-hit armor pips cannot yet be performed with the normal allowance. Do not alter entitlement or rewards for verification. Recheck after the ordinary play refresh.
- Separate Tower main mobile WebKit retry is recorded under `recovery-1.md`; its outcome remains pending at the time of this smoke record.
