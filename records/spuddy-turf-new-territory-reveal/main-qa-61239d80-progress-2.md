# Exact-main QA progress 2

- Observed: 2026-12-05 23:49 America/Chicago
- Merge SHA: `61239d806725a80fc238a93acc58e30f51f5fd6a`
- The current control file on `main` has blob `2233a388891cef7d7cd4f7bca9b045ffab18b326` and still registers this task.
- Trigger comments `7452527357`, `7452531986`, `7452541982`, and `7452542285` were bot relay receipts and were treated only as wake-up evidence.

## New verified evidence

Additional exact-main push workflows completed successfully:
- Tower architecture QA run `47614505158`
- Spuddy Turf QA run `47614505131`
- Neon Slice polish QA run `47614505181`
- Memory polish QA run `47614505224`

Previously verified exact-main successes remain:
- Arcade trio polish QA run `47614505189`
- Safari save clarity QA run `47614505134`

Still pending normally:
- Earnly automated tests run `47614505162`: in progress

The relay receipts do not substitute for QA or deployment evidence. No retry, recovery, deployment, live verification, completion, or notification action is warranted while the required exact-main test run is pending.

## Exact next action

On the next webhook wake-up, refetch the control file and durable records, confirm `main` still equals or is a verified descendant of `61239d806725a80fc238a93acc58e30f51f5fd6a`, and reconcile Earnly automated tests run `47614505162` including its required simulation, desktop Chromium, and all three mobile WebKit jobs. After it succeeds, correlate the authoritative Pages publication/deployment to this commit or a verified descendant, then perform live root/`www` asset/navigation and phone capture-loop verification plus post-deploy WebKit before completion.
