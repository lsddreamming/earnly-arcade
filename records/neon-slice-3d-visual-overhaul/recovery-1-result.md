# Recovery 1 result — correction pushed

- Previous head: `6b45dc2111af87dd665c535d7cf66722bb6386d8`
- New exact head: `715773c5401d5127ff006e77f0414d0ca16648e6`
- PR: [#629](https://github.com/lsddreamming/earnly-arcade/pull/629)
- Correction: removed the full-canvas CSS color filter and replaced transformed per-item shadows with direct arena-coordinate ellipses. Visual depth, baked station art, gameplay, timing, physics and test assertions are unchanged.
- Root/`www/` presentation and CSS blob parity: verified.
- New exact-head runs: native `48991738666`; Spuddy Turf `48991738786`; Arcade trio `48991738725`; automated tests `48991738788`; Safari clarity `48991738733`; Tower `48991738659`; Neon Slice `48991738665`; Memory polish `48991738737`.
- Outcome: implementation complete; fresh exact-head checks pending.
- Budget: corrective action 1 of 2 used; transient rerun unused.
