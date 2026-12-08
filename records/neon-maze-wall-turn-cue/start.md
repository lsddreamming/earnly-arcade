# Neon Maze wall-turn feedback — atomic start

- Task: `neon-maze-wall-turn-cue`.
- Approval: Justin's December 4 standing improvement authorization, December 5 game-by-game priority, and December 8 request to continue after PR #615.
- Owner: this continuation turn; deterministic branch `automation/queue-neon-maze-wall-turn-cue`.
- Claimed: 2026-12-08. Base main: `5526f697fdd502e78e9edda24f0fac172c6bbfd0`.
- Fresh open PRs: none configured for the active game queue; older unrelated PRs remain untouched.
- Live guest evidence: Neon Maze loaded from the Games catalog, a guest run consumed one of three plays, the board and directional controls rendered, and steering collected one cell. When movement reaches a wall, source `move` returns immediately without visible or accessible feedback; the active run says only “Swipe to steer.”
- Scope: provide a brief, legible wall/turn cue on blocked player movement, with a stable reduced-motion treatment and an accessible status. Keep it bounded to Neon Maze and its root/`www` mirror; preserve map, steering, sentries, timer, lives, sectors, chips, rewards, ads, account and security flows, native release configuration, and Studio/Realms exclusions.
- Acceptance: a blocked direction produces one concise cue and highlights the attempted adjacent wall; valid movement clears it; avoid repeated announcements from held/auto steering; pause, restart, collision and run end clear it. Verify mobile layout and reduced motion, focused tests and existing smoke, root/`www` parity, all applicable exact-head CI and branch rules, normal protected merge, main QA, Pages and post-deploy WebKit/live checks.
- Allowed operations: scoped source/test/control-file edits, same-repository PR, bounded CI correction, protected merge and existing Pages deployment. No native upload, spending or protections bypass.
- Recovery budget: one proven transient rerun and two corrective actions. If another claim appears, reconcile and yield without duplicate writes.
