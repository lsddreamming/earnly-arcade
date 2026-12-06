# Retired — adopt Perfect Drop PR #605

- Decision date: 2026-12-06.
- Authorization: Justin delegated the coordination choice with “Whatever you think is best.”
- Chosen path: retire the unimplemented `perfect-drop-alignment-cue` claim and adopt the later, already-implemented `perfect-drop-release-feedback` task and PR #605.
- Reason: PR #605 is a bounded, mechanics-neutral Perfect Drop feedback correction with focused tests and exact-head CI already running; adopting it avoids discarding completed safe work or creating a competing PR.
- Retired branch: `automation/queue-perfect-drop-alignment-cue` remains unchanged at `e98d9e601b743788b692fdcd492283bd61e22244`. Do not implement or open a PR from it.
- Adopted PR: #605, branch `automation/queue-perfect-drop-release-feedback`, exact head `7b30638c79a0c41fb2cbe1ff515ba34a0733f73b`, base `main` at `e98d9e601b743788b692fdcd492283bd61e22244`.

## Exact next action

Require every applicable exact-head workflow/job and repository rule for PR #605. If all pass and the exact head/base remain unchanged, claim the merge slot and merge normally with expected head SHA. Then verify exact-main QA, authoritative Pages publication, live root and `www` Perfect Drop feedback, navigation, Studio/Realms exclusions, and post-deploy mobile WebKit before selecting the next game.
