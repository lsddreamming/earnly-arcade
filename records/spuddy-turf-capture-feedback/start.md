# Spuddy Turf capture and cut feedback

- Authorization: Justin’s December 5 request to resume established-game polish in one sequence, verifying publication before moving to the next game, and his earlier request to revisit Spuddy Turf.
- Base: main at 695ba751e96dd895631ba420f9fbfac1a9bcb5c7. Bounce Run #598 is verified live. No open queue PR was present.
- Branch: `automation/queue-spuddy-turf-capture-feedback`.
- Evidence: A fresh phone-sized guest session on the public game completed a practice loop, displaying a +3.8% popup. Repository inspection showed every rival elimination triggered the same player-facing message, including eliminations with no player credit, and the popup used the same style as countdown and coaching.
- Scope: Longer, higher-contrast capture and credited-cut messages. Identify the rival and preserve both pieces of feedback when both happen on the same tick. Suppress player-facing credit for bot and environmental eliminations. Preserve existing rendering effects, collision, scoring, controls, saves, accounts, ads and rewards. Keep root and www assets in sync.
- Acceptance: A real phone-sized loop shows the gained percentage. Engine and browser fixtures distinguish player and bot cuts; a bot cut still changes match state. Existing responsive, pause and game tests pass. Require applicable exact-head checks and protections, a normal merge, main QA, Pages and post-deployment smoke verification before starting the next game.
- Next: finish focused tests and open the scoped PR, then monitor its required checks.
