# Deployment verification — PR #598

- Recorded: 2026-12-05 (America/Chicago)
- Pull request: #598
- Tested head: `96e82a7507bc509afb6426e408e5e1e987dfa7ae`
- Merge SHA: `695ba751e96dd895631ba420f9fbfac1a9bcb5c7`
- Merge method: normal GitHub merge with the expected head SHA.
- PR state: merged at 2026-12-05T22:25:29Z.
- `main` verified at the exact merge SHA.
- Authoritative `Earnly automated tests` push run: `47576818230`, queued.
- Six additional exact-merge push QA workflows are queued or in progress.
- Exact-merge check runs: 18 currently queued or in progress.
- Exact-merge Pages publication: not yet verified.
- Status: pending; this is not yet a verified live release.
- Recovery slots used: none.

## Exact next action

Wait for the exact-merge `Earnly automated tests` push run and every applicable main QA workflow/job to complete successfully. Then correlate the authoritative Pages build and deployment to `695ba751e96dd895631ba420f9fbfac1a9bcb5c7` or a proven descendant containing it. Verify the public homepage, game catalog, Bounce Run root/`www` engine assets and launch navigation, then play the deployed game on a phone viewport to confirm the hazard-ahead cue appears before a crystal enters, clears once visible, stays hidden while paused/ended, and remains readable under reduced motion. Complete post-deployment WebKit. Record `complete.md` and send the deduplicated approved four-line notification only after every live check passes.
