# Development watchdog claim — 2026-12-13

Owner: this session; standing owner authorization December 13. Branch `automation/queue-development-watchdog`; task adds read-only 15-minute GitHub Actions audit and deduplicated wake-up comment for enrolled non-draft queue PRs. Existing webhook automation `Automation_4cb3dfde52ac819195c01d099a4d7701` remains enabled; a new hourly scheduled Work backup is enabled at platform maximum frequency. The webhook's last run failed at 00:23Z after earlier successes, and must not be described as reliable. Preserve claims, exact-head checks, reviews, merges and deployment gates. No production/gameplay/account/economy/security change.

Next: create and verify watchdog PR exact-head checks; merge only through protected PR, verify main and scheduled/dispatch run. If no enrolled open PR, GitHub Actions cannot directly wake the Work agent; hourly Work backup selects next game task. This is an explicit limitation.
