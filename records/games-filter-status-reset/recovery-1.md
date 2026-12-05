# Recovery 1 — update stale filter-toggle test locator

- Claimed: 2026-12-05 04:48 CST.
- Task: `games-filter-status-reset`.
- PR: #593.
- Failed exact head: `9a1f0cd074731378f709181da4d7db34d66b8779`.
- Failed job: `smoke (desktop-chromium, shard 1/1)`, job `145645691928`, workflow run `47510900071`.
- Classification: deterministic in-scope test expectation made stale by the approved accessibility change.
- Recovery slot: 1 of at most 2 corrective actions.

## Trusted failure evidence

The exact job log reports only the two root/`www` variants of `games paths keep filters reachable and Chat clear of Play` failing after Action is selected. The test stores `getByRole('button', {name:'Filters', exact:true})` before selection; the implementation intentionally changes that button's accessible name to `Filters, 1 active`. When the test later checks focus after Escape, Playwright re-resolves the stale name-based locator and finds no element. The product focus transfer is not shown to be broken; the locator no longer identifies the renamed control.

## Fixed corrective action

Change only the existing test's toggle locator from an exact accessible-name query to the stable `#gameFilterToggle` ID. Keep the assertions that Enter expands, Action becomes visible/selected, Escape collapses the panel, the toggle receives focus, and Action becomes hidden. Do not weaken or remove coverage and do not change product behavior.

## Exact next action

Apply the one-line test locator correction to `automation/queue-games-filter-status-reset`, record the new exact head and recovery result, then require every applicable check to rerun and pass on that new head before any merge.
