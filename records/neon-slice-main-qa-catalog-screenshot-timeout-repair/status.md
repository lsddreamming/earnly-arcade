# Status — Neon Slice main-QA catalog screenshot timeout repair

- Updated: 2026-12-12 13:24 CST
- State: final linked recovery correction opened as PR #630; exact-head checks pending.
- Blocked release: Neon Slice visual overhaul PR #629, merge `caf608316815770159db94ee9777c53c7ffbee69`
- Failed main run: `49002625814`
- Failure: mobile WebKit shard 3/3 job `150722698877` timed out after the catalog behavior assertions while taking oversized root/`www/` 440px full-page screenshots. Shard 1/3 job `150722698858` was cancelled after exceeding an hour.
- Repair branch: `automation/queue-neon-slice-main-qa-catalog-screenshot-timeout-repair`
- Exact head: `9a20ba7a33dcd31edc77fde13ca8556e571fe629`
- Base/main: `caf608316815770159db94ee9777c53c7ffbee69`
- PR: [#630](https://github.com/lsddreamming/earnly-arcade/pull/630), same repository, open, non-draft, mergeable.
- Change: all catalog assertions and root/`www/` 320/390/440 matrices are unchanged; the oversized full-page diagnostic capture is replaced with bounded first-card and Snake-card captures. Main control entry added.
- Recovery budget: correction 2 of 2 used; transient rerun already used. No recovery slot remains.
- Exact-head runs: Arcade trio `49015822289`; Neon Slice `49015822346`; Memory `49015822279`; Tower `49015822754`; automated tests `49015822375`; Safari clarity `49015822278`; Spuddy Turf `49015822270`.

## Exact next action

Wait for every applicable workflow/job on exact head `9a20ba7a33dcd31edc77fde13ca8556e571fe629`. Do not rerun or change code while pending. If all pass, re-read PR, current `main`, rules, reviews and exact-head checks, then claim and perform one normal expected-head merge and verify descendant main QA, authoritative Pages, live Neon Slice/root/`www/`, navigation and post-deploy WebKit. If any exact-head check fails, diagnose it; with recovery exhausted, report a concrete blocker rather than weakening coverage or creating another retry.
