# Perfect Drop 3D challenge upgrade

- Game key: `perfectDrop`. Scope explicitly approved by Justin on December 6: the game is too easy and needs 3D graphics.
- Base: `ca960c0f6bf4753ba8acc567bd6788ca781b5b24`, the merged and published Perfect Drop #605 release. Branch: `automation/queue-perfect-drop-3d-challenge`. No open queue PR at selection. Finish #605's post-deployment WebKit verification before any new merge.
- Evidence: Prior live guest playtest confirmed rail, orb, release and landing loop. Opening speed was 145 units/sec and its safe catch window was about 883 ms. Previous scene used flat rail and pad treatments; phone-sized local captures show the new projected geometry.
- Deliver a projected 3D chamber, rail, striped orb, lighted landing pad and matching launch preview. Make the rail start faster and tighten progressively, with pulsing after five hits. Maintain two fully reachable 200 ms windows and the 320 ms initial response guard.
- Preserve launch and pause controls, three lives, hit accounting, medals, rewards, historical bests, leaderboard, accounts, ads, reduced-motion behavior and native release settings. Serve the same assets from root and www.
- Verify engine curve and 1,000-round fairness sweep, phone-sized and landscape browser checks, asset parity, all applicable exact-head jobs and protected merge, then exact-main QA, Pages and live guest play.
