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
| Guaranteed solvability and fair reaction window | Verified | Constructed solution, at least 4.7 seconds on full gates and 3 seconds on one-move pairs; geometric stress checks |
| Score/streak on passage; three collision lives | Implemented | Same one-point score unit; browser run pending |
| Seamless next gate after success or collision | Implemented | 0.44-second transition; browser run pending |

## Phase 2 — visuals

| Requirement | Status | Evidence or next action |
| --- | --- | --- |
| Actual WebGL 3D shapes, visible thick gate walls, runway and tunnel depth | Implemented | Existing licensed Three.js bundle; screenshots pending |
| Metallic/glass surfaces, lit edges, shadows and reflections | Implemented | Clearcoat metal, transparent glass inlays, bright cutout rims and a floor shadow; inspect portrait capture and tune |
| Neon lighting, background machinery and distinct stage environments | Implemented | Training pillars, city towers, factory pistons, station rings and energy hoops; screenshot review pending |
| Cinematic camera transitions and wall destruction | Implemented | Brief passage zoom and outward gate fracture; visual review pending |
| Particle effects and smooth shape transformation | Implemented | Reusable 16-particle burst and eased 3-axis transforms; visual review pending |
| Blue/cyan/purple/emerald/gold palette; non-color obstacle contrast | Implemented | Shape outline and cutout shape identify each gate; inspect contrast |
| Preserve visibility and responsiveness | Pending | Browser screenshot, frame timing and real-device review |

## Phase 3 — progression

| Requirement | Status | Evidence or next action |
| --- | --- | --- |
| Warm-Up slow, generous gates and first-run coaching | Implemented | 3.3 units/s, shaped aperture with extra clearance, short action-responsive first-run coach; test comprehension |
| Flow shape variety and off-center openings | Implemented | Begins at five cleared gates |
| Rush moving openings, rotating walls and consecutive obstacles | Implemented | Moving and physically rotating openings begin at 13; later back-to-back gates retain the current shape and need one lane shift; browser review pending |
| Overdrive complex three-dimensional shapes, multiple axes and fair speed | Implemented | 24+ gates; verify advanced play |
| Endless Mastery procedural validated gates, capped challenge and best chasing | Implemented | 38+ gates, speed cap 5.8; extended play pending |
| Gradual introduction of mechanics | Implemented | X/Y buttons appear by stage; validate tutorials |

## Phase 4 — feedback

| Requirement | Status | Evidence or next action |
| --- | --- | --- |
| Perfect fit, combos, success flash and brief collision feedback | Implemented | Cosmetic announcements; visual review pending |
| Particles, near miss, milestone slow motion, personal best celebration | Implemented | Pooled bursts, near-miss text, one-time best, and a 0.7-second milestone passage; browser/device review pending |
| Stage transition and more exciting streaks | Implemented | Environment change, stage sound, streak callout and camera passage; tune after playtest |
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
| Cover resembles actual gate gameplay | Implemented | Gold Star enters as the third gate against a blue cutout, matching the cover's central visual; compare screen capture |

## Visual evidence

The [previous 2.5D screen](previews/shape-fit-2-5d.png) and the [new active phone course](previews/shape-fit-3d-active.webp), [gold Star fit](previews/shape-fit-3d-star.webp), [Flow environment](previews/shape-fit-3d-flow.webp), and [Overdrive after 25 real gate fits](previews/shape-fit-3d-overdrive.webp) are captured from automated desktop Chromium at a 390 × 844 viewport on PR #635 head `344b73586d353f4359a881186703fd01e60ae186`. These are browser captures, not physical iPhone evidence. The 320 × 568, 440 × 956 and landscape layouts were also inspected in that browser run. Audio quality, battery use and sustained frame rate still require a real device.

## Performance and release

| Requirement | Status | Evidence or next action |
| --- | --- | --- |
| 60 FPS modern iPhone target and adaptive quality | Pending | Adaptive pixel ratio and particle pooling implemented; measure on device and pool wall geometry |
| Playable low-graphics path if WebGL is unavailable | Implemented | Canvas 2D perspective keeps the same geometric fit rules, controls and settlement; mobile WebKit regression pending |
| Long-run stability, low battery, no leaks/loading delays | Pending | Inspect extended run; dispose GPU resources on result/replay |
| Pause on background and resume safely | Implemented | Existing mini-game pause hook; browser check pending |
| Root/`www` parity | Verified | Files copied and `scripts/test-gameplay-depth.cjs` equality check |
| Studio/Realms hidden, other games/security/native release unaffected | Implemented | No shared security/economy/native config changes; full CI pending |
| First guest, full play matrix, visual screenshots and physical iPhone | Pending | Browser tests and real hardware are separate evidence |
| Exact-head CI, protected merge, Pages and live verification | Pending | Draft PR #635; latest exact-head checks and visual review pending |

The single Shape Fit key and original reward formula remain authoritative. This branch must not be represented as fully released while any Pending item remains.

## Individual acceptance items

These rows split the combined phase rows into individual review decisions. An Implemented row requires both browser evidence and visual approval before it can become Verified.

| Requirement | Status | Acceptance evidence needed |
| --- | --- | --- |
| Metal shape surfaces | Implemented | Inspect WebGL clearcoat under lighting |
| Glass-like shape surfaces | Implemented | Inspect translucent voxel inlays at 320px |
| Thick wall geometry | Implemented | Inspect depth at contact |
| Physically visible openings | Implemented | Review cutout rim and 3D passage |
| Futuristic tunnel | Implemented | Phone screenshot |
| Elevated runway | Implemented | Phone screenshot |
| Animated neon lighting | Implemented | View passage video and reduced-motion mode |
| Reflections | Implemented | Specular clearcoat under two colored lights; inspect in motion |
| Realistic-looking shadows | Implemented | Inspect floor shadow under player |
| Glowing shape edges | Implemented | Compare to cutout rim at 320px |
| Moving lights | Implemented | Confirm gentle animation at normal motion |
| Background machinery | Implemented | Inspect factory pistons at Rush |
| Cinematic camera transitions | Implemented | View brief passage zoom |
| Dynamic particles | Implemented | Inspect pooled 16-piece burst |
| Wall destruction | Implemented | Confirm tiles break outward on pass |
| Collision animation | Implemented | Inspect color, haptic and burst without prolonged blocking |
| Smooth shape rotation | Implemented | Compare visual Euler pose to collision lattice |
| Shape transformation | Implemented | Inspect immediate form switch for clarity |
| Electric blue, cyan, purple, emerald and gold palette | Implemented | Review all stage screenshots |
| Openings readable without color | Implemented | Confirm cutout geometry and outline at 320px |
| Stage 1 large openings | Implemented | Test after mobile visual review |
| Stage 1 simple shapes | Implemented | Bar and Corner, plus a cover-matching Star at Gate 3 |
| Stage 1 slow approach | Implemented | Approximately 4.8 seconds from spawn to contact, with the gate visible immediately |
| Stage 1 interactive tutorial | Implemented | Try gesture, first fit, then replay |
| Stage 2 speed increase | Implemented | Compare 3.3 and 3.8 units/s |
| Stage 2 shape variations | Implemented | Four candidates |
| Stage 2 multiple orientations | Implemented | Enumerate Z turns |
| Stage 2 off-center openings | Implemented | Confirm lane alignment |
| Stage 3 moving openings | Implemented | Collision geometry tracks current aperture |
| Stage 3 rotating walls | Implemented | Quarter-turn completion before impact |
| Stage 3 consecutive gates | Implemented | Pair needs one lane shift within 3.6 seconds |
| Stage 4 complex 3D shapes | Implemented | Star and depth-bearing Fork/Hook |
| Stage 4 multiple axes | Implemented | X/Y/Z pose and matching cutout |
| Stage 4 short fair windows | Implemented | Approximately 5 seconds to contact for a full gate, over 3 seconds for a one-move pair |
| Stage 5 evolving procedural sequences | Implemented | Generator + rolling stage palette; extended play pending |
| Stage 5 sensible cap | Verified | Speed cap 5.8, geometric stress checks |
| PERFECT FIT announcement | Implemented | Exact projection match, cosmetic |
| Smooth opening passage | Implemented | Review camera and fracture video |
| Success flash | Implemented | CSS callout and particle burst; review brightness |
| Milestone slow motion | Implemented | Cosmetic 0.7-second transition |
| Streak animation | Implemented | Combo announcement; review at 5+ |
| Combo indicator | Implemented | Text callout; inspect readability |
| Near miss feedback | Implemented | Exactly one missed projected cell |
| Personal-best celebration | Implemented | One-time per run above prior saved best |
| Brief collision feedback | Implemented | 0.44-second transition |
| Stage transition | Implemented | Stage name, light, scenery and sound |
| Futuristic background music | Implemented | Quiet generated melody; listen on device |
| Tunnel ambience | Implemented | Low-level procedural hum fades on pause/mute and ends on stop; listen on hardware |
| Rotation sound | Implemented | WebAudio synthesized cue |
| Transformation sound | Implemented | Shape switch cue |
| Obstacle warning sound | Implemented | Once per gate near contact |
| Successful-fit sound | Implemented | WebAudio synthesized cue |
| Perfect-fit sound | Implemented | Distinct pitch sweep |
| Combo sound | Implemented | Quiet distinct cue every third consecutive fit |
| Collision/life-loss sound | Implemented | Distinct low cue |
| Stage celebration sound | Implemented | Short pitch sweep |
| Optional haptic feedback | Implemented | Vibration where supported; iPhone availability pending |
| Existing sound preference | Implemented | Checks `arcadeSound` before playback |
| Original/licensed assets, zero spending | Verified | Generated WebAudio and existing licensed Three.js bundle |
| Compact HUD score | Implemented | Existing Gates metric |
| Compact HUD best | Implemented | Saved `shapeFitBest` |
| Compact HUD streak | Implemented | Existing secondary metric |
| Compact HUD lives | Implemented | Three hearts with accessible count |
| Compact HUD run reward | Implemented | Existing Earnly preview |
| Compact HUD remaining plays | Implemented | Existing Earnly allowance |
| Compact HUD stage | Implemented | Gate overlay stage and number |
| Pause control | Implemented | Existing shared pause hook |
| Quit control | Implemented | Existing shared safe exit |
| Touch controls | Implemented | Named buttons |
| Swipe controls | Implemented | One primary pointer gesture per action |
| Desktop keyboard | Implemented | Z/X/Y, arrows/A/D, Space |
| No accidental page scroll | Implemented | `touch-action:none` in course |
| No accidental double input | Implemented | Primary-pointer and key repeat guards |
| iPhone safe areas | Implemented | Existing dock uses safe-area inset |
| Phone-size range | Verified | 320, 390, 440 and landscape Chromium captures; physical iPhone remains separate |
| Alternative controls | Implemented | Every gesture has a button/key |
| Reduced motion | Implemented | Cosmetic bob, parallax and particles disabled; browser check pending |
| Instructions without permanent obstruction | Implemented | Compact bottom coaching strip; inspect on 320px |
| Immediate replay | Implemented | Existing result callback; browser check pending |
| Neon training facility | Implemented | Cyan pillars |
| Futuristic city tunnel | Implemented | Towers and windows |
| Cybernetic factory | Implemented | Pistons and emerald light |
| Space station | Implemented | Circular frames and violet/blue depth |
| Overdrive energy tunnel | Implemented | Gold energy hoops |
| Environments unlocked within run, no purchase | Implemented | Driven solely by cleared gates |
| Personal best compatibility | Implemented | One gate = one historical correct fit |
| Leaderboard compatibility | Pending | Same `shapeFit` key and one-success score unit; server accepts integer correct scores up to 100,000,000. Old difficulty differs, disclosed in public guide and accessible best label. Live signed-in submission/read remains |
| Preserve existing coins and reward amounts | Verified | `Arcade.gameReward('shapeFit',score)` unchanged |
| Preserve daily play limits | Verified | `Arcade.consume` and `Arcade.remaining` unchanged |
| Preserve auth and saved progress | Verified | No migration, key change or auth edit |
| Preserve purchases and subscriptions | Verified | No commerce edit |
| Preserve rewarded advertisements | Verified | Existing shared play-unlock path untouched |
| Preserve leaderboard security and anti-cheat | Verified | Existing submission path and server checks untouched |
| Preserve server-side reward validation | Verified | No backend or reward contract edit |
| Preserve native release configuration and other games | Pending | Exact-head full CI and native build |
| Keep Studio and Realms hidden | Verified | No public navigation changes to either |
| Root and `www` parity | Verified | Local equality check; latest CI pending |
| No spending, paid services or Apple submission | Verified | No purchases or native submission triggered |
| No avoidable collision | Verified | 50,000 geometric solutions and paired-gate checks |
| GPU quality adaptation | Implemented | Pixel ratio lowers after measured slow frames |
| Reuse geometry/object pooling | Implemented | Wall tile/edge and player voxel geometry shared within a gate; particles pooled and stage scenery retained until stage changes |
| Optimized textures | Verified | Geometry and materials only; no new textures |
| Battery/load performance | Pending | Physical iPhone profiling |
| No unnecessary dependencies | Verified | Existing local Three.js bundle only |
| No long loading | Pending | Browser/network timing review |
| No memory leaks | Pending | Renderer/audio/mesh cleanup implemented; extended run review |
| Frame-rate independent gameplay | Implemented | Bounded delta time in movement and feedback |
| Background pause and safe resume | Implemented | Shared visibility/pause hooks, exact-head browser QA pending |
| First-time guest run | Pending | Exact-head browser test and visual review |
| Every shape and rotation | Verified | Complete geometry × 4×4×4 Euler parity test |
| Correct and incorrect fits | Verified | Chromium geometric rotation/switch/collision and three-life/replay tests on seventh head |
| Generated obstacle solvability | Verified | 50,000 gate samples, rotated/moving arrival solutions |
| Touch responsiveness | Pending | Mobile WebKit plus physical iPhone |
| Keyboard controls | Verified | Space, arrows and rotation in Chromium test |
| Pause, quit and replay | Pending | Browser regression and real-device review |
| Score, streak and reward settlement | Pending | Browser result contract and production signed-in check |
| Mobile and reduced-motion visuals | Pending | Screenshot artifact review |
| Extended-game performance | Pending | Browser and hardware timing |
| Before-and-after captures | Verified | Previous screen and active phone course above; captured from automated browser |
| Early and advanced gameplay captures | Verified | Star, Flow and Overdrive at 25 cleared gates above |
| Automated browser vs physical iPhone distinction | Verified | Separate gates tracked here; no hardware claim |
| Protected merge and exact live deployment | Pending | Remains draft until all gates pass |
