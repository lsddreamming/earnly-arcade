# PR #634 exact-main Spuddy Turf infrastructure failure

Release: Snake and Neon Slice artwork PR #634 merged at `6447fdeedb591e2a10b9febb440fae043dc1a54b`.
Failure: push workflow `Spuddy Turf QA` run 49147997163, attempt 1, job 151188083717 (`turf (ubuntu-24.04, desktop-chromium, chromium)`) failed during `npx playwright install --with-deps chromium`, before tests. The runner's apt update received HTTP 403 from `https://packages.microsoft.com/ubuntu/24.04/prod noble InRelease` and exited 100. Its macOS and other Ubuntu jobs passed. This is an external runner package-repository failure, with no evidence of artwork or gameplay regression. Logs retrieved and retained in the GitHub run.
Budget: zero reruns and zero corrective changes used for this artwork release. The documented allowance is one proven transient failed-job rerun and at most two total corrective actions. No check will be disabled or bypassed.
Current state: exact-main core `Earnly automated tests` run 49147997166 remains in progress; Pages has not published `6447fdee`. Await its outcome before choosing a bounded recovery action. Do not duplicate an active attempt or claim the art live.
