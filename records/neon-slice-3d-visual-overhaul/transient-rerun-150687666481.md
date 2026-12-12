# Transient rerun claim — job 150687666481

- Claimed: 2026-12-12 10:38 CST
- Task: `neon-slice-3d-visual-overhaul`
- PR: [#629](https://github.com/lsddreamming/earnly-arcade/pull/629)
- Exact head: `715773c5401d5127ff006e77f0414d0ca16648e6`
- Workflow run: `48991738788`
- Job: `150687666481` — `smoke (mobile-webkit, shard 3/3)`
- Evidence: the exact-head job completed its setup and earlier verification sections successfully; the smoke-suite step was cancelled after the job exceeded an hour. The other required automated-test jobs passed. No test failure or duplicate retry is recorded.
- Budget: claim the single allowed proven-transient rerun; corrective-action budget remains 1 of 2 used.
- Authorized action: rerun only cancelled job `150687666481` once. Do not rerun the whole workflow or change code.
- Next: verify the new job attempt belongs to the same workflow and exact head, then wait for completion before any merge.
