# Mira private iPhone validation

The owner authorized one new internal TestFlight build after the first iPhone test. The prior 1.14.3 (1310) upload succeeded in run 50996196952. Verify this receipt and Apple history. Any additional attempted delivery blocks the new release. Use a consenting adult tester in a private space. Leave other people, private screens and sensitive documents outside the camera view. No photos, audio, transcripts, Apple IDs or private keys belong in the test report.

## Owner-only TestFlight

The new owner-only candidate is Earnly Arcade 1.14.4 (1311) with the Meet Mira entry, sandbox services and test ads. Installing a beta can replace an existing install of the same app. Preserve unsynced progress before installing. The public Apps catalog links to the separate browser preview. It uses manual on-screen placement. Only the Realms native build replaces that link with the private iOS companion launcher.

Follow AGENTS.md and docs/testflight-release.md. Verify the exact PR checks, main QA, Realms iPhone compile and successful Pages publication. Manually run Earnly Realms owner-only TestFlight delivery on that main commit with confirmation off. Verify its successful read-only preflight, recheck main and competing uploads, then use its run ID with confirmation on once. Never retry an attempted delivery without reconciling Apple build and upload history.

After processing, verify the exact version, build, internal-only audience and compliance in App Store Connect. Confirm Early Internal Testers - Manual remains private with only the account holder before assigning the build there. Verify the owner's install access. Never use the Studio group or external testing. Open Meet Mira and perform the device checks below. Record the build and commit from the delivery run.

## Apps shortcut in 1.14.4 (1311)

Build 1310 opens Mira from Home. On build 1311, open Apps → Earnly Realms → Meet Mira. Check that browsing Apps alone never requests camera access. Tap twice quickly and verify one companion opens, then close Mira and confirm you return to Apps. Reopen from Home and verify the same companion controls. If camera access is denied, verify the button works again after permission is restored. Do not repeat the build 1310 delivery.

## Local development alternative

1. Record the full commit from `git rev-parse HEAD`, device model, iOS version, Xcode version and iPhoneOS SDK. Use a LiDAR iPhone with iOS 26 or later, Apple Intelligence ready and on-device English speech recognition. Verify the actual capability messages on the phone.
2. On a Mac, in a fresh checkout with dependencies from `npm ci`, run `node scripts/realms-ios-preview.mjs`. This runs the packaging and geometry tests, enables `EARNLY_REALMS_PREVIEW=1` for the entire native generation or sync, checks the copied launch files, bridge and permissions, and builds unsigned for the device SDK. Keep Studio and Alien AR preview flags off. Stop on any failure or skipped geometry test.
3. Use the generated App project in Xcode with the owner's authorized development signing team and a paired development iPhone. Use Run on that device. Do not archive or distribute. Avoid replacing a personal install with unsynced local progress. Confirm that Meet Mira opens the companion directly and that the ordinary site and Studio have no Mira launcher.
4. Record pass, fail or untested and the observed behavior for every row below. A simulator, source inspection, mock response, concept picture or offline label does not count as device evidence.

## Required device checks

| Scenario | Expected observation |
| --- | --- |
| Permissions | Denying camera, speech or mic has a recoverable explanation. No voice capture before opt-in. With vision off AR placement still uses the camera but no scene cues go into conversation. |
| Voice picker | With hands-free off, open Voice and sample the installed voices. Check that speech is intelligible, the mouth moves with speech and the choice persists after reopening. Compare a question, a greeting and a sympathetic reply. Check the fallback on a device without a downloaded high-quality voice. |
| Appearance | Compare front and side views, standing and seated. Check the blue translucent outline, hair, sleeve and knee seams, hands over the lap, sneaker contact with the ground, and face during a reply. |
| Face | Check for upright features and a continuous jawline in profile and during turns. Move closer and back away. Watch for natural blinks, relaxed shoulders and lip movement during speech, then a closed mouth when quiet. Reject visible seams, a flat face or a missing texture. |
| Camera controls | Start hands-free and check for one camera and microphone indicator with a Stop action. Stop it. Confirm chat observations are off while AR remains visible. Enable camera for chat, tap Talk, turn observations off mid-turn and confirm no late reply. Reset must restore voice only. |
| Greeting and scene | Say “Hello” with observations off, on and with a busy background. Expect an ordinary spoken greeting. Ask a nonvisual follow-up. A generic texture alone must not prompt an unsolicited remark. Show a clear pet or a sustained gesture change for a hands-free topic. |
| Live activity | With permission, show fingers apart then together, holding each for at least two seconds. Ask what changed without naming the action. Reverse the action. Mira must describe the actual direction aloud each time. Repeat with a different visible activity and record what she can actually discern. |
| Ambiguity and off | Obscure or point away from the activity, then disable observations. Ask about the current view after each change. No invented details, stale cues or claims to see when disabled. |
| Conversation | Ask a novel question and a spoken follow-up referring to the prior answer. Verify context and an audible answer. Change personality and verify tone. |
| Hands-free | Opt in, show a stable new scene and wait without pressing Talk. Verify a relevant spontaneous question, automatic reply listening and a second turn while walking. Leave only speaker audio and check for self-replies. Confirm the two-minute quiet interval and no repeat on the same scene. |
| Stop and background | Say stop listening, repeat with the stop button, interrupt with screen lock and background the app during a reply. No automatic mic restart, delayed speech or observation after closing. Reopen only by explicit action. |
| Floor lock | Find the cyan ring on a clear floor. Reject a table. Place Mira beside a floor seam and step sideways, turn away and return. Compare her feet and shadow with the seam. Obscure the camera briefly. Check that Mira hides during tracking loss, resumes on the same spot and never follows the phone. Reset must clear the old anchor. |
| Attention | Walk a short arc around a standing and then seated Mira. Only her head should turn toward the phone. Move behind her and check that she looks ahead without twisting. Ask a question and watch for a gentle nod during speech. Say “stay here” while roaming and confirm she stops and stays there. |
| Room survey | On LiDAR devices, scan multiple items past the first seat. Check the possible matches, tap Done and enable camera for chat before asking “What did you scan?” Turn it off and verify the question discloses no scan results. Reset and repeat with another room to check for stale labels. Without LiDAR verify manual floor and seat placement. |
| Scan and memory | Scan a sofa and chair separately. Check both classifications and seat heights. Say sit down, stand up, sit down again. Verify the saved location, then reset and confirm the old seat cannot be recalled. |
| Natural movement | Inspect the actual blue silhouette, face, fingers, turns, foot contact and seated posture from the front and side. Reject sliding, visible mesh gaps, clipping or floating. |
| Autonomous movement | Opt into Roam on mapped open floor. Check that no command is needed. Put a soft object in a planned path before a walk and during a walk. Also pan away and interrupt tracking. Mira should stop when the route cannot be confirmed. |
| Sofa visit | Scan the sofa, sit with phone near one side, and keep the open cushion and approach in view. Verify an unprompted adjacent visit. Repeat with cushions obstructed, including a newly blocked cushion during approach. Phone proximity alone must not select an occupied seat. |
| Cancellation | Pause during walking and during seating. Repeat with spoken stop walking, Reset and backgrounding. No late movement completion, seat memory from a cancelled move, or unsolicited arrival speech. Reset must allow fresh placement. |

Record unresolved failures against the exact commit. Physical iPhone results and the owner's review of motion are required before treating any of these capabilities as verified. No wider distribution is authorized.
