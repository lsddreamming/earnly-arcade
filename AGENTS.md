# TestFlight release completion

The owner expects export compliance to be handled as part of every TestFlight release, not left for them after upload.

- Follow `docs/testflight-release.md`. A successful upload alone does not mean the build is available to testers.
- For the current approved encryption use, the generated app declares `ITSAppUsesNonExemptEncryption = false`. Reassess this declaration if encryption or linked SDKs change.
- If App Store Connect still shows **Missing Compliance**, open **Manage**, select **None of the algorithms mentioned above** (the bottom option in the current form), and **Save**, provided the app still matches that declaration. This routine step is already authorized by the owner.
- Verify processing, compliance, and the intended tester group before reporting a build ready to test. Report an authentication blocker or unverified status honestly.
- TestFlight distribution does not authorize public App Store submission. Public submission is on hold until the owner explicitly approves it.

# Every website game ships in the iPhone app

The owner expects every game on the website to be in the app each time a new build goes to Apple.

- List new games in the `gameInfo` catalog in `games.html`, with a cover picture. The app build packs everything in the project root, so a listed game is included automatically.
- Keep game engines and libraries in the project. Do not load them from a CDN. Only the Supabase sign-in library and Sky Town Flyer's live maps may come from the internet.
- Never point a game at a `realms-*` or `studio-*` file. Those names are private and are left out of the website and the app. 3D games share `arcade-three.module.min.js`.
- `scripts/app-games.mjs` checks every listed game. It runs in the contract tests, the app build and the release workflow, and stops the upload if a game is missing or incomplete. Fix the game rather than loosening the check.
- Copy the newest `ios-v*-testflight.yml` when starting a new app version, so these steps carry over.
- A release build for the App Store needs `app_store_ready` turned on. TestFlight-only builds cannot be submitted.
