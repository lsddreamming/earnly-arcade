# Safe Cracker linked recovery 2 — World catalog readiness

- Owner: event coordinator for `safe-cracker-timeout-tap-guard`; blocked release PR #619, merge `96e3ce92b3926764ed1c2d4a6bc502f24bae58fe`.
- Failed gate: main push QA run `48305990646`, mobile WebKit shard 1/3 job `148310418794`, `tests/daily-results.spec.js:61`.
- Evidence: both attempts reached the exact `world.html?catalog=All` URL; Playwright trace shows the Decor Catalog dialog visible just after the test's 5-second visibility assertion expired. The test timed out before checking the dialog copy and wallet. Other main QA jobs passed. Pages run `48312090945` skipped deployment because QA failed.
- Prior linked recovery: one proven transient rerun of PR #619's WebKit artifact-upload failure, recorded under `recovery-1.md` and `recovery-1-result.md`. No further transient rerun is allowed. This is the next and final fixed recovery slot; correction action 1 of 2.
- Scope: separately queued repair `safe-cracker-world-catalog-readiness`, branch `automation/queue-safe-cracker-world-catalog-readiness`. Adjust only the Daily Results catalog visibility wait to tolerate slow mobile WebKit startup. Preserve the exact URL, visible dialog, Decor Catalog text and unchanged-wallet assertions. No product, reward, security or deployment changes.
- Status: claimed, code not changed. Keep the original release gate open.

## Exact next action

Atomically create `records/safe-cracker-world-catalog-readiness/start.md`, verify no competing configured PR, register the linked repair in the control queue through a normal protected PR, then make the one scoped test correction. Require focused and every applicable exact-head check, branch rules, normal expected-head merge, descendant main QA, Pages and live verification before closing PR #619's release gate.
