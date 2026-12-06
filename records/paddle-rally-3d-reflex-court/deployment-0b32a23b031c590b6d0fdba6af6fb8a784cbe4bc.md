# Paddle Rally deployment observed

- PR #607 merged at `0b32a23b031c590b6d0fdba6af6fb8a784cbe4bc`; GitHub comparison confirms current `main` is identical.
- Exact-main `Earnly automated tests` run 47707219179 completed successfully, including simulation/contracts, desktop Chromium, and all three mobile WebKit shards.
- `Publish Earnly Pages after QA` run 47711226293 completed successfully: actual `publish` job 146277109475 and post-deployment mobile WebKit job 146277232961. The latter verified root/`www` catalog assets and live navigation/controls.
- Live guest inspection on 2026-12-06 opened the root catalog, found and launched Paddle Rally, saw the projected court with no landing marker, moved the paddle by dragging, and observed a normal run-over/replay state. The `www` game URL redirected to the root game and loaded the same entry screen.
- Exact next action: complete a fresh phone-viewport live Paddle Rally match and verify the current public root/`www` catalog and Studio/Realms exclusions. Reconcile this record and any concurrent owner action before creating `complete.md` or notifying Justin. Do not start another queue item while this verification remains open.
