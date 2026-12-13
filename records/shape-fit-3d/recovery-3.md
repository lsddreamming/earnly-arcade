# Shape Fit 3D recovery 3 — owner approved 2026-12-13

Justin explicitly approved one additional scoped repair after being told that `docs/development-continuation.md` limits this queue item to two corrective actions. This is a one-time exception for PR #635 only.

Exact failing head: `ca9051e73678c8511691a4219b75ddc31e8c21f9`. Core run `49164485286`, mobile WebKit shards 1/3, 2/3 and 3/3 failed the Shape Fit depth step with `TypeError: null is not an object (evaluating 'scene.add')`. `WebGLRenderer` construction failed, leaving `THREE` set while `scene` was null. Desktop geometric play, simulation and native build passed.

Allowed correction: guard scene-dependent mesh creation; offer a playable Canvas 2D perspective fallback when WebGL or the Three module is unavailable, preserving the same `ShapeFitRules` geometric collision, input, reward and result flow; add a forced-no-WebGL browser regression; keep root and `www` parity. No economy, backend, security, other games, purchases, native signing or release changes. Require fresh exact-head CI including all mobile WebKit shards, normal protected merge, exact-main QA, authoritative Pages and live public guest play. Do not infer physical iPhone FPS or signed-in reward/leaderboard verification from emulation.

Owner session `/root` holds PR #635. Do not duplicate the branch, PR, recovery attempt, merge or deployment.
