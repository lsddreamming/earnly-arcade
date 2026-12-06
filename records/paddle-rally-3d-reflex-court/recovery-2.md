# Recovery 2 — integrate published Perfect Drop base

- #607 head `ecdbdb162ccffe4b78d87f37c4413a1cc41d97c0` had 18 passed checks and one cancelled required WebKit shard, workflow `47684439062` job `146192804988`. It reached the old 50-minute job budget during the smoke suite. The job did not report a Paddle Rally test assertion failure.
- The branch base advanced through published and live verified #606 to `c0a42577f4966034a796f880317b2ef7f5161f58`. That base already raises the permitted smoke time to 60 minutes. A retry of the stale PR head would run with the former workflow budget and would not validate the updated base.
- Integrate latest main into #607 with a normal non-force merge commit. No additional QA changes. Require fresh exact-head CI, normal expected-head merge, best-current main QA, Pages and guest play verification.
