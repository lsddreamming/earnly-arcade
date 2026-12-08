# Recovery 1 — restore cue after a released wall attempt

- PR #617 reviewed at head `4c2f7715aa7daa4c928ae7f174eb8614ee42efc1` against atomic brief and current main `5526f697fdd502e78e9edda24f0fac172c6bbfd0`.
- Scope and changed paths are otherwise bounded, but a blocked direction leaves `wallKey` set after button/key release. A later independent attempt at the same wall is suppressed as though contact were still sustained, so the acceptance requirement “one announcement per sustained wall contact” is incomplete.
- Action claim: clear only the contact-deduplication key when the matching pointer or keyboard direction is released, and add a focused reattempt assertion on both root and `www` routes. Preserve cue timeout, held steering, movement, plays, lives, rewards and all other behavior.
- Budget: corrective action 1 of 2; transient rerun 0 of 1.
- Current rules: active ruleset 28564909 requires normal PR, strict successful simulation-and-contracts, desktop Chromium and three mobile WebKit shards; no bypass actors. Main is protected. Reviews and review threads are empty; checks on the prior head are pending and will be superseded.
- Exact next action: apply this narrow correction to the deterministic branch, record the resulting exact head, and wait for every applicable fresh workflow/job on that head. Do not merge or notify while checks are pending.
