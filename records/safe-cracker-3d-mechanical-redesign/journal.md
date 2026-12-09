# Safe Cracker 3D mechanical redesign journal

## 2026-12-09 — implementation submitted

- Explicit product direction: replace the timing-marker presentation with a totally different 3D safe-cracking experience.
- Atomic claim: durable commit `742e6bb63f7928c3ef4082edf18f8a22f7864bc5`.
- Deterministic branch: `automation/queue-safe-cracker-3d-mechanical-redesign`.
- Pull request: #621.
- Exact submitted head: `ef9cc4852c5160ffa59999eebf1880016046f2a2`; base main at submission: `0c5e9ca94777318ed23a7f08e67fcbc386e93864`.
- Implemented: projected 3D safe door; recessed numbered rotary dial; pointer/touch drag and keyboard rotation; alternating right/left tumbler stages; contact-strength feedback; high-security four-tumbler sequence; bolts, handle and door-open payoff; sound-off and reduced-motion cues; root/`www` parity.
- Preserved: plays, rewards, three-life rule, score settlement, accounts, economy, ads, security, native release configuration and Studio/Realms exclusions.
- Pre-PR verification: root/`www` HTML, CSS and engine blobs match; engine/inline/test syntax passes; wraparound, exact-contact and wrong-direction checks pass.
- Exact-head workflow runs now pending: Spuddy Turf QA 48371370339; Safari save clarity QA 48371370477; Earnly iOS native build 48371370588; Arcade trio polish QA 48371370630; Tower architecture QA 48371370712; Neon Slice polish QA 48371370767; Earnly automated tests 48371370853.
- Separate gate: `brick-breaker-armor-readability` remains pending the ordinary guest-play refill and is not closed by this work.
- Exact next action: wait for every applicable PR workflow/job on head `ef9cc4852c5160ffa59999eebf1880016046f2a2`. If any fails, diagnose the exact job and use only checked-in bounded recovery. If all pass, reverify base/head, branch protection and reviews, merge normally with expected head, then require descendant main QA, authoritative Pages publication, live root/`www` play verification and post-deploy mobile WebKit before declaring the redesign live.

## 2026-12-09 — bounded correction 1 submitted

- Original head `ef9cc4852c5160ffa59999eebf1880016046f2a2` produced deterministic failures in run 48371370853: retired timing-strip engine assertions in simulation-and-contracts and a nondeterministic second-direction fixture in desktop Chromium. Other jobs were still pending.
- Atomic recovery claim: `records/safe-cracker-3d-mechanical-redesign/recovery-1.md`, commit `100b78a97572ddc0755dca0668b1e3bb5aed46e1`.
- Replaced the obsolete engine assertions with generated mechanical combination, direction, contact, wraparound and grade checks. Made the browser direction fixture explicit. No game behavior changed and no transient rerun was used.
- Corrected PR #621 head: `29c00e7472bee511b6b36637040b5e9364c7cd76`. Corrective action 1 of 2.
- Exact next action: inspect every applicable PR workflow and job for this new head, including core smoke shards and native simulator. Diagnose any failure against its exact run; do not merge until every check, review and branch rule is satisfied. Then merge with expected head and verify main QA, Pages, live root/`www` and post-deploy WebKit.

## 2026-12-09 — native artifact upload timeout

- Corrected head `29c00e7472bee511b6b36637040b5e9364c7cd76`: native run 48372915894, simulator-build job 148549753270 failed only at “Upload generated iOS project.” The log shows five `ArtifactService/CreateArtifact` request timeouts; the build steps completed. This is a proven transient external artifact-service failure.
- Core run 48372915792 remains in progress. Its simulation-and-contracts job 148550497365 passed; desktop Chromium and all three mobile WebKit shards are still pending. Six game-specific workflows passed.
- Budget unchanged: correction 1 of 2 used; zero of one transient reruns used. No second claim or retry yet.
- Exact next action: await core run 48372915792 and inspect every job. If no deterministic failure remains, atomically claim recovery slot 2 and rerun only failed native job 148549753270 once. Require its successful latest attempt and every applicable PR job before merge.

## 2026-12-09 — corrected-head core failures diagnosed

- PR #621 remains open on exact head `29c00e7472bee511b6b36637040b5e9364c7cd76`, base `0c5e9ca94777318ed23a7f08e67fcbc386e93864`.
- Core run 48372915792: simulation-and-contracts passed. Desktop job 148550498123 failed `tests/smoke.spec.js:981`: its old timing-strip fixture still calls `attempt()` once, while the mechanical safe requires three alternating tumbler sets; expected bonus score 5, observed 3 on initial and retry. WebKit shard 1 job 148550497957 failed `tests/safe-cracker.spec.js:25`: the fake-clock fixture advanced beyond locked feedback and expected `roundLocked=true`, while observed false on initial and retry. These are deterministic test-fixture failures, not release evidence.
- WebKit shards 2/3 and 3/3 are still in progress. Native run 48372915894 remains failed only at artifact upload timeouts. No recovery slot 2 claimed, no transient rerun used, and no merge attempted.
- Exact next action: await shards 2/3 and 3/3, inspect every failure, then if all failures admit a narrow correction, atomically claim recovery slot 2 and update only scoped Safe Cracker fixtures without weakening bonus, lock or settlement assertions. Require fresh exact-head CI, including native simulator, before merge.

## 2026-12-09 — final bounded correction submitted

- Core run 48372915792 finished: simulation and WebKit shard 2 passed; desktop job 148550498123 and WebKit shard 3 job 148550497892 failed the same legacy single-attempt bonus test; WebKit shard 1 job 148550497957 failed the fake-clock hold fixture. No other failures observed.
- Atomic recovery slot 2 claimed at `records/safe-cracker-3d-mechanical-redesign/recovery-2.md`, commit `7d61fa60c18ddcf1a04e5739f42c88ec23cdeefa`. Result recorded at `recovery-2-result.md`, commit `4a7aab21af3fc9762ec4499a9582401ae82656ba`.
- Updated only `tests/smoke.spec.js` and `tests/safe-cracker.spec.js`; the bonus smoke completes the generated combination, and the timeout guard checks the exact lock hold boundary. Both parsed successfully. PR #621 new head `1dced5237049a5950f0e6818cd89fc0e662f2e64`, base `0c5e9ca94777318ed23a7f08e67fcbc386e93864`.
- Fresh exact-head workflows queued: core 48384934614, native 48384934417, Spuddy 48384934521, Memory 48384934334, Neon Slice 48384934561, Safari 48384934406, Arcade trio 48384934359, Tower 48384934405. Two of two corrective actions used; no transient rerun used.
- Exact next action: await all applicable exact-head jobs, status checks, reviews and branch rules. If a proven transient native artifact upload timeout recurs, atomically record and use the one allowed rerun. If a deterministic failure remains, record/report the exhausted-correction blocker. Merge only with expected head after full green gates, then verify main QA, Pages, live root/`www`, and post-deploy WebKit.

## 2026-12-09 — final-head Neon Slice WebKit failure under review

- PR #621 remains open at `1dced5237049a5950f0e6818cd89fc0e662f2e64`, base `0c5e9ca94777318ed23a7f08e67fcbc386e93864`.
- Neon Slice polish QA run 48384934561: desktop job 148592704993 passed; mobile WebKit job 148592705653 failed four tests. Three `page.goto` calls waited 60 seconds for `load` on local `games.html` or `neon-slice.html`; one test never found `#sliceReward`. This PR does not change those pages or `tests/neon-slice.spec.js`. Treat as unclassified pending full-run review; no rerun claimed.
- Native run 48384934417 passed. Tower, Arcade trio, Safari and Memory workflows passed. Spuddy and core run 48384934614 were still in progress at this observation. Correction budget exhausted at 2 of 2; transient rerun budget remains 0 of 1.
- Exact next action: await all remaining exact-head jobs. Inspect any failures and determine whether the Neon Slice WebKit job is a proven transient runner issue before atomically recording and spending the one allowed rerun. Do not merge with a failed or pending job. If a deterministic failure remains, record the exhausted-correction blocker and report it.

## 2026-12-09 — sole transient Neon Slice rerun submitted

- All corrected-head PR workflows on `1dced5237049a5950f0e6818cd89fc0e662f2e64` passed except Neon Slice mobile WebKit job 148592705653 in run 48384934561. Core run 48384934614 passed simulation, desktop and WebKit shards 1/3, 2/3 and 3/3; native, Spuddy, Tower, Arcade trio, Safari and Memory passed.
- Prior head `29c00e7472bee511b6b36637040b5e9364c7cd76` passed Neon Slice QA run 48372915951 with unchanged Neon Slice pages/spec. Current mobile job timed out on repeated local page `load` waits, supporting one transient rerun.
- Atomic rerun claim: `transient-rerun-1.md`, commit `82ac10c7e684a1ad323641e0c04f8a79a8e2885f`. GitHub accepted one single-job rerun for job 148592705653. Budget: 1 of 1 transient reruns spent; 2 of 2 corrections spent. No merge attempted.
- Exact next action: inspect the latest attempt of Neon Slice run 48384934561 and job list. If mobile WebKit passes, reverify PR head/base, all status checks, reviews and branch rules and claim an expected-head normal merge. If it fails or is ambiguous, record/report the exact exhausted-recovery blocker. After any merge, require descendant main QA, Pages, live root/`www` and post-deploy WebKit.

## 2026-12-09 — protected merge completed, main QA pending

- Neon Slice run 48384934561 attempt 2 passed; all 19 exact-head check runs succeeded on `1dced5237049a5950f0e6818cd89fc0e662f2e64`. Ruleset 28564909's strict core contexts passed, with no required approvals, unresolved threads or external statuses.
- Atomic merge claim `merge-1dced5237049a5950f0e6818cd89fc0e662f2e64.md` committed as `c21a48b009918c996ada38f7a39d4ac3a83ffbc9`.
- GitHub normal expected-head merge succeeded: PR #621 merge commit `82a85068fd5064bdcdd89a552d151891616b62bb`, now main HEAD. Recovery spent: 2/2 corrections and 1/1 transient rerun.
- Descendant main push run `48395031372` (Earnly automated tests) is queued; Safari save clarity push run `48395031582` is in progress. No Pages deployment or live verification claimed yet.
- Exact next action: inspect exact-merge main QA jobs and any other applicable main workflows. After successful main QA, correlate the authoritative Pages publish run and deployed SHA, then verify public root/`www` Safe Cracker assets and navigation and post-deploy mobile WebKit. Keep release gate open and do not select another game until verified live.

## 2026-12-09 — main QA passed; Pages pending

- PR #621 merge commit `82a85068fd5064bdcdd89a552d151891616b62bb` remains main HEAD.
- Main push QA run 48395031372 completed success: simulation-and-contracts, desktop Chromium, and all three mobile WebKit shards passed. All six other scheduled main push game workflows completed success.
- Authoritative `Publish Earnly Pages after QA` run 48402114810 started from the successful QA workflow for this merge SHA and is in progress. No deployment or live-site claim yet.
- Exact next action: inspect Pages run 48402114810 and its publish job. Require completed success and deployment evidence tied to the tested merge SHA. Then verify live public root and `www/` Safe Cracker pages/assets/navigation, hidden Studio/Realms, and post-deployment mobile WebKit. Keep release gate open until those checks pass; do not claim another game or notify early.
