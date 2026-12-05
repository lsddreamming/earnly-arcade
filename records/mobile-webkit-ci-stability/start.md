# Start: mobile-webkit-ci-stability

- Task: `mobile-webkit-ci-stability`
- State: claimed
- Approval origin: Justin's December 4, 2026 reply, "Okay continue when you can," after the recorded PR #590 main-QA blocker explicitly requested authorization for a bounded CI-stabilization task.
- Claimed at: `2026-12-05T01:32Z`
- Base: `main` at `e01882d82e70834f72a29b0b784cdc4378c58af9`
- Deterministic branch: `automation/queue-mobile-webkit-ci-stability`
- Existing matching open pull request: none
- Existing matching branch: none

## Brief

Diagnose and stabilize only the mobile-WebKit races observed in Earnly automated tests run `47449342391`: the first-attempt Neon Drift offline-cache navigation timeout, the second-attempt Neon Slice personal-best result assertion, and the recovered Daily Gift message assertion. Preserve the product behaviors those tests protect.

## Acceptance criteria

1. Identify the concrete race or harness condition for each observed failure from trusted repository code and exact job logs.
2. Make the smallest bounded correction in tests, fixtures, or directly implicated product code.
3. Do not skip tests, loosen assertions, add broad retries, inflate global timeouts, or hide failures.
4. Keep Neon Drift first-visit offline launch genuinely verified, Neon Slice result and retained-best semantics verified, and Daily Gift wallet/message ordering verified.
5. Preserve gameplay, accounts, reward amounts and eligibility, ads, purchases, security, native release settings, Studio/Realms exclusions, and root/`www` parity.
6. Run targeted WebKit regressions locally where available, then require all applicable exact-head PR workflows/jobs and branch rules.
7. Merge only normally with the expected head SHA. Require successful main QA on the verified descendant, authoritative Pages publication, live smoke checks, and post-deploy WebKit before resolving the PR #590 blocker.

## Allowed operations

Repository inspection, bounded test/harness or directly implicated product corrections, local tests, commits, a same-repository PR, checked-in bounded recovery, normal protected merge, and existing Pages deployment verification.

## Gates

Stop for scope expansion, unclear product semantics, test weakening, money/security changes, exhausted recovery, unavailable authority, or required human/device approval.

## Exact next action

Create `automation/queue-mobile-webkit-ci-stability` from the recorded base, add this queue item to the control file on that branch, inspect the three implicated tests and product paths, implement the smallest proven correction, run targeted verification, and open one scoped same-repository pull request.
