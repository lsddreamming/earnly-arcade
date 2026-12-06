# Exact-head checks progress 1

- Date: 2026-12-06
- Pull request: #603
- Repository: `lsddreamming/earnly-arcade`
- Verified event: same-repository PR open event for the coordinator-owned queue; ignored as an ownership duplicate.
- Base: `main` at `e353acc2031a1f874ba6cd7ea5e59a1f795164b9`
- Exact head: `a37dcb0381190af00e4e585eebc63de219d70e77`
- PR state: open, non-draft, mergeable, blocked by pending checks; head repository is the configured same repository.
- Exact-head checks observed: 21 total. Four applicable jobs have completed successfully; 17 remain queued or in progress. No failure or cancellation is present.
- Exact-head workflows: all eight configured pull-request workflows remain on attempt 1 and the expected head. Spiral Drop polish QA, Spuddy Turf QA, Neon Slice polish QA, Arcade trio polish QA and Safari save clarity QA are in progress; Earnly automated tests, Tower architecture QA and Earnly iOS native build are queued.
- Effective rule: active `Protect main` ruleset remains enforced, including strict required exact-head `simulation-and-contracts`, desktop Chromium smoke and all three mobile WebKit shards.
- Recovery: none used; no rerun or corrective commit is warranted while checks are pending.
- Exact next action: on the next GitHub wake, refetch the control file and durable state, verify PR #603 remains open at head `a37dcb0381190af00e4e585eebc63de219d70e77` against `main`, then inspect all exact-head workflow/job conclusions, reviews, statuses, mergeability and the active ruleset. Stay quiet and do not rerun or merge until every applicable exact-head job and protection is conclusive.
