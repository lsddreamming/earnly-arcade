# Earnly Arcade usage-saving CI

## Current operating mode — failure only (December 28)

Justin requested that GitHub handle routine CI without using ChatGPT allowance for polling. This section supersedes older automatic selection, hourly backup and all-completed-event instructions below. Keep all prior acceptance, protection, exact-head and bounded recovery safeguards.

- GitHub's existing CI and deployment workflows remain unchanged. Green or pending checks do not wake the assistant. The watchdog is a manual/read-only audit, not a scheduled or commenting worker.
- Opt in to repair on a specific same-repository, non-draft PR targeting main with a new owner comment `<!-- earnly-fix-only -->`; a later owner comment `<!-- earnly-fix-paused -->` opts out. Old enrollments and queue branch names are not opt-ins. Mira, Studio, native distribution and other previously paused projects remain paused.
- The development continuation relay checks completed pull-request workflows only, confirms the current attempt and an actual failed job, rechecks the open exact head, then adds `earnly-ai-fix-needed` and posts a single exact-head `earnly-fix-needed` marker. Cancelled-only runs, successes, stale heads and unrelated PRs do not produce repair signals. No source checkout, automatic rerun, merging or production writes in the relay.
- If an event-triggered repair worker is connected, it must be scoped to the failure label, independently verify the GitHub Actions bot comment and actual current failure, and use the existing atomic claims to diagnose once per exact head. Remove the failure label after claiming or determining the event is stale. Never restart broad polling, select new work, repeat failed infrastructure retries, or merge automatically; native and deployment failures can be triaged on demand. A PR comment event filter is not itself proof of a failure. Confirm actual webhook delivery before reporting fully automatic repair.
- Normal GitHub Actions notifications remain available. Until failure relay delivery is verified, send a failed check link to the assistant for on-demand repair. No background worker is needed to watch green checks.

See [Development continuation safeguards](development-continuation.md) for the existing recovery and release controls. This operating mode does not modify any active or paused game PR.
