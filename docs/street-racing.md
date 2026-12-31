# Earnly Street Racing

Owner decision, 2026-12-30: replace the open-world early access version with a rebuilt racing game on the Neon Getaway engine. The old version, its missions and its tests are removed; Git history before this change recovers them exactly.

- One self-contained page, `street-racing.html`, no downloads. Same address and same `earnlyStreetRacing` catalog key, so links, favorites and Keep playing carry over. `harbor-getaway.html` still forwards here.
- 12 races in three districts: races, knockouts, police races and three boss duels that award the boss's car. Five cars, upgrades, paint. Progress is device-local under `earnlystreet.*`. No Arcade Coins, ads, accounts or leaderboard.
- Rivals hold the pack around the player until about 80% of the race, then sprint at a fixed pace. `fin` in the `EV` list sets how hard that sprint is. A bot should win 30-70% of each race; `easy` softens the first one.
- `tests/street-racing.spec.js` needs real 3D, so it runs on desktop and the third WebKit machine only.
