# Recovery 2 — linked mobile-WebKit worker repair

- Claimed: 2026-12-14T11:30:00Z
- Parent task: `spuddy-turf-player-rank-anchor`
- Parent pull request: #638
- Parent merge: `a2a4a1c56b1e56bb185dbdfc30e9f3cb3a7b183d`
- Failed main QA run: `49254102850`
- Failed job: mobile WebKit shard 1/3 `151531263531`
- Authoritative Pages run: `49265803309` skipped because main QA did not succeed.
- Linked repair task: `spuddy-turf-main-qa-webkit-worker-repair`
- Deterministic branch: `automation/queue-spuddy-turf-main-qa-webkit-worker-repair`

## Evidence

The focused first-screen catalog/Neon Breach command started normally: early catalog cases passed in 9–30 seconds. With Playwright `fullyParallel: true`, overlapping WebKit cases then slowed to 1.3–2.0 minutes, retries overlapped, the local server logged reset/broken-pipe requests, and catalog/Neon Breach cases kept timing out until the workflow's unchanged 60-minute job cap cancelled the operation. The same exact assertions passed on the PR head; all other main jobs, focused Spuddy Turf QA, and every other applicable main-push workflow passed. This establishes runner resource contention in one command, not a Spuddy Turf product regression.

## Fixed action

Use the final correction slot only to append `--workers=1` to the existing “Verify first-screen catalog, retries and controls” Playwright command in `.github/workflows/playwright.yml`. Preserve the full test list, grep, assertions, retries, timeouts, shards, branch protection, and every product file. Register this linked repair in the main control document through its normal protected PR.

## Budget

This is corrective action 2 of 2 for the linked release. The single transient rerun was already consumed. No further rerun or correction remains without new explicit owner authority.

## Exact next action

Create the deterministic branch from main `a2a4a1c56b1e56bb185dbdfc30e9f3cb3a7b183d`, make only the workflow worker-limit and control-document registration changes, open one same-repository PR, and require every applicable exact-head workflow/job and branch rule. Merge normally only with the expected head, then require descendant exact-main QA, authoritative Pages publication, live root/`www/` Spuddy Turf verification, and post-deploy mobile WebKit before closing the parent release.
