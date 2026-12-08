# Recovery 2 result

- PR #617 head advanced from `c331ed62c4409a7777921578c5655d16602a6396` to `bb84f482c1c083c182c609174b3927f18f397bdd` through one scoped `tests/smoke.spec.js` change.
- The new regression now targets Right and subsequent Up using their actual pointerdown/pointerup event path; desktop Playwright's click scroll was impossible while the active game control was outside the viewport. All wall, chip, life, play, retry and pause assertions remain.
- Local `node --check`, Playwright test discovery for all four root/mirror × desktop/mobile cases, and `git diff --check` passed. Hosted browser execution remains authoritative.
- Recovery budget: corrective actions 2 of 2 exhausted; transient rerun 0 of 1. Require all fresh exact-head workflows and jobs on `bb84f482c1c083c182c609174b3927f18f397bdd`, branch rules and current main before a normal merge. If another issue appears, stop with precise blocker; do not weaken gates or dispatch repeated retries.
