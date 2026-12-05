# Post-merge transient rerun claim

- Task: `mobile-webkit-ci-stability`
- Pull request: #591
- Merge SHA: `80a9a2024020a04e889fc4435e4719bf4b523197`
- Workflow run: `47487921254` (`Earnly automated tests`, push, run number `3000`, attempt `1`)
- Failed job: `145573782421` (`smoke (mobile-webkit, shard 3/3)`)
- Claimed at: `2026-12-05T06:52Z`
- State: claimed-one-proven-transient-rerun

## Evidence and classification

- Simulation/contracts, desktop Chromium, and mobile WebKit shards 1/3 and 2/3 passed on the exact merge.
- The exact content and the same protected shard passed on PR head `408a1d6b4f29a5b6e1d8bc5482fcf9120aa8d3cb` before merge.
- Two unrelated Color Match tests stalled during `page.goto` / `page.reload`, including beforeEach navigation, rather than failing product assertions.
- Artifact creation independently timed out through all five retries.
- No earlier transient rerun claim exists for this queue item. The prior no-rerun decision concerned a deterministic Daily Gift assertion on an older head and was superseded only by Justin's explicit recovery-3 authorization; it is not being retried here.

## Authorized action

Use GitHub's failed-jobs rerun exactly once for run `47487921254`. Do not modify code, rerun successful jobs, dispatch another workflow or retry an uncertain request. Reconcile the existing run attempt before acting on any subsequent wake-up. If attempt 2 fails, stop: no further recovery or rerun is authorized. If it succeeds, require every job, authoritative Pages publication, live smoke checks and post-deploy WebKit before completion.
