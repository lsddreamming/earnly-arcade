# Recovery 2 — one GitHub Pages deployment retry

- Task: `spuddy-turf-island-makeover`
- Repository: `lsddreamming/earnly-arcade`
- Claimed at: 2026-12-05T19:10:00Z
- Exact merge/main SHA: `06866784e27eb9082599ce306050ee12a3a70323`
- Main QA: `Earnly automated tests` run 47548611655 attempt 2 completed successfully; all five required jobs succeeded
- Authoritative publish workflow: `Publish Earnly Pages after QA` run 47557824529, path `.github/workflows/pages-after-qa.yml`, exact head/main SHA, workflow_run event, attempt 1
- Failed job: `publish` job 145792010968
- Trusted successful steps: exact-SHA checkout, latest-main check, applicable engine gates, site staging, Pages configuration, artifact upload, artifact visibility check and immediate main recheck
- Artifact: `github-pages-1` ID 15947364819, exact SHA, digest `sha256:d6e31177492a93278a3adbaf7a0e0e4a848a852ba83fae07d42e6e9a0fac432d`
- Failure: `actions/deploy-pages` created deployment for exact SHA and then GitHub Pages returned only “Deployment failed, try again later”
- Post-deploy WebKit job 145792112077 was skipped because publish failed
- Classification: transient GitHub Pages deployment-service failure after valid exact-SHA staging, not a code, test, permission or scope failure
- Recovery budget before action: transient CI rerun already used; 1 of 2 total corrective actions used
- Authorized action: one job-level rerun of publish job 145792010968. This is the final corrective action and a deployment retry, not another CI rerun. Do not change code or retry again.

## Exact next action

Re-read this task directory, current main and run 47557824529. If another publish attempt or recovery exists, do not request a duplicate. Otherwise rerun job 145792010968 once and reconcile the response. Record the newest publish and dependent WebKit job IDs in `recovery-2-result.md`. Require both jobs to succeed and verify the exact Pages deployment/live Spuddy Turf before completion. If attempt 2 fails, is skipped or ambiguous, recovery is exhausted: preserve the evidence, record a concrete blocker and notify Justin only if his action is genuinely required.
