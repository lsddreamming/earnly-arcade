# Recovery 2: Brick Breaker phone court width

- PR #608 head `08cac5a2936cba9a9d3ef221053fa3d3346d5c23`, base `0b32a23b031c590b6d0fdba6af6fb8a784cbe4bc`. Exact-head Earnly automated tests run 47729502394 failed only mobile WebKit shard 2 job 146335385612; desktop, WebKit shards 1 and 3, and simulation-and-contracts passed. Other applicable workflows completed successfully.
- Brick Breaker phone-size test repeatedly measured 234px versus >=275.76px. The canvas sits in `.game-guide-surface-wrap`, whose `width:fit-content` is determined by its smaller pre-game board and whose child canvas has `max-width:100%`. The active canvas width rule alone cannot widen the wrapper.
- Final bounded corrective action: size the wrapper for the active portrait board and let its canvas fill that width; preserve the court ratio and gameplay. Verify root/www parity and await fresh exact-head CI. Do not merge until all required jobs, reviews, statuses and branch rules pass.
