# Perfect Drop release feedback

- Game key: `perfectDrop`. December 6 standing game-by-game polish authorization. Latest PR #604 verified live and no open queue PR was present.
- Base: main at `e98d9e601b743788b692fdcd492283bd61e22244`. Branch: `automation/queue-perfect-drop-release-feedback`.
- Evidence: Played the live Perfect Drop as a guest. The orb release locks position and starts the landing animation. Code inspection found the previous landing message can continue into the next flight because the outcome cue lasts at least one second while the next aim starts after 460 ms. The release timer also waits for its next 100 ms tick to reflect the new phase.
- Scope: Immediately switch to the flight cue and position-lock message when a new drop commits. Preserve prior outcome messaging during its normal display and preserve flight, input, difficulty, scoring, saves, rewards, ads, accounts and native release settings.
- Acceptance: A first landing displays its outcome. A quick next release immediately shows flight feedback and a cleared aim clock on root and www routes. Existing engine, pause, input and reward tests pass. Require applicable exact-head checks, protected expected-head merge, exact-main QA, Pages and live verification before the next game.
- Next: implement in the mirrored game scripts and add a focused regression to the existing browser tests.
