# Start — Neon Slice main-QA catalog screenshot timeout repair

- Claimed: 2026-12-12 13:21 CST
- Approval: Justin's December 8 standing authorization for autonomous recovery of a previously authorized merge.
- Linked release: `neon-slice-3d-visual-overhaul`, PR #629, merge `caf608316815770159db94ee9777c53c7ffbee69`
- Parent recovery claim: `records/neon-slice-3d-visual-overhaul/recovery-2.md`
- Task: `neon-slice-main-qa-catalog-screenshot-timeout-repair`
- Branch: `automation/queue-neon-slice-main-qa-catalog-screenshot-timeout-repair`
- Base: exact current `main` at `caf608316815770159db94ee9777c53c7ffbee69`
- Scope: preserve all catalog behavior assertions and the root/`www/` matrix at 320, 390 and 440px; replace only the oversized full-page catalog screenshot with bounded first-card and Snake-card diagnostic captures that avoid WebKit's full-page screenshot timeout.
- Acceptance: focused catalog test passes on mobile WebKit; root/`www/` captures exist; every applicable exact-head job and branch rule passes; protected expected-head merge; successful descendant main QA and authoritative Pages deployment; live Neon Slice plus post-deploy WebKit verified.
- Exclusions: no production UI, gameplay, rewards, accounts, ads, purchases, security, native settings, secrets, customer data, Studio/Realms visibility or branch-rule changes.
- Recovery budget: correction 2 of 2 claimed; transient rerun already used. No further recovery slot remains.
- Existing open PRs: only stale/unconfigured unrelated PRs were observed; no same-scope repair PR or branch exists.
- Next: create the deterministic branch from the exact base, register the repair in the main control file, make the test-only diagnostic change, run focused checks, then open one same-repository PR.
