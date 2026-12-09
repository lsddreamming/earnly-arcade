# Correction 1 — PR #622 responsive safe dial

Owner: safe-cracker-3d-clarity-polish. Linked PR: #622. Original head: `4e8cf7eef35e34b130c3d72bf46a102fd8015fda`.

Verified failure: Earnly automated tests run 48421610727, desktop Chromium job 148724076888. `tests/safe-cracker.spec.js` responsive test at line 86 requires the active safe board height above 130px; observed 101.953125px. Its retry failed identically. The new live instruction strip consumes too much height in a short landscape viewport.

Authorized correction slot: 1 of 2. Scope: compact the Safe Cracker active panel at short landscape heights while keeping the dial, instructions, release button and pause/exit controls readable and usable. Preserve game logic, tests, mirrors, other games and controls. Run exact-head focused and applicable full checks. Do not merge until all required exact-head checks pass.

Next action: inspect the landscape structure and patch root/www Safe Cracker CSS only, then verify the corrected head.
