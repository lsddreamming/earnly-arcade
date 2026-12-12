# Status — Neon Slice 3D visual overhaul

- Updated: 2026-12-12 13:25 CST
- State: PR #629 is merged, but its release gate is blocked by exact-main automated tests; the final linked repair is active as PR #630.
- Product branch: `automation/queue-neon-slice-3d-visual-overhaul`
- Tested head: `715773c5401d5127ff006e77f0414d0ca16648e6`
- Merge/main SHA: `caf608316815770159db94ee9777c53c7ffbee69`
- PR: [#629](https://github.com/lsddreamming/earnly-arcade/pull/629), merged at 2026-12-12T17:15:42Z.
- Main QA: every applicable push workflow except automated tests passed. Automated-test run `49002625814` failed in WebKit shard 3/3 job `150722698877`; shard 1/3 job `150722698858` was cancelled.
- Diagnosis: catalog behavior assertions passed, but oversized full-page root/`www/` 440px diagnostic screenshots timed out on the initial attempt and retry. The separate shard exceeded an hour.
- Recovery 1 corrected the old-head Neon Slice WebKit timing regression.
- The one allowed transient rerun was used and passed on the PR head.
- Recovery 2 is claimed in `recovery-2.md` and linked to repair task `neon-slice-main-qa-catalog-screenshot-timeout-repair`.
- Linked repair: [PR #630](https://github.com/lsddreamming/earnly-arcade/pull/630), exact head `9a20ba7a33dcd31edc77fde13ca8556e571fe629`, base `caf608316815770159db94ee9777c53c7ffbee69`, same repository, open, non-draft, mergeable.
- Repair scope: preserve every catalog assertion and root/`www/` 320/390/440 matrix; replace only the oversized full-page screenshot with bounded first-card and Snake-card diagnostic captures. Main control entry included.
- Recovery budget: corrections 2 of 2 used; transient rerun used. No recovery slot remains.
- PR #630 exact-head runs are queued or in progress.

## Exact next action

Wait for every applicable workflow/job on PR #630 exact head `9a20ba7a33dcd31edc77fde13ca8556e571fe629`. Do not create another correction or rerun. If all pass, re-read PR, current `main`, rules, reviews and exact-head checks, then claim and perform one normal expected-head merge. Require successful descendant main QA, authoritative Pages deployment, live Neon Slice/root/`www/`, navigation and post-deploy WebKit before closing the original release gate and moving to the next game. If any exact-head check fails, diagnose it and report the concrete blocker because recovery is exhausted.
