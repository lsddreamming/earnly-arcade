# Standing continuation deployment

Status: verified
Date: 2026-12-04
Main commit: `0c93d1b67e04fa541e87e1ea28a76cff60a8eddb`
PR: https://github.com/lsddreamming/earnly-arcade/pull/586
Main QA: https://github.com/lsddreamming/earnly-arcade/actions/runs/47375453158
Pages: https://github.com/lsddreamming/earnly-arcade/actions/runs/47383024149

GitHub reports a successful Pages workflow_run for the exact main commit. The publish job deployed that commit after rechecking main, and the post-deployment mobile WebKit job passed its root and www byte checks, public catalog checks, live game checks, and Studio/Realms exclusion checks.

A fresh guest browser load of https://earnlyarcade.com/ succeeded. The www host redirected to the canonical public host and loaded the same homepage. The live fresh-guest fallback still displays Continue Playing with Spiral Drop, matching the registered `guest-featured-fallback` brief.

Next action: record standing-continuation completion, atomically claim `guest-featured-fallback`, then create its deterministic branch from this main commit.
