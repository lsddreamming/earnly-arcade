# Recovery 1: Brick Breaker phone WebKit

- PR #608 at `97cc7a7f921fde8508fb46ca92f50a2dc8b94ab0`, base `0b32a23b031c590b6d0fdba6af6fb8a784cbe4bc`. `Earnly automated tests` PR run 47723678854 failed.
- Mobile WebKit shard 2 job 146316915629 retained the former 234px board and showed a 2.6px next-level vertical shift. The new portrait width expression did not take effect in WebKit; its smoke checks need the actual visible viewport and a stable board position.
- Mobile WebKit shard 3 job 146316915430 expected the Brick Breaker compact leaderboard visible, conflicting with this approved in-run compact layout. Its Tap Rush clock failure is outside changed files and will be evaluated separately if it recurs.
- Corrective action: repair the portrait CSS for WebKit, keep the next-level court stable, and update the affected Brick Breaker smoke assertion to match the scoped in-run layout. Preserve other games and controls. Then await fresh PR checks on the new head. Do not merge while any job fails.
