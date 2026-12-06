# Perfect Drop 3D verified live

- PR #606 merged at `c0a42577f4966034a796f880317b2ef7f5161f58` after passing exact-head checks.
- Exact-main QA `47687099711` and Pages `47692798980` succeeded. Its publish and post-deploy mobile WebKit jobs both passed, including catalog and root/www verification.
- In a fresh phone-sized Chromium guest session, the live route https://earnlyarcade.com/mini.html?game=perfectDrop loaded the deployed version 2 assets. Standard Start and Drop controls immediately showed “Watch it land” and “POSITION LOCKED,” followed by “PERFECT! · +1 HIT.” The run stayed within the ordinary guest free play and did not reach any purchase or settlement prompt.
- The game now has the projected 3D chamber and tighter opening timing. Notification key: `pr-606-live-c0a4257`.
- Next: continue #607 Paddle Rally on current main and finish its exact-head QA, expected-head protected merge and Pages verification.
