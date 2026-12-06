# PR #606 corrected head pending

- PR #606 is open, same-repository, mergeable, and based on protected main `ca960c0f6bf4753ba8acc567bd6788ca781b5b24`.
- Exact head after bounded recovery 1: `2a71e8067dceb3aab890115403f35f662191f0c9`.
- Changed scope is the approved Perfect Drop 3D challenge plus the one recorded workflow timeout correction.
- Fresh exact-head pull-request workflows are queued. Required `Earnly automated tests` run: `47681044210`. Native run: `47681044124`. Other applicable game QA runs `47681044091`, `47681044105`, `47681044122`, `47681044137`, `47681044158`, and `47681044170` are also queued.
- Main remains protected by ruleset `28564909`, requiring simulation-and-contracts, desktop Chromium, and all three mobile WebKit shards with strict current-base checks. No reviews or unresolved review threads are present; combined commit state is pending.
- PR #607 remains a separate Paddle Rally task behind this release.

Exact next action: wait for the exact-head workflows. On a later wake-up, re-read PR #606 and main, inspect the latest attempt and every job for run `47681044210`, require all applicable workflow conclusions and branch-rule contexts, and take no merge action while any gate is pending, absent, stale, skipped, cancelled or failing. If fully green, claim the expected-head merge for `2a71e8067dceb3aab890115403f35f662191f0c9` and proceed through exact-main deployment and live verification before advancing #607.
