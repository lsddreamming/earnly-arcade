# PR #593 deployment verification

- Recorded: 2026-12-05T12:33:30Z
- Repository: `lsddreamming/earnly-arcade`
- Authoritative merge SHA: `8eaf0c625bcac54aa9a17fa357deedebead92e72`
- Protected `main` head: exactly the merge SHA
- Main QA run: Earnly automated tests `47514321828`, attempt 2
- Main QA result: success
- Bounded rerun job: `145665721448`, success
- All eight applicable main-push QA workflows: success
- Pages workflow: Publish Earnly Pages after QA, run `47520240106`
- Pages workflow path: `.github/workflows/pages-after-qa.yml`
- Pages workflow event: `workflow_run`
- Pages workflow head: exact merge SHA
- Pages publish job: `145674762181`, success
- Post-deployment mobile WebKit job: `145674862621`, in progress
- Live verification: pending
- Recovery budget: exhausted
- Notification: not sent

## Exact next action

On the next wake-up, re-verify the Pages workflow remains associated with exact merge SHA `8eaf0c625bcac54aa9a17fa357deedebead92e72` and inspect post-deployment job `145674862621`. If it fails, record the exhausted-recovery blocker with its exact log and do not retry. If it passes, verify the live public Games page and `www/` mirror as a fresh guest: active advanced filter status remains visible after collapse, Clear filters restores All games and focus without a reload, playable cards and navigation still work, assets load, and Studio/Realms remain hidden. Then record `complete.md`, deduplicate the approved four-line notification, and continue with the next inspection area.
