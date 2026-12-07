# Recovery 2 result — exact-head checks started

- PR #611 was closed and reopened once on exact head `a402d062d090c994e2e2359869bf800838f553c5` and base `d39e50ff1065ef42228b9f62d70fcdc3ad4df292`. The PR is open again.
- The reopened event created fresh exact-head `pull_request` runs: Earnly automated tests `47912243526` (simulation-and-contracts, desktop Chromium, three mobile WebKit shards all in progress), iOS native build `47912243380`, Tower `47912243862`, Safari clarity `47912243460`, Arcade trio `47912243381`, Bubble Pop `47912243358`, Memory `47912243493`, Neon Slice `47912243386`, Spuddy Turf `47912243396`.
- Recovery conclusively applied. Do not repeat PR event recovery. Wait for every latest exact-head run/job and required branch-rule check to succeed, then claim the merge atomically and use normal protected expected-head merge. Earlier startup failures and old-head tests do not substitute.
