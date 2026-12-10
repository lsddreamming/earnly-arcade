# Atomic linked repair — Safe Cracker PR #625

- Recorded: 2026-12-10 17:46 UTC.
- Approval: Justin explicitly approved one additional repair after reviewing PR #625's failed checks.
- Linked release: `safe-cracker-tumbler-feedback`, PR #625, blocked head `cf11bb5a36d89d9c6b9451045b672e358baa9526`.
- Owner and branch: retain the existing same-repository owner and `automation/queue-safe-cracker-tumbler-feedback`; do not create a competing PR.
- Scope:
  1. Correct the Safe Cracker responsive layout so `#safeTapZone` remains in the viewport without overlapping the dial at 320×568, 390×844, 440×956, 667×375, 1024×600, and 1363×936.
  2. Pin only the Spuddy Turf desktop Chromium matrix runner away from `ubuntu-latest`/Ubuntu 26.04 to the repository's established supported Ubuntu 24.04 image; retain the mobile WebKit matrix.
  3. Allow the new head's ordinary iOS run to replace the cancelled prior run; no manual rerun is claimed.
- Acceptance: focused Safe Cracker layout and mechanical tests pass on Chromium and WebKit; root/`www/` mirrors remain identical; Spuddy Turf desktop installs Chromium and runs its tests on Ubuntu 24.04; every applicable workflow/job and main branch rule passes on the new exact head.
- Limits: this is the single additional correction Justin approved. Do not broaden gameplay, weaken assertions, change rewards/economy/security/native release settings, or make another correction without new authorization.
- Exact next action: inspect the current branch files, apply only the layout and runner changes, run focused local checks where available, update PR #625, then await and reconcile all fresh head workflows before any expected-head merge.
