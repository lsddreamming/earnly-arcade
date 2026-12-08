# Transient rerun 1

- Task: `neon-maze-wall-turn-cue`
- PR: #617
- Exact head: `bb84f482c1c083c182c609174b3927f18f397bdd`
- Failed workflow run: `48167622136` (`Earnly iOS native build`)
- Cancelled job: `147836660311` (`simulator-build`)
- Evidence: the job concluded `cancelled` before any workflow step started; GitHub returned no steps or job log. Every other exact-head workflow completed successfully, including `Earnly automated tests`.
- Recovery budget after claim: transient rerun 1 of 1; corrective actions 2 of 2.
- Allowed action: rerun only job `147836660311` once. Do not dispatch another retry.
- Exact next action: start the claimed job rerun, then wait for its exact-head result. If it does not succeed, stop with the precise blocker; do not merge or broaden scope.
- Claimed: 2026-12-08.
