# Justin-authorized Brick Breaker timer correction

- Task: `brick-breaker-phone-playfield`; same-repository PR #608, branch `automation/queue-brick-breaker-phone-playfield`.
- Origin: after the recorded exhaustion of recovery slots 1 and 2 and the concrete blocker report, Justin replied “Whatever is best” to the choice of one additional bounded timer layout correction or deferring PR #608. Choose the correction to finish the existing approved improvement.
- Pre-action GitHub state: PR #608 open at head `23a73ab0202f625e14af6cdc4074aa5c035170b8`, base/main `0b32a23b031c590b6d0fdba6af6fb8a784cbe4bc`; no other open queue PR. Automated tests run 47734717072 failed WebKit shard 2 job 146351953314 because two active power badges extend to y=604.421875 in a 320×568 viewport. Other applicable jobs and workflows succeeded.
- Scope: one additional correction to the active portrait-phone power timer presentation in root and www Brick Breaker mirrors. Keep the wider court, Pause/Quit, gameplay, power durations and responsive controls intact; do not weaken acceptance tests.
- Acceptance: two simultaneous timers remain readable in one row and within the phone viewport at all tested sizes; full applicable exact-head PR checks and branch rules pass before a normal merge, followed by main QA, authoritative Pages and live verification.
- Exact next action: compact only the active portrait-phone timer badges, commit both mirrors, then await new exact-head CI. No retry or second correction is authorized by this claim.
