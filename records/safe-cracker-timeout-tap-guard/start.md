# Atomic claim: Safe Cracker timeout tap guard

- Claimed: 2026-12-09T11:25:00Z by the hourly continuation owner after confirming the GitHub-event coordinator's latest run completed and is idle.
- Approval: Justin's December 4 standing improvement authorization and December 5 established-game priority.
- Repository: `lsddreamming/earnly-arcade`; base/main: `18d3e1644d10ad29e36fb4b6a440548bb808ad78`.
- Deterministic branch: `automation/queue-safe-cracker-timeout-tap-guard`.
- Live evidence: a signed-out Safe Cracker run showed that a tap just after the pin deadline could cross the 300 ms timeout transition and apply to the next pin. The same intended tap reduced lives from 3 to 1. Reproduced twice. Current code starts the next pin after 300 ms while the timeout feedback lasts 900 ms.
- Trusted source evidence: root and `www/` Safe Cracker pages are byte-identical at blob `8a68f50704177a4d26c6d48c748bb1721c893673`; `attempt()`, `loseLife()` and `loop()` confirm the transition. Existing `tests/safe-cracker.spec.js` covers deadline settlement inside one locked round but not a delayed event crossing into the next round.
- Overlap: no existing record directory or deterministic branch; no current queue PR. Older open PRs are unconfigured and do not overlap these paths.

## Brief

Keep timeout feedback and the pin locked for its existing full 900 ms feedback interval so a late pointer or key event cannot carry into the next pin. Preserve the three-life rule, timer length, target generation, hit grading, rewards, play limits, pause behavior, economy, accounts, ads, native settings, Studio/Realms exclusions and root/`www/` parity.

## Acceptance criteria

1. A timeout consumes exactly one life.
2. Pointer and keyboard attempts during timeout feedback are ignored.
3. The next pin starts after the timeout feedback interval and accepts a normal attempt.
4. Ordinary mistimed taps, successful taps, double-tap protection, pause behavior and settlement remain unchanged.
5. Root and `www/` pages remain byte-identical.
6. Focused Safe Cracker desktop Chromium and mobile WebKit coverage passes at 320–440 px, followed by every applicable exact-head workflow/job and branch rule, normal expected-head merge, main QA, authoritative Pages, live smoke and post-deploy WebKit.

## Recovery budget

One proven transient rerun and two total corrective actions across this task, claimed only through unused journal slots.

## Exact next action

Create the deterministic branch from the recorded base, register this task in main's control file, implement the root/`www/` timeout hold and focused regression, run available focused checks, open the scoped same-repository PR, and wait for exact-head CI.