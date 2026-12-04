# Standing continuation claim

Status: claimed
Date: 2026-12-04
Approval: Justin's December 4 standing authorization for automatic Earnly Arcade improvement selection, ordinary implementation, testing, protected merges, existing web deployment, and continued inspection.

## Coordinator change

- Reuse the existing GitHub-event coordinator and automation/development-state journal.
- Allow one bounded, evidence-based public web improvement at a time when no earlier task, claim, PR, recovery, deployment, or blocker is active.
- Keep the existing atomic-claim, exact-head CI, review, merge, deployment, security, financial, and deduplication gates.
- Keep Earnly Studio and Earnly Realms hidden.
- Complement webhook wake-ups with one hourly scheduled inspection that exits without writes when another worker owns active state.

## First inspected improvement

Fresh guest inspection of https://earnlyarcade.com/ showed the guest header and a working Spiral Drop launch, but the fallback card is labeled "Continue Playing" even though the session has no recorded play history. This can mislead a first-time player.

Task: guest-featured-fallback
Deterministic branch after registration: automation/queue-guest-featured-fallback
Acceptance: fresh guests see an honest Featured Game fallback; returning players retain Continue Playing behavior and ordering; the card remains launchable; root/www mirrors, caching, accessibility, Studio/Realms exclusions, economy, accounts, and gameplay remain unchanged.

## Exact next action

Create automation/queue-standing-continuation from current main, update docs/development-continuation.md with the standing selection rules and the first task registration, open the protected PR, and wait for exact-head checks. Do not start a competing product branch until the registration PR is merged and its deployment is verified.
