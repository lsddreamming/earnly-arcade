# Games catalog refresh post-merge state

Date: 2026-12-04
PR: https://github.com/lsddreamming/earnly-arcade/pull/589
Head: `404968a3cdae1a4b4b8bd015e8ce31ee531ec09c`
Merge: `03aadd027f3426ba3db35ceb880b01f75d82483d`
Status: Merged normally through protected main; post-merge verification pending.

- GitHub confirmed PR #589 merged at 2026-12-04T21:43:49Z.
- `main` was verified at the exact merge commit immediately after merge.
- Exact-merge push runs started, including Earnly automated tests run 47431438484 plus the applicable game QA workflows.

Next action: require exact-merge main QA and all applicable push jobs to pass. Correlate the authoritative Pages build/deploy to this commit or a verified descendant, then verify both public hosts and root/www Games assets, the versioned stylesheet, compact filters and Escape focus, header Chat placement, unobstructed Play, Favorites, launch targets, Studio/Realms exclusions, and post-deploy mobile WebKit. Record `deployment-03aadd027f3426ba3db35ceb880b01f75d82483d.md` and `complete.md` only after live verification.