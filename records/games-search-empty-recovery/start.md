# Atomic claim — games-search-empty-recovery

- Task ID: `games-search-empty-recovery`
- Approval origin: Justin's December 4 standing Earnly Arcade improvement authorization.
- Claimed: 2026-12-05.
- Repository: `lsddreamming/earnly-arcade`.
- Base: `main` at `80a9a2024020a04e889fc4435e4719bf4b523197`.
- Deterministic branch: `automation/queue-games-search-empty-recovery`.
- Existing matching branch: none.
- Existing matching PR: none.
- Existing configured queue PR: none.

## Trusted selection evidence

A public unauthenticated guest inspection of `https://earnlyarcade.com/games.html` entered a query with no matching game. The live catalog reported “0 games found,” disabled Pick for me, and showed only “No games found — Try another search or category.” It offered no clear-search recovery control, so phone and keyboard players must manually edit or erase the field before the catalog becomes usable again.

Current `main` reproduces that behavior in the inline catalog renderer. Open same-repository PRs and their changed paths were checked first. Stale unconfigured PRs #13 and #471 also list `games.html`; this task will not reuse their branches, alter their unrelated Star Defender or Spuddy Defense scope, or treat them as merge candidates. Studio drafts #563 and #567 remain separate and hidden.

## Specific bounded brief

Improve only the generic no-result state caused by a non-empty search on the public Games screen:

1. When a search query has zero matches, retain the current no-results explanation and add one clearly named, keyboard-accessible “Clear search” recovery control.
2. Activating the control clears the query without navigation or reload and restores the unfiltered All games catalog, result count, enabled Pick for me control, and discovery-control state.
3. Return focus predictably to the search field so keyboard and screen-reader users can immediately enter a new query.
4. Keep the Favorites-specific empty guidance and its Fresh picks recovery unchanged.
5. Keep category-only empty states generic and do not show the search-clearing control when the query is empty.
6. Keep root and `www/` mirrors identical and bump only the existing web cache version needed to release updated assets.
7. Preserve catalog destinations, full-card taps, explicit Play links, favorite storage, rotation, play limits, rewards, ads, accounts, gameplay, security, native release configuration, and the public exclusions for Earnly Studio and Earnly Realms.

## Acceptance criteria

- A no-match search shows the existing no-results title/guidance plus a visible “Clear search” button.
- The button is reachable and named for keyboard and assistive-technology users.
- Activating it empties the input, leaves the active filter at All games, restores the full count/cards and enabled Pick for me control without reload, and focuses the search field.
- Empty Favorites keeps only its existing Favorites guidance/action; a category-only empty state keeps the generic copy and does not show Clear search.
- Search results with one or more matches and ordinary All/Fresh picks browsing are unchanged.
- Root and `www/` behavior and assets match.
- 320–440 px mobile WebKit and desktop Chromium layouts remain usable.
- Every applicable exact-head PR workflow/job and branch rule passes before normal expected-head merge, followed by exact main QA, Pages publication, both public hosts/root and `www/` smoke checks, and post-deployment mobile WebKit.

## Allowed operations and gates

Allowed: scoped implementation, tests, commits, same-repository PR, bounded recovery within the control file, normal protected merge, existing Pages deployment, and live read-only verification.

Not allowed: spending, paid generation, secrets, customer-data mutation, economy/reward changes, ad or purchase changes, security/review bypass, native submission, or public Studio/Realms access.

Physical iPhone and authenticated production-account observations may be recorded separately but do not replace required automated and published WebKit evidence.

## Exact next action

Create `automation/queue-games-search-empty-recovery` from the recorded base, add the matching queue row to `docs/development-continuation.md`, implement only this brief with root/`www` parity and focused tests, run local verification, then open the configured same-repository PR and wait for exact-head checks.
