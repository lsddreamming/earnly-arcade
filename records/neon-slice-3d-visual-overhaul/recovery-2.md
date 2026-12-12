# Recovery 2 claim — linked main-QA catalog screenshot timeout repair

- Claimed: 2026-12-12 13:21 CST
- Blocked release: Neon Slice 3D visual overhaul, PR #629, merge `caf608316815770159db94ee9777c53c7ffbee69`
- Failed main run: `49002625814`
- Failed job: `150722698877` — mobile WebKit shard 3/3
- Cancelled job: `150722698858` — mobile WebKit shard 1/3
- Evidence: every other main workflow passed. Shard 3/3 failed after the catalog test's behavior assertions while producing oversized full-page screenshots for root/`www/` at 440px; the screenshot operation timed out on the initial run and retry. Shard 1/3 was cancelled after exceeding an hour.
- Linked repair task: `neon-slice-main-qa-catalog-screenshot-timeout-repair`
- Deterministic branch: `automation/queue-neon-slice-main-qa-catalog-screenshot-timeout-repair`
- Scope: keep every catalog assertion and root/`www/`/phone-width matrix intact, but replace the resource-heavy full-page diagnostic capture with bounded first-card and Snake-card captures. No production, gameplay, reward, account, security, ad, purchase, native-release or branch-rule changes.
- Acceptance: focused test and all applicable exact-head workflows pass; protected expected-head merge; descendant main QA succeeds; Pages publishes the repair as a descendant of the blocked Neon Slice merge; live Neon Slice/root/`www/` and post-deploy WebKit verify.
- Budget: final corrective action, correction 2 of 2. The one transient rerun is already used. No further retry or correction is authorized.
- Next: atomically register the linked repair start record, create the deterministic branch from the exact blocked merge, update the control document and test instrumentation only, then run the full protected workflow.
