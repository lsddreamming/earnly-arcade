# Atomic claim — Spuddy Turf main-QA mobile-WebKit worker repair

- Claimed: 2026-12-14T11:30:00Z
- Approval origin: Justin's December 8 standing autonomous CI-recovery authorization.
- Parent release: Spuddy Turf player-rank anchor PR #638, merged as `a2a4a1c56b1e56bb185dbdfc30e9f3cb3a7b183d`.
- Failed gate: Earnly automated tests main run `49254102850`, mobile WebKit shard 1/3 job `151531263531`.
- Deterministic branch: `automation/queue-spuddy-turf-main-qa-webkit-worker-repair`
- Existing same-repository repair PR/branch: none.
- Parent recovery slot: `records/spuddy-turf-player-rank-anchor/recovery-2.md`.

## Bounded brief

Serialize only the existing first-screen catalog/Neon Breach mobile-WebKit command with `--workers=1` so the fully parallel suite cannot saturate the Intel runner. Do not remove, skip, loosen, rename, split, or extend tests; do not change any product file or the 60-minute job timeout.

## Acceptance criteria

1. Only `.github/workflows/playwright.yml` and `docs/development-continuation.md` change.
2. The first-screen command retains the same five spec files, project, grep, retries, assertions, and shard behavior, adding only `--workers=1`.
3. YAML remains valid and the exact-head run exercises the changed workflow.
4. Every applicable exact-head workflow/job and all five required protection contexts pass.
5. Merge normally with the expected head and current main.
6. A descendant main run passes all five core jobs, including mobile WebKit shard 1/3.
7. The authoritative Pages workflow publishes that successful descendant, followed by live root/`www/` guest Spuddy Turf checks and post-deploy mobile WebKit.
8. Preserve gameplay, accounts, rewards/economy, ads/purchases, security, native configuration, branch rules, and hidden Studio/Realms status.

## Budget

This repair consumes corrective action 2 of 2 across the linked parent release. No transient retry remains.

## Exact next action

Create the deterministic branch from exact main, commit only the worker limit and control registration, open the same-repository PR, then await exact-head checks.
