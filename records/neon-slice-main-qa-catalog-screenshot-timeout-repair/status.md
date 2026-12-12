# Status — Neon Slice main-QA catalog screenshot timeout repair

- Updated: 2026-12-12 14:25 CST
- State: PR #630 merged normally; exact descendant main QA is pending.
- Blocked release: Neon Slice visual overhaul PR #629, merge `caf608316815770159db94ee9777c53c7ffbee69`
- Failed main run: `49002625814`
- Failure: mobile WebKit shard 3/3 job `150722698877` timed out after the catalog behavior assertions while taking oversized root/`www/` 440px full-page screenshots. Shard 1/3 job `150722698858` was cancelled after exceeding an hour.
- Repair branch: `automation/queue-neon-slice-main-qa-catalog-screenshot-timeout-repair`
- Exact tested head: `9a20ba7a33dcd31edc77fde13ca8556e571fe629`
- Base/main before merge: `caf608316815770159db94ee9777c53c7ffbee69`
- PR: [#630](https://github.com/lsddreamming/earnly-arcade/pull/630), same repository, merged normally at 2026-12-12T20:25:41Z.
- Merge/main SHA: `2e4e6784313dcd1ada60d7c12edeb16a98664086`
- Change: all catalog assertions and root/`www/` 320/390/440 matrices are unchanged; the oversized full-page diagnostic capture is replaced with bounded first-card and Snake-card captures. Main control entry added.
- Recovery budget: correction 2 of 2 used; transient rerun already used. No recovery slot remains.
- Exact-head runs passed: Arcade trio `49015822289`; Neon Slice `49015822346`; Memory `49015822279`; Tower `49015822754`; automated tests `49015822375`; Safari clarity `49015822278`; Spuddy Turf `49015822270`.
- Exact descendant-main runs: Tower `49022164696` in progress; Safari clarity `49022164708` in progress; Memory `49022164701` in progress; Neon Slice `49022164749` in progress; Spuddy Turf `49022164706` in progress; Arcade trio `49022164712` queued; automated tests `49022164725` queued.

## Exact next action

Wait for every applicable workflow/job on exact main merge `2e4e6784313dcd1ada60d7c12edeb16a98664086`. Do not rerun, change code, start another task or claim a deployment while pending. If all pass, verify the authoritative Pages deployment is linked to this merge or a proven descendant, then verify live root and `www`, Neon Slice assets/navigation/phone play, and post-deploy WebKit before completing both linked tasks. If any exact-main check fails, diagnose it; recovery is exhausted, so record and report a concrete blocker rather than weakening coverage or creating another retry.
