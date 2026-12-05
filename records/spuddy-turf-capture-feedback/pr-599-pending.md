# PR #599 pending checks

- PR: https://github.com/lsddreamming/earnly-arcade/pull/599
- Exact head: `fa63e59fc62c2a364dc60265bb7c5d5dec188567`
- Base at creation: `695ba751e96dd895631ba420f9fbfac1a9bcb5c7`
- Engine tests, focused Chromium checks and mirror comparison passed locally. The local WebKit installation lacks a system runtime dependency. Require mobile WebKit in GitHub CI.
- Required checks per current main rules: simulation-and-contracts, desktop Chromium smoke, and all three mobile WebKit smoke shards. Also require each applicable exact-head workflow including Spuddy Turf QA.
- Next action: wait for the exact-head required jobs and all applicable workflows. If green, confirm main and the expected PR head, merge normally, then verify main QA, Pages and a live Spuddy Turf match before choosing the next game. The game catalog pass is recorded in the PR update to the continuation document.
