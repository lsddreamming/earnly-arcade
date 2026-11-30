# Recovery 1

- PR #561 reviewed head `b8dd2e6aae66e9fc71923bd08ce4ad9959cf6d84`.
- [Desktop smoke failure](https://github.com/lsddreamming/earnly-arcade/actions/runs/46511462363/job/142175598563): the Star Defender parity test found that the Tap Rush cache registration updated `service-worker.js` without its tracked `www` mirror. The hosted test retried and found the same mismatch.
- Copy the exact service worker to its tracked mirror, rerun the affected parity check, and push only that fix on the same branch.
