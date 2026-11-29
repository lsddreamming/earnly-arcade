# Recovery attempt 1

- PR #547 merge `b36c7a795faa9e215c3ef859dd668707ea95b933` is current main.
- [Run 46315139508, attempt 1](https://github.com/lsddreamming/earnly-arcade/actions/runs/46315139508) failed only in artifact creation after all 22 mobile WebKit tests passed. GitHub's ArtifactService timed out five times. Desktop passed.
- Request one retry of the failed macOS job only. No test, release, or configuration changes.
