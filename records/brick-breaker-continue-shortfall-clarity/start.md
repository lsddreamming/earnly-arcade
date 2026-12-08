# Brick Breaker Continue shortfall clarity — atomic start

- Task: `brick-breaker-continue-shortfall-clarity`
- Approval: Justin's December 4 standing improvement authorization and December 5 established-game priority.
- Owner: hourly continuation coordinator.
- Claimed: 2026-12-08.
- Deterministic branch: `automation/queue-brick-breaker-continue-shortfall-clarity`
- Base main SHA: `72e6e7f1a1fdb12d9978af73cbd1f0ea0fc77d9b`
- Open configured queue PRs before claim: none.
- Live evidence: a fresh guest run on the 360-pixel-wide production playfield ended with 24 Coins. The result sheet displayed “Continue keeps this board and score · 25 Coins · Balance: 24” while the primary green button still read “Continue · 25 Coins”, so the one-Coin shortfall was not explicit until a wallet attempt.
- Trusted source evidence: root and `www` `brickbreaker.html` build the result sheet from `Arcade.number('points')`; the authoritative `EarnlyCloud.spendContinue` path performs the actual debit and must remain unchanged.
- Scope: make an insufficient displayed Coin balance explicit in the Continue action and supporting copy while leaving the button available for the authoritative cloud-wallet check. Preserve the 25-Coin price, debit/receipt/retry behavior, game state, rewards, play limits, accounts, ads, security, native release settings, root/`www` parity, and Studio/Realms exclusions.
- Acceptance: below 25 displayed Coins, show the exact shortfall in the button and wallet copy without changing spend behavior; at 25 or more, retain the existing Continue label and copy; both routes remain byte-mirrored; add focused regression coverage for insufficient and sufficient balances plus existing Continue flows; require every applicable exact-head workflow/job and branch rule, normal expected-head merge, exact descendant main QA, authoritative Pages and post-deploy mobile WebKit/live verification.
- Allowed operations: scoped source/test/control-file edits, commits, same-repository PR, bounded CI recovery, protected merge and existing Pages deployment.
- Recovery budget: one proven transient workflow rerun and two total corrective action slots across this task.
- Exact next action: create the deterministic branch from the recorded main SHA, register this brief in the main control file, implement the mirrored result-sheet copy, add tests, and open the scoped PR.
