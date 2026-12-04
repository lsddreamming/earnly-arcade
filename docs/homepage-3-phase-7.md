# Earnly Arcade Homepage 3.0 · Phase 7 audit

Phase 7 began on December 4, 2026 from main `5e95fb5d0c774ff91d3861b3cedb86b236352db3`. Justin authorized the full audit, scoped corrections, tests, protected merge and existing web deployment after confirming the released web features had been checked and were good. Native release submission remains excluded.

## Prompt and evidence availability

| Phase | Original prompt availability | Audit source |
| --- | --- | --- |
| 1 | Complete | Original prompt, persistent checklist, PR #575, source, tests and production record |
| 2 | Partial | Surviving prompt text, persistent checklist, PR #578, source, tests and production record; the unavailable wording is not assumed complete |
| 3 | Complete | Original prompt, PR #579 and correction PR #582, source, tests and production record |
| 4 | Complete | Original prompt, PR #580 and correction PR #582, full catalog source, tests and production record |
| 5 | Complete | Original prompt, PR #583, reward UI and server-contract tests, production record |
| 6 | Complete | Original prompt, PR #584, captures, interaction recording, performance report and production record |

The [persistent master checklist](homepage-3-phase-1.md) now contains all 271 individually tracked requirements with the original phase, status, relevant source, supporting evidence, PR reference and production status.

## Current checklist totals

“Verified completion” is the number of **Verified** rows divided by that phase’s total. Partially implemented and externally blocked rows are not counted as complete.

| Phase | Total | Verified | Partially implemented | Pending | Blocked | Verified completion |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 34 | 32 | 2 | 0 | 0 | 94.1% |
| 2 | 38 | 35 | 1 | 0 | 2 | 92.1% |
| 3 | 58 | 51 | 4 | 0 | 3 | 87.9% |
| 4 | 28 | 21 | 4 | 0 | 3 | 75.0% |
| 5 | 46 | 40 | 5 | 0 | 1 | 87.0% |
| 6 | 67 | 66 | 0 | 0 | 1 | 98.5% |
| **Total** | **271** | **245** | **16** | **0** | **10** | **90.4%** |

The incomplete rows are explicit acceptance boundaries rather than hidden work: physical iPhone/native interaction, authenticated production-account-only state, live rewarded-ad fill, and one unavailable/non-public game requirement. They remain separate from verified guest, fixture, simulator and browser evidence.

## Findings and corrections

| Finding | Classification | Correction | Evidence | Production state |
| --- | --- | --- | --- | --- |
| Spuddy Evolution used a square-art exception with `object-fit: contain`, background padding and visible letterboxing inside its premium landscape discovery card. | Implemented but visually insufficient | Use the existing high-quality cover as a full-bleed crop with a controlled focal point; bump the Home stylesheet URL and public cache. | [Corrected full Home](previews/homepage-3-phase-7/01-corrected-full.png), [viewport](previews/homepage-3-phase-7/02-corrected-viewport.png), [card detail](previews/homepage-3-phase-7/03-spuddy-evolution-crop.png), automated mobile WebKit geometry assertions | Awaiting Phase 7 protected merge and exact Pages verification |
| `www/profile.html` loaded `coin-discovery.css`, but the native/public mirror did not contain that file. | Overlooked mirror defect | Add the exact root stylesheet to `www/`, register it in both service-worker caches and enforce root/`www` byte parity. | HTTP 200 and exact-byte parity assertions in `tests/home-phase-7.spec.js` | Awaiting Phase 7 protected merge and exact Pages verification |
| The persistent tables lacked explicit source, PR and production columns and retained stale pre-merge statuses. | Checklist reconciliation gap | Convert every one of the 271 original rows to the Phase 7 master format and preserve blocked acceptance boundaries. | Row-count and status audit plus prior release journals | Checklist correction is in the Phase 7 PR |
| The complete original Phase 2 prompt could not be located. | Evidence limitation | Record the limitation and use only surviving prompt text, checked-in requirements, source, tests and PR evidence. | This report and the master-checklist audit note | Not treated as an implementation failure or silently assumed complete |
| Open PR #429 changes the Home page from a November 5 base and is currently non-mergeable. | Coordination risk | Do not modify or supersede that branch. Keep Phase 7 corrections narrowly scoped; #429 must be refreshed independently before any future merge. | GitHub PR metadata and changed-file inspection | No write made to PR #429 |

## Functional and navigation audit

The December 4 live guest audit verified the production Phase 6 baseline at `https://earnlyarcade.com`: official branding, guest avatar, zero-balance display, Featured Game fallback, Quick Games, Big Adventure Games, Daily Gift, Shop, Ranks, Chat, legal links and all six primary destinations were present without horizontal overflow or broken decoded images. Studio and Realms were absent. The only browser-console error belonged to the inspection browser extension, not the site.

The focused mobile WebKit regression suite covers Home, Games, World, Missions, Rewards and Profile navigation; Continue Playing history, aliases, progress and launches; public discovery rotation and all catalog artwork; daily reward success, failure, reset, duplicate prevention and cross-tab claim IDs; responsive density; reduced-motion behavior; and root/`www` parity. The combined focused run passed **86/86**. The final Phase 7 crop, cache, asset-presence, checklist and exact-mirror suite separately passed **6/6** on both root and `www`.

The [Phase 7 interaction recording](previews/homepage-3-phase-7/04-phase-7-interaction.webm) demonstrates the corrected rendered Home, carousel movement, vertical scrolling and existing Chat interaction in mobile WebKit.

## First-time and returning-player audit

| State | Evidence | Result |
| --- | --- | --- |
| Fresh guest | Live production guest session plus empty-history WebKit fixture | Branding and game art identify the arcade immediately; a Featured Game is playable without registration; discovery, Coins, Rewards and Profile are reachable from the first screen/navigation. |
| Returning guest | Multi-game local-history fixture | Latest game leads Continue Playing, duplicates collapse, up to five entries render, supported records appear and the correct game URLs launch. |
| Signed-in fixture | Existing profile, equipped Spud, long username, 12,345 balance, saved progress and daily-reward fixtures | Header, wallet events, progress copy, gift states and responsive layout remain synchronized. |
| Real production account | Requires personal authentication | Kept separate and blocked; no customer balance, progress or account data was modified. |

## Device compatibility

| Environment | Status | Evidence |
| --- | --- | --- |
| 320×568 small phone portrait | Verified | Mobile WebKit density and overflow checks |
| 390×844 standard phone portrait | Verified | Mobile WebKit functional suite and Phase 7 visual captures |
| 430×932 large phone portrait | Verified | Mobile WebKit density and overflow checks |
| 844×390 phone landscape | Verified | Mobile WebKit layout geometry |
| 768×1024 tablet | Verified | Mobile WebKit layout geometry |
| 1280×800 desktop layout | Verified in WebKit; exact-head Chromium pending | Layout geometry passed; hosted Phase 7 Chromium remains a required PR gate because the local Chromium binary is unavailable in this workspace |
| Native iOS simulator | Pending exact-head gate | Required hosted workflow; not represented as physical-device evidence |
| Physical iPhone Safari/native app | Blocked | No physical device was available; no claim of device testing is made |

Across verified viewports there was no horizontal document overflow, clipped primary text, inaccessible navigation or content-obscuring layout regression. Safe-area and reduced-motion rules remain in the existing code paths.

## Performance and scrolling comparison

The original Phase 1 full Home capture is 2,005 px high and the corrected Phase 7 Home is 1,301 px high. Using the equivalent 844 px phone viewport, scrollable distance falls from 1,161 px to 457 px: a **60.6% reduction**, meeting the original approximate 50–60% scrolling goal at the upper edge while retaining the later-phase discovery, gift and shortcut requirements.

Phase 6’s seven-run cold mobile WebKit comparison remains the authoritative redesign performance baseline: median first contentful paint improved by 15 ms, DOMContentLoaded increased by 19 ms and load increased by 35 ms. Phase 7 adds no Home image or script request. The Home stylesheet is two bytes smaller, the document changes by one byte for versioning and the service worker adds 51 raw bytes. The missing 771-byte stylesheet is added only to the `www` Profile mirror. No heavy dependency, new remote library or looping animation was introduced.

## Security and regression boundary

Phase 7 changes presentation, mirror completeness, cache registration, tests and documentation only. It does not change authentication, accounts, unified usernames, the wallet ledger, earning limits, reward amounts, cooldowns, anti-abuse identifiers, game saves, XP, missions, achievements, streaks, leaderboards, ads, memberships, purchases, World behavior, database rules, secrets, branch protection or native release configuration.

The daily-gift regression tests specifically verify server-receipt-first wallet updates, rapid repeated taps, failed requests, deterministic claim IDs across tabs, lost-receipt reconciliation and automatic reset rechecks. No assertion, security boundary or economy rule was weakened.

## Release gate

The audit branch is `automation/queue-homepage-3-phase-7`. Completion requires final exact-head applicable CI, native simulator, normal protected merge, main QA, exact Pages publication, live root and `www` asset verification, service-worker freshness and post-deployment mobile WebKit. Until those steps pass, the two code corrections above remain **not production verified**. No native/App Store release is authorized or planned.
