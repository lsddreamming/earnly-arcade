# CI correction — shared audio mirror

- PR #611 main run `47899872514`, simulation-and-contracts job `146911931467`, failed two quality-contract assertions including Tap Rush and ordinary web assets. The diff showed root `arcade.js` contained new Brick Breaker sound kinds while `www/arcade.js` was unchanged.
- Added the same 19-line sound addition to `www/arcade.js`, preserving byte-for-byte parity with root. Corrected PR head: `a402d062d090c994e2e2359869bf800838f553c5`.
- Require fresh exact-head PR checks for the corrected commit. Do not use success from the old head, weaken the parity contract, or merge on missing checks.
