# PR #594 exact-head checks pending

Observed 2026-12-05.

- Repository: `lsddreamming/earnly-arcade`
- Task: `big-fish-swim-controls`
- PR: #594
- Base: protected `main` at `8eaf0c625bcac54aa9a17fa357deedebead92e72`
- Current same-repository head: `258b68340017419c554491791b0594af6b8df203`
- Scope remains the recorded Big Fish Energy controls change across root and `www/` mirrors plus its regression test and queue registration.
- The earlier head `cad52892af69d2f7f260ab72ed8ef23958ae8784` was superseded by this head; its cancelled jobs are stale and must not be retried.
- Current exact-head Big Fish Energy Chromium/WebKit jobs, native simulator, simulation/contracts, and multiple applicable workflows have succeeded.
- Required desktop Chromium and all three mobile WebKit smoke jobs remain in progress. Other applicable WebKit jobs also remain pending.
- No recovery slot, merge claim, retry, merge, or deployment action was taken in this pass.

## Exact next action

On the next GitHub wake-up, refetch PR #594 and protected `main`; require every applicable check and branch rule on exact head `258b68340017419c554491791b0594af6b8df203`. If the head is unchanged and all gates succeed, atomically claim the merge and merge normally with that expected head SHA. If any job fails, inspect trusted GitHub metadata and logs before claiming a bounded recovery slot.
