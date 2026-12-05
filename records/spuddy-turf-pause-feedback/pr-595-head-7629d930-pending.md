# PR #595 exact head pending

Task: `spuddy-turf-pause-feedback`
PR: #595
Head: `7629d9300ed06e88bf73426a1dac7595ea31d705`
Base: `main` at `a5c24e2adcb4cb3ab8b9616ba64fc37e4e89c20b`
Observed: 2026-12-05

Verified same-repository branch `automation/queue-spuddy-turf-pause-feedback`, six scoped changed files, root/`www` HTML and CSS parity, no matching open PR before creation, and no overlap with open Spuddy Defense or inspection PR paths. PR #595 was enrolled once with top-level marker comment `7440241308`.

Active ruleset `Protect main` (`28564909`) applies to `main`, has no bypass actors, requires a normal PR with strict current-base checks, and requires:
- `simulation-and-contracts`
- `smoke (desktop-chromium, shard 1/1)`
- `smoke (mobile-webkit, shard 1/3)`
- `smoke (mobile-webkit, shard 2/3)`
- `smoke (mobile-webkit, shard 3/3)`

Applicable exact-head runs are present and pending on the recorded head, including Earnly automated tests `47535000736`, native simulator `47535000759`, Spuddy Turf QA `47535000803`, and the other path-applicable game polish workflows. Nineteen exact-head jobs are queued or in progress. No failure, retry, recovery claim, merge claim, deployment, or completion is recorded.

## Exact next action

On the next GitHub wake-up, refetch PR #595, protected `main`, changed paths, active rules, reviews, commit statuses, and the newest exact-head attempt for every applicable workflow. Stay quiet while any required job is queued, in progress, absent, stale, skipped, cancelled, or ambiguous. If a job fails, inspect trusted workflow/job metadata and logs before claiming at most the next bounded recovery slot. If all applicable exact-head jobs and branch rules succeed with the base still current, create `merge-7629d9300ed06e88bf73426a1dac7595ea31d705.md` atomically, merge normally with the expected head SHA, then verify exact main QA, authoritative Pages, post-deploy mobile WebKit, and live root/`www` pause feedback before completion.
