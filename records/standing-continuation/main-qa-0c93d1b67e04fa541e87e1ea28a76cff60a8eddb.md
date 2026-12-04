# Standing continuation main QA

Status: successful
Date: 2026-12-04
Main commit: `0c93d1b67e04fa541e87e1ea28a76cff60a8eddb`
PR: https://github.com/lsddreamming/earnly-arcade/pull/586
Main QA: https://github.com/lsddreamming/earnly-arcade/actions/runs/47375453158
Pages run: https://github.com/lsddreamming/earnly-arcade/actions/runs/47383024149

The authenticated GitHub run is the successful `Earnly automated tests` push workflow on `main` for the exact merge commit. Its simulation-and-contracts job, desktop Chromium job, and all three mobile WebKit jobs completed successfully. The applicable game-specific push workflows for the same commit also completed successfully.

The Pages workflow was triggered by that QA run and is in progress for the same commit.

Next action: wait for Pages run 47383024149 to complete. Verify its publish and post-deployment mobile WebKit jobs, confirm the deployed commit and live public endpoints, then record deployment evidence before beginning `guest-featured-fallback`.
