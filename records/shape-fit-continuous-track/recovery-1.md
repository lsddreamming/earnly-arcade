# Recovery 1 — transient desktop Chromium rerun

- Owner: hourly continuation coordinator
- Linked release: Shape Fit continuous track, PR #636
- Exact main SHA: `3d4b8f422e80205f55ace9cccd342f10b77efc6f`
- Failed workflow: Earnly automated tests run 49205408533, attempt 1
- Failed job: desktop Chromium shard 1/1, job 151372438186
- Failed test: `tests/gameplay-depth.spec.js:109`, stage progression assertion after the 90-second test timeout
- Scope: one transient rerun of this failed job only; no source, workflow, or test changes

## Evidence

The identical gameplay-depth test passed on PR #636's exact head in 55 seconds. On the merged main SHA, all three mobile WebKit shards passed, the accelerated Shape Fit Overdrive fixture passed, the simulation/contracts job passed, and the six other applicable main-push QA workflows passed. The only failure was the desktop job timing out while running the same test, including its local Playwright retry. This supports using the checked-in one-transient-rerun allowance before considering a code correction.

## Budget

- Transient rerun: claimed and consumed by the next action below
- Correction slot 1: unused
- Correction slot 2: unused

## Acceptance and next action

Rerun only job 151372438186. It must pass against exact SHA `3d4b8f422e80205f55ace9cccd342f10b77efc6f`. If it passes, require the authoritative Pages deployment for that exact SHA, then verify the public root and `www` Shape Fit route plus post-deployment mobile WebKit. If it fails, do not rerun again; inspect the new logs and use a correction slot only if a narrow safe fix is supported.
