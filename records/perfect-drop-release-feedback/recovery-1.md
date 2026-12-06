# Perfect Drop main QA recovery 1

- 2026-12-06: PR #605 merge commit `ca960c0f6bf4753ba8acc567bd6788ca781b5b24` is main. Push run `47666515507`, attempt 1, completed failure.
- Four of five jobs passed. Mobile WebKit shard 3/3 job `146135609733` failed: Brick Breaker and Block Drop navigation timed out at `page.goto` waiting for load on local pages, twice each. Two catalog cases passed on retry; 216 shard tests passed. The failures precede game assertions and are outside the Perfect Drop code touched by #605. Evidence: https://github.com/lsddreamming/earnly-arcade/actions/runs/47666515507
- Claim the one permitted proven transient retry, failed jobs only. Do not make code changes or broaden scope.
- Exact next action: rerun failed jobs for run `47666515507` once, verify latest attempt and all five jobs; if green, correlate the authoritative Pages publish and deployed SHA, live root/www smoke and post-deploy mobile WebKit. If it fails again, stop and record the exact failure without retrying.
