# Browser coverage correction

- PR #617 initial head `4c2f7715aa7daa4c928ae7f174eb8614ee42efc1` launched CI, but the new standalone browser test was not named in the existing smoke matrix command. No product bug or failing assertion was diagnosed on that head.
- One scoped corrective commit moved the exact test into `tests/smoke.spec.js`, removed the standalone file, and advanced the PR head to `3a569f3d22170adf69d672e9b45515129b83c416`.
- Local discovery lists four instances: root and `www` on desktop Chromium and mobile WebKit. Syntax and parity checks passed. Local browser executable unavailable; hosted CI is required.
- Treat only the new head's exact applicable workflow/job results as gates. Do not merge using the earlier run. This uses corrective action 1; one slot remains, no transient rerun used.
