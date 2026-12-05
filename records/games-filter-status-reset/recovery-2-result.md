# Recovery 2 result — transient main mobile WebKit rerun pending

- Reconciled: 2026-12-05T12:00:30Z
- Task: `games-filter-status-reset`
- PR: #593
- Main merge SHA: `8eaf0c625bcac54aa9a17fa357deedebead92e72`
- Workflow run: `47514321828`
- Workflow event: `push`
- Workflow head: exact merge SHA
- New run attempt: 2
- Original failed job: `145656342053`
- Rerun job: `145665721448`
- Rerun scope: `smoke (mobile-webkit, shard 1/3)` only
- Rerun status: in progress
- GitHub rerun request: conclusively accepted
- Recovery budget: exhausted (2 of 2 corrective actions; 1 of 1 transient reruns)
- Duplicate workflow, deployment, branch, PR, or notification: none created

## Exact next action

On the next wake-up, verify protected `main` remains at `8eaf0c625bcac54aa9a17fa357deedebead92e72` or a confirmed descendant and inspect rerun job `145665721448` from run `47514321828` attempt 2. If it fails, inspect its exact log, record an exhausted-recovery blocker, and do not retry or change code. If it passes, require the authoritative GitHub Pages deployment for the merge or a confirmed descendant, then verify the live games page behavior/assets/navigation and post-deployment mobile WebKit before recording completion and sending the approved four-line notification.
