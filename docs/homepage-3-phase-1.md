# Earnly Arcade Homepage 3.0 · Phase 1

**Scope** Homepage content organization and the destinations needed to preserve access. Phase 2 remains pending separate authorization and scope.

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
| All required checks on final PR head | Pending | Require the repository's full applicable GitHub Actions and branch-rule checks. |
| Merge after checks | Pending | Use the protected GitHub PR merge on the verified head. |
| Pages deploy and public smoke | Pending | Confirm main QA and Pages publication for the merge or a confirmed descendant. Check Home, Games, Missions, Rewards, Profile, legacy routes, and release exclusions. |
| Phase 2 handoff | Pending | Start through the existing coordination system only after Phase 1 is live and Justin approves concrete Phase 2 work. |

## Mobile evidence

The Home pair uses the same player state and featured games on the baseline commit and Phase 1.

- [Home before](previews/homepage-3-phase-1/01-home-before.webp)
- [Home after](previews/homepage-3-phase-1/02-home-after.webp)
- [Missions after](previews/homepage-3-phase-1/03-missions-after.webp)
- [Rewards after](previews/homepage-3-phase-1/04-rewards-after.webp)
- [Profile after](previews/homepage-3-phase-1/05-profile-after.webp)

After merge, use the existing continuation journal on `automation/development-state` for exact-head CI, merge, deploy, and completion evidence under `records/homepage-3-phase-1/`. Use its verified completion record to reconcile pending release rows.
