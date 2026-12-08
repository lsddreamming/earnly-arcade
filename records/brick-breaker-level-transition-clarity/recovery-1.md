# PR #613 recovery 1

- Initial head `12face45a5d3384bf169148c0efcb941fe8c0b6b` passed the focused Brick Breaker desktop and two mobile WebKit shard steps. The full desktop smoke suite failed at `tests/smoke.spec.js:844` because the previous exact `▶ Play Level 2` assertion did not accept the new button label with the next board name.
- Updated only that expected UI copy to `▶ Play Level 2 · Pyramid` in `tests/smoke.spec.js`. New exact head `6e2215e2c5872854cc834619cda6fe45adefe8e3`. Syntax and diff checks passed. No gameplay or economy change in this recovery.
- Await all applicable latest exact-head workflows and branch protection. Do not use green checks from the old head to merge. Then verify main QA, Pages, live root/`www` parity and mobile catalog.