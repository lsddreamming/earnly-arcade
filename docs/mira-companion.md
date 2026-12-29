# Mira in Earnly Realms

Open `/mira.html` on a local server to enter the Night Loft. The public Apps card still says “In development”. The listing and the search indexing hint do not restrict access by URL after deployment. The companion has no subscription, payment, ad requirement or remote AI endpoint. Stars are earned and spent in this room only.

## How a conversation works

1. The local date check discards the birth date. It relies on self-declaration. A later underage disclosure locks the current profile and returns to the check.
2. The home screen screens typed input, transcripts, notes and names before use. A crisis match interrupts the call or conversation and opens human support. The support card identifies the US coverage area and points other users to local help.
3. Regular chat and each fictional scene have separate turns. Retrieval combines recent turns, relevant older messages or saved reflections, and explicitly pinned facts. Matching uses words and common synonyms. Ratings influence tone. Private journal notes, mood logs and photo files are excluded from model context.
4. The reply engine tries a compatible installed device model, then uses English or Spanish dialogue rules. Device generation has a time limit and a fresh session per turn. The UI labels the source. On Safari without a local model, expect the simpler replies. The local rules and keyword safety checks have limited coverage.
5. Voice calls take turns. Speech recognition and read-aloud depend on the browser and may use the OS provider’s servers. The camera can describe lighting and colors. The illustrated avatar renders its own portraits. The separately selectable 3D hologram and camera studio use the classic model, without the loft avatar’s full styling. The studio at `mira-ar.html` keeps the existing placement, scanning and movement controls.

## Storage and reminders

By default the current tab holds up to 200 messages, 100 pins, 90 mood log entries and 90 diary entries. Keeping them across visits requires opt-in. Browser storage is readable by the same origin and by people using the same unlocked browser profile. The data does not sync through the Arcade account. Saved pins, history and reflections are distinct copies. Clearing history also clears generated reflections. Erasing Mira clears both storage modes here and the classic studio preferences, leaving Arcade data alone. Downloaded photos and separate session-only tabs need separate removal.

Check-ins default to off. The web experience can show a greeting in the loft after a day away. The bundled iPhone page can request one local notification after 24 hours, deferred beyond quiet hours. The notification contains no conversation details. There is no server scheduler.

## Verification

Run the following after installing the repository dependencies and Playwright browsers.

```sh
node --test tests/mira-*.test.cjs scripts/realms-activity.test.mjs scripts/realms-route.test.mjs scripts/realms-ios-preview.test.mjs
npx playwright test tests/mobile-density.spec.js --grep Mira
```

Use a clean checkout on a Mac for the unsigned iPhone preview with `node scripts/realms-ios-preview.mjs`. The preview provides separate Meet Mira and Mira AR controls. The latter still launches the original private native AR experience.

Before public launch, verify real microphone, speaker and camera behavior through permission denial, interruption and hangup. Test devices with and without an available model. Check quiet hours, revoking consent and deleting data mid-reply. Evaluate age assurance, relational safety, crisis coverage, privacy disclosures and supported languages for the intended launch markets. The scripted checks can miss disclosures and can also interrupt benign messages.
