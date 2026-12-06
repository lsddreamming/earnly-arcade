# Recovery 1 result

- Observed: 2026-12-06 00:31 America/Chicago
- Recovery claim: `records/spuddy-turf-new-territory-reveal/recovery-1.md`
- GitHub accepted the request to rerun only failed jobs for authoritative Pages workflow run `47618120593`.
- The newest attempt now has `publish` job `145983314213` queued.
- No duplicate workflow dispatch, branch, commit, PR, merge, deployment, worker, or notification was created.

## Exact next action

On the next wake-up, refetch the control file and durable records, confirm `main` still equals or is a verified descendant of `61239d806725a80fc238a93acc58e30f51f5fd6a`, and reconcile the newest attempt of run `47618120593`. Require both the exact-SHA `publish` job and its dependent `Verify published catalog on mobile WebKit` job to succeed. Then verify the authoritative deployment and live root/`www` pages, assets, navigation, and phone capture loop before completion. Do not retry while the attempt is pending.
