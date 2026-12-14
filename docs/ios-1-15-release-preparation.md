# Earnly Arcade 1.15 — The 3D Arcade Update

## Scope and baseline
- Latest verified Apple upload: 1.14 (1204), December 8, 2026, source 95bd85e92663dde3ac7c2e0dcc07661464102353, Actions run 48122991026.
- Preparation snapshot: a2a4a1c56b1e56bb185dbdfc30e9f3cb3a7b183d (PR #638); 136 commits ahead of build 1204.
- Candidate marketing version: 1.15; proposed initial build 1301, subject to App Store Connect availability.
- Production ads, existing production backend, AR preview off; Studio and Realms excluded.
- This branch is isolated from main. No automatic merging, Pages deployment, Apple upload or App Store submission authorized.

## What's new
- Rebuilt Shape Fit 3D gate runner with clearer continuous track and gate alignment.
- Redesigned Safe Cracker mechanical vault, visible tumblers and clearer turn directions.
- Neon Slice dimensional night-market presentation and first-swipe guidance.
- Perfect Drop Overdrive challenge.
- Refreshed Snake and Neon Slice artwork.
- Spuddy Turf feedback and rank display refinements, Neon Maze turn feedback, and additional polish.

## Readiness checklist
- [x] Identify successful prior signed Apple upload and exact source.
- [x] Compare candidate source to build 1204.
- [ ] Confirm current Apple build processing and version/build availability in App Store Connect.
- [ ] Verify complete exact-source web QA (all three mobile WebKit shards, desktop, contracts).
- [ ] Verify unsigned native compilation and signed archive/IPA metadata, production ad settings and private feature exclusion.
- [ ] Verify certificate/profile remain valid, export compliance and SDK warnings.
- [ ] Before any separately authorized upload, satisfy existing exact-source QA/native/actual Pages publication release gates; do not bypass stale-main protection. A separate immutable snapshot release policy would require a reviewed change.
- [ ] Physical iPhone tests after any future authorized distribution: game controls, audio, foreground/background, account recovery/deletion, StoreKit, rewarded ads, and all redesigned games.
- [ ] Obtain explicit Apple upload permission; separately obtain explicit App Store submission permission.

Apple upload is prohibited in this preparation workflow. A successful GitHub artifact is not an Apple upload. Follow docs/testflight-release.md for any future separately authorized upload. Existing release and web automation workflows remain untouched.
