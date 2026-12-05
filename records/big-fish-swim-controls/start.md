# Big Fish Energy swim controls

Justin requested a shift from Studio to upgrades inside established games on December 5. Prioritize established games for subsequent selections until redirected. Studio work is paused.

Branch `automation/queue-big-fish-swim-controls` from main `8eaf0c625bcac54aa9a17fa357deedebead92e72`. #593 completed live verification. No overlapping open Big Fish Energy PR or matching branch was found.

The released game source cancels Space on menu controls and replaces pointer steering whenever the keyboard set contains Space. Improve the input handling in the web and native mirror so Space activates a focused menu button and boosts an ongoing pointer swim. Preserve direction keys, touch controls, engine, scoring and rewards. Verify with browser regression coverage on Chromium and phone-sized WebKit, existing game tests, all applicable PR and main checks, normal protected merge, Pages and live verification. No new release channel or spending. Next action: implement and test the control change on the scoped branch.