# Earnly Arcade Homepage 3.0 development checklist

## Phase 1 · Homepage organization

**Scope** Homepage content organization and the destinations needed to preserve access. Phase 2 has separate authorization and a header-only scope.

Status values are **Pending**, **Implemented**, and **Verified**. UI verification below uses an iPhone 14-sized WebKit browser with synthetic player data. Release gates track the exact GitHub commit and deployment separately.

| Requirement | Status | Evidence |
| --- | --- | --- |
| Weekly trophies in Missions | Verified | The trophy, three game goals, week stamps, collectible and room preview render in Missions. The old Home trophy link opens this card. |
| Daily XP missions in Missions | Verified | Three goals and the existing daily coin challenge render in the daily disclosure. WebKit checks cover the three XP claims and duplicate prevention. |
| Weekly missions in Missions | Verified | The four missions and claim controls are retained in the tab. |
| Streak rewards in Rewards | Verified | Three tiers render on Rewards. A fixture claim awarded XP once and updated the claimed state. |
| Earn Coins in Rewards | Verified | Rewards contains the earning options and existing ad eligibility surface. The daily bonus link opens the Home claim. |
| Player level in Profile | Verified | Seeded level appears in Profile and the Home level tile is gone. |
| XP progress in Profile | Verified | Profile shows current, required, and total XP. Home no longer displays XP. |
| Achievements in Profile | Verified | The disclosure shows existing badge definitions and saved locked or unlocked states. |
| Account connection in Profile | Verified | The connected state and Account & Data link were checked with a synthetic session. The existing account-management page remains the destination. |
| Unnecessary descriptions removed | Verified | Home featured cards retain the game name and play action. |
| Duplicate navigation removed | Verified | World stays in the primary navigation. Home and Games were removed from the Home footer. |
| Oversized informational sections removed | Verified | The progress panels moved to their respective tabs, and browser installation and promotional links are in the footer. |
| Arcade Shop access | Verified | Home Arcade Shop opens the avatar storefront. |
| Ranks access | Verified | Home Ranks links to rankings. |
| Chat access | Verified | The Home Chat button opens and closes the existing panel. |
| Continue Playing on Home | Verified | Seeded Snake history displays the title, personal best, remaining plays, and the Snake play link. |
| Game discovery on Home | Verified | Home retains game art, rotating game picks, More picks, and All games. |
| Daily bonus on Home | Verified | A fixture claim raised the Home balance from 2,232 to 2,242 and disabled a second claim. |
| Compact coin balance on Home | Verified | The header chip displays the saved balance and retains its coin-shop destination. |
| Earnly Studio hidden | Verified | Home and Profile have no Studio entry. Existing production packaging and visibility controls remain in place. |
| Earnly Realms hidden | Verified | Home and Profile have no Realms entry. |
| Installed Home Screen cache refresh | Verified | Chromium upgraded an existing baseline cache and loaded Home, Missions, Rewards, and Profile with the network disabled. |
| Existing functionality preserved | Implemented | Supporting paths and claims were exercised locally. Verify the merged release using the exact-head checks and production smoke below. |
| Existing account data preserved | Implemented | These UI changes consume the existing state APIs and do not add storage keys or migrations. Local checks used seeded saves and a mock session. Production account behavior awaits release verification. |
| Existing security protections preserved | Implemented | No account, auth, ledger, API, permissions, or deployment settings changed. Required CI and production verification are pending. |
| Persistent development checklist in repository | Implemented | This file records each requirement and supporting evidence. |
| Mobile before-and-after screenshots | Verified | See the captures below. |
| Visual verification of each interface requirement | Verified | Reviewed mobile Home and the three destination tabs with existing progress, trophies, rewards, and profile data. |
| Coordination with active development | Verified | Open work was checked. Neon Drift and private Studio PRs have disjoint paths. Tap Rush #561 changes different lines in the shared arcade client. Recheck the latest base and overlapping PRs before merging. |
| Phase 1 scope only | Verified | The existing game-card layout, navigation system, and visual style remain in use. |
| All required checks on final PR head | Verified | [Phase 1 PR #575](https://github.com/lsddreamming/earnly-arcade/pull/575) passed its applicable checks. |
| Merge after checks | Verified | PR #575 merged as `455aaff2fd6026380e03ce9ea4a8e40d4949130a`. |
| Pages deploy and public smoke | Verified | [Main QA](https://github.com/lsddreamming/earnly-arcade/actions/runs/46881111664) and [Pages publication and catalog smoke](https://github.com/lsddreamming/earnly-arcade/actions/runs/46887721110) passed for the merge. |
| Phase 2 handoff | Verified | Justin separately authorized the Phase 2 premium homepage header on December 2, after Phase 1 merged and deployed. |

## Mobile evidence

The Home pair uses the same player state and featured games on the baseline commit and Phase 1.

- [Home before](previews/homepage-3-phase-1/01-home-before.webp)
- [Home after](previews/homepage-3-phase-1/02-home-after.webp)
- [Missions after](previews/homepage-3-phase-1/03-missions-after.webp)
- [Rewards after](previews/homepage-3-phase-1/04-rewards-after.webp)
- [Profile after](previews/homepage-3-phase-1/05-profile-after.webp)

After merge, use the existing continuation journal on `automation/development-state` for exact-head CI, merge, deploy, and completion evidence under `records/homepage-3-phase-1/`. Use its verified completion record to reconcile pending release rows.

## Phase 2 · Premium homepage header

Local visual evidence uses a 390px iPhone-sized WebKit viewport with synthetic account data and identical featured picks before and after. A separate browser test uses the existing account and wallet interfaces with fixture responses.

| Requirement | Status | Evidence |
| --- | --- | --- |
| Recognizable Earnly Arcade branding | Verified | The signed-in and guest captures show the Earnly Arcade wordmark above the same game section. |
| Official logo | Verified | The existing Earnly app icon renders beside the wordmark in both captures. |
| Premium presentation | Verified | Visually inspected the compact header on both player states. |
| Dark navy, electric blue and cyan | Verified | The captures show the navy background, electric-blue glow and cyan Arcade wordmark. |
| Remove extra information control and introduction | Verified | Inspected both captures and checked the existing Help entry in the footer. |
| Equipped Spud | Verified | Both browsers verified the fixture player’s default Spud and equipped Arcade Cap layers. |
| Personalized username | Verified | Both browsers displayed the username returned by the profile fixture. |
| Avatar opens Profile | Verified | Tapped the avatar link and verified the Profile URL in both browsers. |
| Simple guest greeting and default Spud | Verified | Both browsers displayed the simple welcome and default Cream Potato. |
| Keep guest play available without account creation | Verified | The guest claimed the existing daily bonus and no account dialog opened. |
| Actual balance | Implemented | Signed-in balance reads the existing wallet. Guest balance reads existing guest points. Live signed-in balance still needs verification. |
| Existing Arcade Coin artwork | Verified | The captures show the single foreground coin from the existing Arcade Coin pack artwork. |
| Compact upper-right balance | Verified | The balance occupies a fixed-width slot beside the wordmark. |
| Large balances fit | Verified | Both browsers fitted a 15-digit wallet at 320px, 390px and 440px, with the exact value in the accessible label. |
| Balance opens Rewards | Verified | Tapped the balance and verified the Rewards URL in both browsers. |
| Balance updates after earn and spend | Verified | Existing wallet events updated the balance for both credit and debit. The existing daily bonus updated the guest balance once. |
| Existing server balance validation | Implemented | The change is limited to UI reads and display. Ledger, rewards and backend validation are unchanged. |
| Subtle lighting and gradient | Verified | Inspected the header glow, chip and avatar backing in both captures. |
| Lightweight motion and touch feedback | Implemented | Active links scale briefly, with an immediate reduced-motion alternative. |
| Remove unnecessary borders and bulk | Verified | Inspected the simplified borderless header and compact shortcuts. |
| Consistent typography and spacing | Verified | Inspected matching text sizes, line heights and spacing across the header. |
| Native-style header | Verified | Inspected the arrangement and touch target sizes in the phone-sized captures. Physical iPhone QA is tracked separately. |
| Games visible immediately | Verified | The same game cards begin directly beneath the header in the captures. |
| iPhone safe-area spacing | Implemented | Header spacing uses the existing safe-area inset and native container rule. |
| No overlapping text or controls | Verified | Measured brand, welcome and balance bounds at 320px, 390px and 440px in both browser engines. |
| No horizontal overflow | Verified | Measured Home document bounds at 320px, 390px and 440px in both browser engines. |
| Long usernames | Verified | Both browsers showed an 18-character fixture username without clipping at 390px and 440px. Narrower layouts can truncate visually and keep the full name available to assistive technology. |
| Responsive layout | Verified | 320px, 390px and 440px fixture tests passed in phone-sized Chromium and mobile WebKit. |
| Stable layout during account loading | Implemented | Avatar and wallet use reserved slots. Browser fixtures confirmed wallet changes preserve header height. Initial load will also be checked on the deployed page. |
| iPhone Safari and native app | Pending | Verify physical-device safe area and touch behavior, including the signed-in state. Browser emulation and the unsigned simulator are separate evidence. |
| Continue Playing, discovery, daily rewards and bottom navigation | Verified | The existing sections and navigation implementation are untouched. Both browsers passed existing game-pick and daily bonus tests. |
| Gameplay, rewards, accounts and advertising | Verified | Diff review confirmed no changes to gameplay, reward rules, authentication or ad code. |
| Studio and Realms stay hidden | Verified | All 12 direct Studio, admin and Realms URLs returned 404 across both public hostnames and mirrors. [Deployment record](https://github.com/lsddreamming/earnly-arcade/blob/automation/development-state/records/homepage-3-phase-2/complete.md). |
| Before-and-after mobile captures and visual inspection | Verified | Captures below show the baseline, signed-in Phase 2 and guest Phase 2. |
| Interactive controls and real account display | Pending | Browser fixtures and production signed-in verification have separate evidence. |
| Coordination, exact-head CI and protected merge | Verified | PR #578 passed 24 checks and merged through normal protections. [Phase 2 release record](https://github.com/lsddreamming/earnly-arcade/blob/automation/development-state/records/homepage-3-phase-2/complete.md). |
| Main QA, Pages and production smoke | Verified | Both Pages jobs and the guest production checks passed. [Phase 2 release record](https://github.com/lsddreamming/earnly-arcade/blob/automation/development-state/records/homepage-3-phase-2/complete.md). |
| Phase 3 authorization | Verified | Justin authorized Phase 3 after Phase 2 published. [Phase 3 release record](https://github.com/lsddreamming/earnly-arcade/blob/automation/development-state/records/homepage-3-phase-3/complete.md). |

### Phase 2 visual evidence

- [Before, Phase 1 header](previews/homepage-3-phase-2/01-before.webp)
- [After, signed-in fixture](previews/homepage-3-phase-2/02-signed-in.webp)
- [After, guest fixture](previews/homepage-3-phase-2/03-guest.webp)

Release evidence goes in `records/homepage-3-phase-2/` on the existing `automation/development-state` journal.

## Phase 3 · Premium Continue Playing

The [before](previews/homepage-3-phase-3/01-before.webp), [after](previews/homepage-3-phase-3/02-after.webp) and [guest](previews/homepage-3-phase-3/03-guest.webp) captures use emulated iPhone WebKit, local data and matching discovery picks for the before/after comparison.

| Requirement | Status | Evidence |
| --- | --- | --- |
| Immediately below homepage header | Verified | Inspected captures and checked document order. |
| Wide, compact game artwork | Verified | Existing game cover fills the card with bounded height. |
| Existing high-quality 2D/3D artwork | Verified | Uses the published discovery artwork. |
| Readable title and subtle gradient | Verified | Inspected the rendered cover and text. |
| One prominent Continue Playing button | Verified | One action presented inside the artwork link. |
| Whole banner tappable | Verified | Clicked the title area to open a game. |
| No extra descriptions, borders or duplicate buttons | Verified | Inspected captures and single-link markup. |
| Primary is most recently played game | Verified | Seeded most recent game leads the list. |
| Horizontally swipe through up to five games | Implemented | Native overflow and snap points. Physical swipe pending. |
| Pagination when multiple games are present | Verified | Emulated mobile scroll and button-driven navigation update the active dot. |
| Update after gameplay | Verified | A guest Snake start changed Home from Featured Game to Continue Playing. |
| No duplicate entries | Verified | A legacy Neon Drift alias and its current ID collapse into one banner. |
| No automatic rotation during interaction | Verified | No timer moves or replaces the active banner. |
| Neon Drift personal best | Verified | Fixture matched the game's existing best score key. |
| Spuddy Defense best round | Verified | Guest and signed-in fixtures read their respective existing records. |
| Big Fish Energy progression | Verified | Fixture displays the personal best size saved by the game. |
| Arcade Empire business progress | Verified | Fixture displays the existing saved venue number. |
| Alien Invasion RPG current level | Pending | Current public discovery does not list this RPG. No unsupported entry or metric. |
| Bubble Pop unlocked level | Verified | Fixture matches the saved unlocked level and one-based UI label. |
| Only show tracked progress | Verified | Missing or invalid values are omitted. |
| Preserve save data and resume normally | Implemented | Links preserve built-in save loading and the game's existing resume controls. Full saved-run acceptance pending. |
| Featured Game for players with no history | Verified | Guest captured and tested with empty history. |
| Featured artwork | Verified | Same existing cover library as the recent games. |
| Play Now action | Verified | Shown in the featured banner. |
| Fair featured rotation | Implemented | Reuses the discovery shuffle bag with independent state and a single pick. |
| No empty cards or history explanations | Verified | The featured banner fills the same slot. |
| Automatically transition after first game | Verified | Guest Snake fixture. |
| Guest play without registration | Verified | Guest Snake fixture started without an account. |
| Dark navy, electric blue and cyan | Verified | Inspected captures. |
| Subtle depth and lighting | Verified | Inspected captures. |
| Smooth swipe animation | Implemented | Uses native scroll snapping. |
| Rounded corners | Verified | Inspected captures. |
| Readable type | Verified | Inspected mobile captures. |
| Subtle button motion | Implemented | Press feedback respects reduced-motion preferences. |
| Responsive touch feedback | Implemented | Physical feel pending. |
| Smooth artwork loading | Implemented | Fixed geometry, eager first art and lazy subsequent art. |
| No excessive effects, size or generic styling | Verified | Inspected captures. |
| Vertical scroll during swiping | Pending | Physical iPhone touch acceptance pending. |
| No accidental launch during swipe | Verified | Browser test suppresses activation following pointer movement. |
| Art crop and title readability | Verified | Inspected before, recent and guest captures. |
| No horizontal document overflow | Verified | Checked at 320px, 390px and 440px in both browser engines. |
| No unexpected layout shift | Implemented | Artwork and pagination stay inside reserved geometry. |
| No bottom navigation interference | Verified | Bottom navigation visible in mobile captures. |
| Smaller and larger iPhone layouts | Verified | Emulated widths from 320px to 440px. |
| Fast loading and smooth performance | Pending | Physical iPhone Safari and app testing pending. |
| Next homepage section begins in view | Verified | Captures and phone viewport test. |
| Preserve homepage header, discovery, rewards and bottom navigation | Verified | Scope review and existing Home test. |
| Preserve gameplay, difficulty, coin rewards, leaderboards and accounts | Verified | Diff is limited to Home UI and additive game-start history. |
| Preserve saved progress, ads, security and anti-cheat | Verified | No changes to their rules or data format. |
| Studio and Realms stay hidden | Verified | All 12 direct Studio, admin and Realms URLs returned 404 across both public hostnames and mirrors. [Deployment record](https://github.com/lsddreamming/earnly-arcade/blob/automation/development-state/records/homepage-3-phase-3/complete.md). |
| Before-and-after captures and visual inspection | Verified | Three captures above. |
| No-history, one-game and multiple-game fixtures | Verified | Covered in both browser engines. |
| Saved progression fixtures | Verified | Existing values tested, with full device resume acceptance pending. |
| Guest and signed-in behavior | Verified | Browser fixtures. Real signed-in and physical-device acceptance pending. |
| Every banner launches the correct game | Implemented | Recent test validates catalog URLs and opens sample games. Full-device verification pending. |
| Required CI and protected merge | Verified | PR #579 passed 25 checks and merged through normal protections. [Phase 3 release record](https://github.com/lsddreamming/earnly-arcade/blob/automation/development-state/records/homepage-3-phase-3/complete.md). |
| Production Pages and direct smoke | Verified | Both Pages jobs and four signed-out mobile WebKit scenarios passed. [Phase 3 release record](https://github.com/lsddreamming/earnly-arcade/blob/automation/development-state/records/homepage-3-phase-3/complete.md). |
| Phase 4 authorization | Verified | Justin separately authorized Phase 4 on December 3, after Phase 3 published. |

## Phase 4 · Premium game discovery

Justin authorized the Home discovery redesign on December 3, 2026, after Phases 1–3 published. See the [before](previews/homepage-3-phase-4/01-before.jpg), [after](previews/homepage-3-phase-4/02-after.jpg) and [discovery detail](previews/homepage-3-phase-4/03-discovery-detail.jpg) from local iPhone-sized WebKit.

| Requirement | Status | Evidence |
| --- | --- | --- |
| Compact, artwork-first cards with readable titles, rounded corners and subtle shadows | Verified | Inspected the before-and-after captures and both rows at phone width. |
| Whole-card launch and touch feedback | Implemented | One link per card. Browser fixtures open the target. Physical touch feel pending. |
| Remove descriptions, extra Play buttons, thick borders and wasted card space | Verified | Inspected the rendered compact cards. |
| Quick Games and Big Adventure Games swipe rows | Implemented | Native overflow and snap points. Physical swipe and vertical scrolling pending. |
| Existing categories and catalog | Verified | Contract checks category and destination parity with Games. |
| One View All Games link and a limited selection | Verified | Three cards per row and one direct Games link. |
| Fair rotation across visits and Safari history restore | Verified | Coverage verifies all 33 titles and adjacent non-repetition. |
| Prefer games outside recent gameplay history and give new games exposure | Verified | Prioritizes the beginning of each shuffled cycle. Each game retains its turn. The carousel uses the five most recent titles. Discovery can use all distinct titles retained on this browser. Older versions kept only five entries. |
| No duplicate, hidden, unfinished or unavailable games and no paid recommendations | Verified | Code review and catalog parity test. |
| Correct existing art, preserved upgraded files, consistent crop and readable titles | Verified | Existing catalog cover mapping preserved and mobile layout inspected. |
| Every cover decodes and no missing asset or placeholder | Verified | Decodes all 33 covers in both packages. |
| Retina sharpness and older artwork follow-up | Pending | See the [separate artwork audit](homepage-3-phase-4-artwork.md). Physical iPhone review pending. |
| Tasteful NEW indicator based on release date | Verified | Thirty-day cutoff tested using catalog dates. Undated titles receive no badge. |
| Natural scrolling, one-handed navigation and responsive swipe feel | Pending | Device review on iPhone Safari and native app. |
| No launch after a swipe, no horizontal page overflow, and next card peeks into view | Verified | Pointer and geometry checks in Chromium and emulated Mobile WebKit. |
| Consistent sizes, fast art loading and stable layout | Implemented | Fixed cover ratio, bounded widths, and lazy covers. Physical performance pending. |
| Dark navy, electric blue and cyan presentation without distracting effects | Verified | Inspected the rendered iPhone-sized screenshots. |
| Preserve header, Continue Playing, daily rewards, bottom navigation and Games tab | Verified | Scoped diff and existing Home and Continue Playing fixtures. |
| Preserve gameplay, difficulty, rewards, ads, accounts, saves and security | Verified | No changes to their implementation or data. |
| Studio and Realms stay hidden | Verified | All 12 direct Studio, admin and Realms URLs returned 404 across both public hostnames and mirrors. [Deployment record](https://github.com/lsddreamming/earnly-arcade/blob/automation/development-state/records/homepage-3-phase-4/complete.md). |
| Every displayed launch route and guest/signed-in experiences | Implemented | Catalog URLs tested and representative links opened in browser fixtures. Live signed-in and physical-device acceptance pending. |
| Before/after visuals and review checklist | Verified | Mobile captures linked above. |
| Checks on final PR, protected merge, Pages and live browser smoke | Verified | PR #580, main QA, publication, and the guest production smoke passed. [Phase 4 release record](https://github.com/lsddreamming/earnly-arcade/blob/automation/development-state/records/homepage-3-phase-4/complete.md). |
| Phase 5 authorization | Verified | Justin approved the Daily Gift redesign on December 3. |

### December 3 corrections to Phases 3 and 4

| Requirement | Status | Evidence |
| --- | --- | --- |
| Record actual play in all seven previously omitted games | Implemented | The Home browser suite starts each game, returns to Home, and checks its Continue Playing destination. The same catalog-history contract covers both packages. |
| Give the six missing releases their 30-day badge and discovery priority | Implemented | The release-date fixtures cover Harbor Getaway (#442), Spuddy Turf (#457), Spuddy Evolution (#459), Metal Mayhem (#484), Spud’s Kitchen (#491) and Spud’s Arcade Empire (#497), including exact expiration. |
| Publish and verify the corrections | Verified | The merge, Pages publication and public WebKit smoke are recorded in the [correction journal](https://github.com/lsddreamming/earnly-arcade/tree/automation/development-state/records/homepage-3-4-corrections). |
| Real-account and physical iPhone acceptance | Pending | Verify a real saved run, signed-in discovery, interaction in Safari and the app, and high-density artwork on device. |

## Phase 5 · Premium Daily Gift

Justin authorized the Daily Gift and Rewards navigation changes on December 3, 2026, after the Phase 1–4 web releases and the Phase 3–4 corrections. The signed-out gift still adds 10 Arcade Coins on that device. Members receive confirmation only after the existing server claim returns a wallet receipt. The Daily Gift uses the server’s UTC reset for members and the existing local-day reset for guests.

[Before on the live homepage](previews/homepage-3-phase-5/01-before.jpg) · [After on local mobile WebKit](previews/homepage-3-phase-5/02-after.jpg) · [Available gift fixture](previews/homepage-3-phase-5/03-available.jpg) · [Claimed gift fixture](previews/homepage-3-phase-5/04-claimed.jpg) · [Confirmation fixture](previews/homepage-3-phase-5/05-confirmed.jpg)

| Requirement | Status | Evidence |
| --- | --- | --- |
| Single compact Home card | Verified | Daily Gift is one row below the game discovery sections. |
| Beveled cartoon gift and gold coin art | Verified | CSS gift box, ribbon and coin particles. |
| Daily Gift heading and actual Arcade Coin reward | Verified | Displays the current existing 10-Coin reward. |
| One prominent Claim button | Verified | One action sized for touch. The action disables while the request runs. |
| Subtle available animation | Implemented | Two brief movements, with reduced-motion support. |
| Minimal copy and no duplicate action or oversized container | Verified | The compact card replaces the bonus section. |
| Gift opens after confirmed claim | Verified | The lid lifts after a successful new server receipt. |
| Brief gold coin animation | Verified | Five lightweight particles clear themselves after the animation. |
| Coins travel to the Home balance | Implemented | The particles target the existing balance position. |
| Immediate authoritative balance update | Verified | The existing wallet event updates the balance using the receipt. |
| Short sound and existing sound setting | Implemented | Reuses Arcade Coin feedback. Physical iPhone audio review is pending. |
| Brief accessible confirmation | Verified | A short live-region message follows a new server receipt. |
| No gameplay interruption or forced dismissal | Implemented | The Home action stays inline. Milestones remain accessible in Rewards. |
| Small claimed state and no Claim button | Verified | Claimed state folds into a smaller row. |
| Accurate countdown with authoritative reset | Verified | Signed-in countdown uses the authenticated ledger response time and a monotonic clock. |
| Small Rewards link | Verified | Leads to Earn Coins in the Rewards tab. |
| Automatic recheck at reset | Verified | Eligibility refreshes after reset, with no reload or automatic claim. |
| Daily Gift in Rewards | Verified | Direct link to the Home gift, including the existing saved bookmark. |
| Daily streak rewards in Rewards | Verified | Direct link opens the existing streak details. |
| Upcoming streak milestones in Rewards | Implemented | Keeps the existing list of earned, available and upcoming milestones. |
| Earn Coins opportunities in Rewards | Implemented | The existing Earn Coins section remains available. |
| Available rewarded ads and existing bonus opportunities | Implemented | Existing placement and eligibility remain in Rewards. |
| No duplicate rewards hub on Home and no full Rewards redesign | Implemented | Rewards receives targeted navigation changes. |
| Existing guest eligibility | Verified | Preserves the 10-Coin device gift and saved local progression. |
| Clear guest saving requirements | Verified | Device-only label and optional account link, with no guest success celebration. |
| No new accounts or balances and existing guest-to-account progression | Implemented | Existing Arcade and account functions retain ownership of progression. |
| Navy, cyan and gold, subtle depth and readable rounded styling | Verified | Small card uses the existing Home palette and typography. |
| No flashing, oversized effects or distracting loops | Implemented | Brief motion, finite availability animation and no modal. |
| Amount, cooldown, streak rules, ads, payouts and earning limits | Verified | The balanced-economy and commerce tests passed. Reward rules and server migrations are untouched. |
| Existing server validation and anti-abuse controls | Implemented | Uses the existing authenticated claim endpoint and per-account receipt uniqueness. |
| Rapid clicks and repeated requests | Verified | UI lock and a shared, deterministic claim ID for the server day. |
| Refresh, multiple tabs and switching devices | Implemented | Signed-in status comes from the account ledger. Guest state uses existing device storage. |
| Interrupted network and failed requests | Verified | Retry rechecks the ledger, then reuses the same event ID if still eligible. |
| Success only after server confirmation | Verified | No signed-in optimistic earn or celebration on a duplicate or unconfirmed result. |
| Touch response, no overlap or horizontal overflow | Implemented | Existing responsive Home and Rewards structure plus compact card. |
| Smooth animation and accessibility on mobile | Implemented | The preference disables lid movement and particles. Physical-device motion review is pending. |
| Visual check of available, successful and claimed states | Verified | Before and after images use iPhone-sized WebKit. The signed-in captures use local fixtures. Seven focused mobile WebKit tests passed. |
| Verify countdown, balance, failures and duplicate prevention | Verified | Focused Home browser cases use test-only responses. |
| Guest and signed-in verification | Implemented | Guest and member browser fixtures. Real production account verification is pending. |
| Rewards tab navigation and existing rewarded ads | Implemented | Rewards links and verification after a simulated ad reward passed mobile WebKit. Live ad fill is pending. |
| Preserve earlier Home design, games, shop and World | Implemented | The Home diff is scoped to Daily Gift and its existing balance connection. |
| Studio and Realms exclusions | Implemented | Native environment contracts passed. Production exclusion checks are pending. |
| Required CI and protected merge | Verified | Exact-head checks passed and PR #583 merged normally as `50db92c3be7143ef52ef3ba89d7425b2dbfe75cc`. |
| Pages release and public smoke | Verified | Main QA run `47231150750`, Pages run `47236249645` and deployment `8273007136` were verified before Phase 6 began. |
| Physical iPhone Safari, native app, live account and ad fill | Pending | Requires independent real-device, account and ad-fill evidence. |
| Phase 6 | Implemented | Justin separately authorized Phase 6 on December 3, 2026. Work is tracked below. |

## Phase 6 · Premium graphics, animations & visual polish

Justin authorized the full Phase 6 Home visual-polish scope on December 3, 2026, after the exact Phase 5 web release was verified. The implementation branch is `automation/queue-homepage-3-phase-6` from Phase 5 merge `50db92c3be7143ef52ef3ba89d7425b2dbfe75cc`. Phase 7 and any App Store release remain outside this authorization.

[Full Phase 5 baseline](previews/homepage-3-phase-6/01-before-full.jpg) · [Phase 5 phone viewport](previews/homepage-3-phase-6/02-before-viewport.jpg) · [Phase 6 full Home](previews/homepage-3-phase-6/03-after-full.jpg) · [Phase 6 phone viewport](previews/homepage-3-phase-6/04-after-viewport.jpg) · [header](previews/homepage-3-phase-6/05-header.jpg) · [Continue Playing](previews/homepage-3-phase-6/06-continue-playing.jpg) · [Quick Games](previews/homepage-3-phase-6/07-quick-games.jpg) · [Big Adventure Games](previews/homepage-3-phase-6/08-big-adventure-games.jpg) · [Daily Gift](previews/homepage-3-phase-6/09-daily-rewards.jpg) · [shortcuts](previews/homepage-3-phase-6/10-arcade-shortcuts.jpg) · [navigation](previews/homepage-3-phase-6/11-bottom-navigation.jpg) · [guest](previews/homepage-3-phase-6/12-guest-experience.jpg) · [signed in](previews/homepage-3-phase-6/13-signed-in-experience.jpg) · [signed-in header](previews/homepage-3-phase-6/14-signed-in-header.jpg) · [interaction demonstration](previews/homepage-3-phase-6/15-homepage-interaction-demo.webm)

Local performance comparison used seven cold mobile WebKit contexts at 390×844 with third-party requests blocked. Median first contentful paint improved from 255 ms to 240 ms. Median DOM content loaded moved from 328 ms to 347 ms and median load from 395 ms to 430 ms. The five new public requests add 25,887 raw bytes across the scoped CSS, JavaScript and SVG assets; the full report and individual samples are in [performance-comparison.json](previews/homepage-3-phase-6/performance-comparison.json). Both versions kept a stable 390 px document width; Phase 6 added only 5 px to the full document height.

| Requirement | Status | Evidence |
| --- | --- | --- |
| Verify Phases 1–5 merged and deployed | Verified | Phase 5 completion record links exact main QA, Pages and production evidence for merge `50db92c3be7143ef52ef3ba89d7425b2dbfe75cc`. |
| Preserve Phase 1 simplified organization | Implemented | Existing compact order remains Header → Continue Playing → discovery → Daily Gift → shortcuts. |
| Preserve Phase 2 personalized header, Spud and balance | Implemented | Existing account and wallet scripts remain owners; presentation changes are additive. |
| Preserve Phase 3 Continue Playing and recent history | Implemented | Existing `home-continue.js` behavior and storage remain unchanged. |
| Preserve Phase 4 categories, fair rotation and upgraded covers | Implemented | Existing discovery logic and WebP artwork remain unchanged. |
| Preserve Phase 5 Daily Gift and reward rules | Implemented | Gift logic, amount, eligibility, wallet receipt and reset rules remain unchanged. |
| Cohesive premium dark-navy identity | Implemented | Shared Phase 6 color and surface tokens. |
| Electric blue and cyan accents | Implemented | Brand, section cues, focus, navigation and calls to action use the shared accent tokens. |
| Restrained purple environmental lighting | Implemented | One static background depth layer; it does not compete with game art. |
| Gold Arcade Coin presentation | Implemented | Existing coin art is preserved and receives a compact premium balance treatment. |
| Modern typography and hierarchy | Implemented | System-native typography, tighter display tracking and consistent section hierarchy. |
| Premium gradients, shadows and depth | Implemented | Shared card and raised-surface tokens replace unrelated one-off treatments. |
| Consistent rounded corners | Implemented | Shared small, medium and large radius tokens. |
| Preserve official Earnly branding | Implemented | Existing Earnly icon and wordmark remain; no generic replacement. |
| Premium Spud avatar presentation | Implemented | Existing equipped/default avatar behavior remains with a refined frame and depth. |
| Upgrade Arcade Shop shortcut graphic | Implemented | Optimized custom SVG with cyan/blue depth and a gold Arcade Coin. |
| Upgrade Ranks shortcut graphic | Implemented | Optimized custom trophy SVG with gold and cyan depth. |
| Upgrade Chat shortcut graphic | Implemented | Optimized custom chat SVG, existing unread badge and dialog behavior preserved. |
| Preserve high-quality game artwork | Verified | Phase 6 does not replace or recompress existing game covers. |
| Mobile-optimized new assets | Implemented | Three dependency-free SVG shortcut assets; no raster payload or external art library. |
| Atmospheric background depth | Implemented | Static gradient, restrained light pools and a clipped arcade grid. |
| No busy particles or constant glow movement | Implemented | Environmental layers are static; no looping decorative particle system. |
| Compact first screen with playable content | Implemented | Header and hero stay compact; game discovery begins in the first phone viewport. |
| Consistent spacing and section transitions | Implemented | Shared rhythm and compact section cues across the full Home flow. |
| Balanced card heights and margins | Implemented | Stable aspect ratios and consistent title rows for both discovery carousels. |
| Smooth page entry | Implemented | Brief non-blocking transform/opacity entry; content remains visible if script or animation fails. |
| Responsive button press effects | Implemented | Buttons and shortcuts use short transform/brightness feedback. |
| Subtle game-card tap scaling | Implemented | Hardware-accelerated short transform with no delayed navigation. |
| Smooth horizontal carousel movement | Implemented | Native overflow and snap behavior remain; programmatic moves use smooth scrolling. |
| Lightweight reward animation preserved | Implemented | Existing finite Daily Gift animation remains unchanged and preference-aware. |
| Natural image loading transition | Implemented | Existing reserved aspect ratios plus decode-driven opacity; images remain visible without script. |
| Subtle selected navigation animation | Implemented | One finite icon settle and active cyan indicator. |
| Smooth Coin balance updates | Implemented | Mutation-driven finite balance bump; wallet remains authoritative. |
| Haptic feedback where supported | Implemented | Touch feedback uses the existing haptics preference and optional Vibration API only. |
| Reduced-motion accessibility | Implemented | System and in-app reduced-motion settings remove entry, nav, card and reward motion. |
| No flashing, blocking or forced waits | Implemented | No flashing keyframes, navigation delay, modal or infinite bounce. |
| Six primary navigation destinations preserved | Verified | Home, Games, World, Missions, Rewards and Profile remain unchanged. |
| Premium active tab and icon consistency | Implemented | Existing SVG sprite receives consistent sizing, selected surface and indicator. |
| Bottom navigation safe-area handling | Implemented | Existing safe-area inset is preserved with refined depth and touch spacing. |
| Navigation does not cover important Home content | Implemented | First-viewport Daily Gift ends above the navigation at 390×844; existing bottom clearance remains. |
| Compact Shop, Ranks and Chat row | Implemented | Three equal shortcuts share one compact row and preserve existing destinations/actions. |
| Reusable colors, spacing, radii, shadows and animation tokens | Implemented | Phase 6 variables are centralized in `home-phase-6.css`; navigation uses shared platform styling. |
| Backward-compatible shared navigation | Implemented | Markup, destinations and active-page detection remain unchanged. |
| Lazy-load offscreen game art | Verified | Existing discovery renderer retains lazy loading; primary hero stays eager/high priority. |
| Stable layout while images load | Implemented | Reserved card and hero aspect/height prevents late structural movement. |
| No heavy visual library | Verified | Phase 6 adds CSS, small vanilla JavaScript and three SVGs only. |
| Hardware-accelerated motion | Implemented | Motion is limited to opacity/transform and removed for reduced motion. |
| Root and native `www` mirror consistency | Implemented | Exact Home, CSS, JS, SVG and service-worker mirrors are generated together. |
| Public offline cache registration | Implemented | Versioned CSS/JS and SVGs are registered without changing fetch behavior. |
| 320–430 px phone portrait layouts | Verified | Focused mobile WebKit exercised 320×568, 390×844 and 430×932 with exact width and touch-target assertions. |
| Phone landscape, tablet and desktop layouts | Verified | Focused mobile WebKit exercised 844×390, 768×1024 and 1280×800 layout geometry; hosted CI remains responsible for the separate Chromium engine gate. |
| No horizontal overflow or unwanted zoom | Verified | Every focused viewport kept document width at or below the viewport; the Home viewport remains non-scalable only through the existing app policy. |
| Guest experience screenshot and inspection | Verified | Full guest capture was inspected for hierarchy, clipping, artwork quality, gift state and navigation clearance. |
| Signed-in fixture screenshot and inspection | Verified | `DREAMER` and the formatted 12,345 authoritative balance were inspected in the full and header captures; real production account remains separate. |
| Header, Continue, Quick, Adventure, Gift, shortcuts and nav captures | Verified | Each requested surface has a separate mobile WebKit image and was visually inspected after the final CSS pass. |
| Short scroll, carousel and navigation demonstration | Verified | Mobile WebKit recording covers vertical scrolling, a Quick Games carousel move and the existing Chat interaction. |
| Before/after performance comparison | Verified | Seven-run median report records FCP −15 ms, DOMContentLoaded +19 ms, load +35 ms, five lightweight requests and 25,887 raw added bytes. |
| Existing gameplay, difficulty and economy untouched | Implemented | Phase 6 changed no game, reward or commerce logic. |
| Accounts, balances, progression and leaderboards untouched | Implemented | No data model, backend, cloud or leaderboard change. |
| Ads, memberships and purchases untouched | Implemented | No ad placement, entitlement, product or payment change. |
| Authentication, database and anti-cheat untouched | Implemented | No security, auth, SQL, worker or validation change. |
| World room behavior untouched | Implemented | No World files or room logic changed. |
| Studio, admin and Realms remain publicly excluded | Implemented | Existing native/public exclusions are preserved; production verification remains pending. |
| Exact-head applicable CI and protected merge | Pending | Await final implementation head and trusted GitHub checks. |
| Main QA, exact Pages deployment and live WebKit | Pending | Required after protected merge. |
| Physical iPhone Safari and native app acceptance | Pending | Requires independent real-device evidence; does not block truthful web completion status. |
| Phase 7 | Pending | Requires separate concrete authorization after Phase 6 completion. |
