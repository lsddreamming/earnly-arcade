# Recovery 1 — Neon Slice mobile WebKit render pacing

- Claimed: 2026-12-12 09:30 CST
- PR: [#629](https://github.com/lsddreamming/earnly-arcade/pull/629)
- Failed exact head: `6b45dc2111af87dd665c535d7cf66722bb6386d8`
- Failed jobs: Neon Slice mobile WebKit `150668359904` in run `48985640522`; required smoke shard 2/3 `150668360189` in run `48985640498`.
- Shared failure: `tests/neon-slice.spec.js:8` completed a real cut and score update, but the normal missed-food round-ending overlay remained hidden after 15 seconds on WebKit. The identical assertion failed in both jobs and retries.
- Diagnosis: the visual overhaul added a full-canvas CSS filter plus per-item transformed shadow drawing on every frame. Those effects are presentation-only and create avoidable compositing/draw cost on WebKit; no gameplay state or assertion is incorrect.
- Action: remove the full-canvas CSS filter and render the same two-layer item shadow directly in arena coordinates without save/translate/scale transforms. Preserve the dimensional baked backdrop, silhouettes, scoring, timing, physics and the test.
- Budget: corrective action 1 of 2; transient rerun unused. Recovery slot 1 is now spent.

## Exact next action

Apply only the visual performance correction to root and `www/` mirrors, verify byte parity, push one new exact head, and await every applicable workflow/job on that head. Do not rerun the failed old head.
