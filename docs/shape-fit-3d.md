# Shape Fit 3D: Gate Runner — development checklist

Owner authorization: December 13, 2026. Branch: `automation/queue-shape-fit-3d`.
Status terms: **Pending** has not been delivered, **Implemented** is in the branch but lacks all release evidence, **Verified** has a named test or observed capture. Keep production and physical-device evidence distinct.

## Phase 1 — gameplay

| Requirement | Status | Evidence or next action |
| --- | --- | --- |
| Replace silhouette questions and answer boxes with continuous gate runner | Implemented | `shape-fit-game.js`; browser play pending |
| Behind/above perspective camera and forward travel | Implemented | Three.js WebGL renderer; visual review pending |
| Horizontal and vertical swipe rotation; multiple axes | Implemented | Z/X/Y controls; browser gesture tests pending |
| Accessible shape switching and lateral alignment | Implemented | Named buttons, A/D and arrows; input tests pending |
| Geometric fits against the visible opening | Verified | `scripts/test-gameplay-depth.cjs` and 50,000 gate stress cases |
| Guaranteed solvability and fair reaction window | Verified | Constructed solution, at least 4.1 seconds from spawn to contact; stress test pending browser execution |
| Score/streak on passage; three collision lives | Implemented | Same one-point score unit; browser run pending |
| Seamless next gate after success or collision | Implemented | 0.44-second transition; browser run pending |

## Phase 2 — visuals

| Requirement | Status | Evidence or next action |
| --- | --- | --- |
| Actual WebGL 3D shapes, visible thick gate walls, runway and tunnel depth | Implemented | Existing licensed Three.js bundle; screenshots pending |
| Metallic/glass surfaces, lit edges, shadows and reflections | Pending | Metallic materials and line edges are implemented; glass, shadows and reflections need visual polish |
| Neon lighting, background machinery and distinct stage environments | Implemented | Training pillars, city towers, factory pistons, station rings and energy hoops; screenshot review pending |
| Cinematic camera transitions and wall destruction | Implemented | Brief passage zoom and outward gate fracture; visual review pending |
| Particle effects and smooth shape transformation | Implemented | Reusable 16-particle burst and eased 3-axis transforms; visual review pending |
| Blue/cyan/purple/emerald/gold palette; non-color obstacle contrast | Implemented | Shape outline and cutout shape identify each gate; inspect contrast |
| Preserve visibility and responsiveness | Pending | Browser screenshot, frame timing and real-device review |

## Phase 3 — progression

| Requirement | Status | Evidence or next action |
| --- | --- | --- |
| Warm-Up slow, generous gates and first-run coaching | Implemented | 4.4 units/s; visible instructions; test comprehension |
| Flow shape variety and off-center openings | Implemented | Begins at five cleared gates |
| Rush moving openings, rotating walls and consecutive obstacles | Pending | Moving and physically rotating openings begin at 13; close sequences remain |
| Overdrive complex three-dimensional shapes, multiple axes and fair speed | Implemented | 24+ gates; verify advanced play |
| Endless Mastery procedural validated gates, capped challenge and best chasing | Implemented | 38+ gates, speed cap 12.5; extended play pending |
| Gradual introduction of mechanics | Implemented | X/Y buttons appear by stage; validate tutorials |

## Phase 4 — feedback

| Requirement | Status | Evidence or next action |
| --- | --- | --- |
| Perfect fit, combos, success flash and brief collision feedback | Implemented | Cosmetic announcements; visual review pending |
| Particles, near miss, milestone slow motion, personal best celebration | Pending | Particles, near miss and one-time best announcement implemented; milestone slow motion remains |
| Stage transition and more exciting streaks | Pending | Stage announcement exists; richer effects needed |
| Preserve cosmetic-only effects | Verified | Existing score/reward function receives gates cleared only |

## Phase 5 — audio

| Requirement | Status | Evidence or next action |
| --- | --- | --- |
| Original ambience and background music | Implemented | Quiet procedural melody starts after sound unlock; tune on hardware |
| Rotate, switch, warning, fit, perfect, combo, collision and stage sounds | Implemented | Quiet generated tones; listen and tune on hardware |
| Respect sound setting and haptic preference | Implemented | Existing `arcadeSound` preference and optional vibration; test native bridge |

## Phase 6 — mobile experience

| Requirement | Status | Evidence or next action |
| --- | --- | --- |
| Portrait full-screen course, iPhone safe areas and responsive sizes | Implemented | 320/390/440 and landscape captures pending |
| Score, best, streak, lives, run reward, remaining plays and stage | Implemented | Existing Earnly meta plus gate overlay; inspect readability |
| Visible Pause/Quit and immediate replay via existing result flow | Implemented | Browser checks pending |
| Touch, swipe and keyboard, no scroll or duplicate input | Implemented | Pointer guard and touch-action; browser checks pending |
| Accessible alternate controls and concise instructions | Implemented | Six labeled buttons and stage hints; first-run comprehension pending |
| Reduced motion | Implemented | Suppresses decorative bob and floor movement; inspect device preference |

## Phase 7 — replay and Earnly integration

| Requirement | Status | Evidence or next action |
| --- | --- | --- |
| Five distinct environments unlocked within a run | Implemented | Five stages change fog, lights, gate materials and code-built scenery without purchase; inspect all |
| Existing best, leaderboard and score compatibility | Implemented | One cleared gate = one prior correct match; verify live signed-in ranking |
| Existing plays, Arcade Coins, auth, ads and server reward controls | Implemented | Reuses mini-game runner without changes to Earnly economy |
| No fabricated ranking or reset progress | Verified | No migration or saved-score changes |
| Cover resembles actual gate gameplay | Implemented | Existing cover shows raised piece fitting cutout; compare screen capture |

## Performance and release

| Requirement | Status | Evidence or next action |
| --- | --- | --- |
| 60 FPS modern iPhone target and adaptive quality | Pending | Adaptive pixel ratio and particle pooling implemented; measure on device and pool wall geometry |
| Long-run stability, low battery, no leaks/loading delays | Pending | Inspect extended run; dispose GPU resources on result/replay |
| Pause on background and resume safely | Implemented | Existing mini-game pause hook; browser check pending |
| Root/`www` parity | Verified | Files copied and `scripts/test-gameplay-depth.cjs` equality check |
| Studio/Realms hidden, other games/security/native release unaffected | Implemented | No shared security/economy/native config changes; full CI pending |
| First guest, full play matrix, visual screenshots and physical iPhone | Pending | Browser tests and real hardware are separate evidence |
| Exact-head CI, protected merge, Pages and live verification | Pending | PR not yet opened |

The single Shape Fit key and original reward formula remain authoritative. This branch must not be represented as fully released while any Pending item remains.
