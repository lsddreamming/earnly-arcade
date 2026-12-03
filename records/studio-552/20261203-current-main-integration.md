# Current-main private Studio integration — 2026-12-03

Status: local-only private QA checkpoint. No PR branch, deployment, provider, account, billing, ad, purchase, or production data was changed.

## Inputs

- Trusted main: `95118cdae2014f71d3be9ac854a2c463a06c06e7`.
- Draft #563 exact unchanged head: `4b89fbac4d7d3c3ae9b1ba199562e82c5c2168c5`.
- Draft #567 exact unchanged head: `7bade4e0cad4ce21d8e791104d466804c98ef3e0`.
- #573 remains merged once at `29228015655084e383d463055d965ef910514925`; no re-merge was attempted.
- #570 and #571 remain merged. No work was duplicated on their remote branches.
- Local branch `local/studio-private-current`, tip `b0c59a9d1af3550b9a122c6e45ac71c01e205811`.
- Exact #563 and #567 diffs applied cleanly over current main. The local linked-Library PostgreSQL races, retention/revocation, page-restore, local-expiry, foreground owner recheck, and reward-callback VM binding are included.

## Repository controls

- Effective ruleset `Protect main` (ID 28564909) is active for `refs/heads/main`.
- It blocks deletion and non-fast-forward updates, requires a pull request, strict current-base status checks, and the five repository checks: simulation/contracts, desktop Chromium, and all three mobile WebKit shards. There are no bypass actors.
- Both Studio PRs remain draft and behind current main, so neither is merge-ready. No readiness, review, branch, or merge mutation was made.
- Current trusted main Studio workflow path filters cover the Studio UI, Studio test scripts, relevant functions and migrations, so the integrated paths remain applicable to Studio contracts and browser jobs if proposed remotely.

## Local verification

- 24/24 phone-sized browser fixtures passed: 12 phone Chromium and 12 emulated mobile WebKit.
- All 14 Studio workflow contract commands passed, including the #563 guest policy/RPC/leaderboard/legacy-account checks and the #567 link/owner/private-Library checks.
- The reward callback suite initially exposed the known missing VM binding after combining #567; the test-only loader now injects the actual `guestAccountLinkAvailable` import and the complete Studio suite passes.
- Isolated PostgreSQL 17.12 passed eight-request same-destination and competing-destination link races with one winner, no accounting/job changes, consent cutoff, retained-image filtering, session revocation, and destination deletion.
- Native environment/release checks passed all four cases, including exclusion of Studio and Realms from public release copies.
- Root and `www` Studio source mirrors are byte-identical.

Test classes: local fixtures, phone Chromium, emulated mobile WebKit, and isolated local PostgreSQL only. No hosted auth, live provider, real ad, spend, physical device, App Store, or production mutation was tested.

## Public release hold

- Main QA run 47186391658 passed for current main `95118cdae2014f71d3be9ac854a2c463a06c06e7`.
- Pages run 47193734677 failed before publication because the separately owned Metal Mayhem push run 47186391590 was cancelled. No Studio retry or deployment was attempted.
- Live Home and Games at root and `/www` on both hostnames still match the last successful published predecessor `319637bafcc90a2ffe8386a3945261abe05d0340` byte-for-byte and contain no Studio or Realms navigation. One redirected `www` Home read returned a transient 503; one bounded repeat returned 200 and exact bytes.
- All eight Studio and Studio-admin URLs at root and `/www` on both hostnames finish at HTTP 404. The `www` hostname redirects to the apex before the final 404.
- Studio remains private. Fresh explicit approval is still required before public access or App Store distribution.

## Next

Continue private issue #552 work from this checkpoint. Keep #563 and #567 draft until hosted signed-in compatibility and normal review are available. Do not merge #573, #570, or #571 again. Leave the unrelated Homepage/Metal Mayhem publication recovery with its existing coordinator.
