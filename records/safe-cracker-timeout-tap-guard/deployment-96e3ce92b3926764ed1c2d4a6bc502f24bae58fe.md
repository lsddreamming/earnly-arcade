# Safe Cracker deployment gate

- PR #619 merged normally after exact-head checks passed.
- GitHub confirmed merge commit and current main `96e3ce92b3926764ed1c2d4a6bc502f24bae58fe`.
- Main `Earnly automated tests` push run `48305990646` was queued when checked on 2026-12-09. Other push QA jobs were queued or in progress. No authoritative Pages deployment for this SHA was present yet.
- Status: pending, no completion notification sent.

## Exact next action

Verify the successful `Earnly automated tests` push run `48305990646` and its required jobs for merge SHA `96e3ce92b3926764ed1c2d4a6bc502f24bae58fe`. Correlate the authoritative Pages publish run and deployment to that SHA; do not assume a skipped publish is live. Then check both public hostnames, root and `www/` Safe Cracker pages, navigation/assets and hidden Studio/Realms links, plus post-deployment mobile WebKit behavior. Record `complete.md` and send the four-line release update only after every gate is verified. If main QA or deployment fails, preserve this release gate and use only the checked-in bounded recovery rules.
