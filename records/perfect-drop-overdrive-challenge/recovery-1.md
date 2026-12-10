# Recovery slot 1 — Perfect Drop engine fairness

- Task `perfect-drop-overdrive-challenge`, PR #624, head `4639872e97947f1c2e91e0e5099af5b3d49376c8`.
- Exact run `48557352781`, job `149190075863` failed in `scripts/test-perfect-drop-engine.cjs`. It found two issues introduced by the Overdrive patch: some new high speed catch windows were under the existing 200 ms fairness contract, and the frame-rate comparison created independently randomized opening patterns, so its sample positions were not comparable.
- Use correction slot 1 of 2. Widen the high-speed whole-orb catch width to preserve the existing 200 ms contract while retaining the 383 ms opening window and late-game pressure; bound pulse/Overdrive speed surges accordingly. Update the focused fairness script to expect all three patterns and compare frame rates with the same seeded pattern. Add a regression asserting all generated patterns' sampled windows stay at least 198 ms. Do not relax the catch-window or input contract.
- No transient rerun used. Other workflow jobs remain pending and must be re-evaluated on the corrected head.
- Exact next action: commit only this correction to the existing PR branch, run the focused test, and require every applicable workflow/job and ruleset check on its new head before merge.
