# Atomic claim — games-filter-status-reset

- Task ID: `games-filter-status-reset`
- Approval origin: Justin's standing Earnly Arcade improvement authorization.
- Claimed: 2026-12-05.
- Repository: `lsddreamming/earnly-arcade`.
- Base: `main` at `e209c143d7994a56e716a65e71fdd820ea986211`.
- Deterministic branch: `automation/queue-games-filter-status-reset`.
- Existing matching branch: none.
- Existing matching PR: none.
- Existing configured queue PR: none.

## Trusted selection evidence

A public unauthenticated guest inspection of `https://earnlyarcade.com/games.html` selected the advanced Quick category, reducing the catalog to six games, then collapsed the advanced panel. The live control returned to the unqualified label “Filters” with no textual or accessible indication that an advanced category remained active and no direct reset action; its subtle color treatment is not announced and does not identify what remains applied. Players can therefore mistake the narrowed catalog for the full library and must reopen the panel and infer that pressing the selected category again is the way to clear it.

Current `main` confirms that the toggle label and accessible name remain static while the active advanced category lives only inside the hidden panel. Open same-repository PRs and changed paths were checked first. Stale draft PR #471 also lists `games.html`, but its patch only adds the separate Spuddy Defense catalog entry and is not configured automation work; this task will not reuse its branch or alter that game scope. Studio drafts remain separate and hidden.

## Specific bounded brief

Improve only advanced-category status and reset on the public Games screen:

1. When one of New, Action, Quick, Classic, Strategy, or Brain is active, make the collapsed Filters control visibly and accessibly identify one active filter.
2. Add one keyboard-accessible “Clear filters” control inside the advanced panel when an advanced category is active.
3. Activating Clear filters restores All games without navigation or reload, updates the count/cards and Pick for me pool, removes the active indicator, and returns focus predictably to the Filters control.
4. Hide the reset control when no advanced category is active.
5. Keep search, Fresh picks, Favorites, Quick Play, Big Adventures, category matching, empty-state recovery, and selection exclusivity unchanged.
6. Keep root and `www/` mirrors identical and bump only the existing web cache version needed to release updated assets.
7. Preserve catalog destinations, full-card taps, explicit Play links, favorite storage, rotation, play limits, rewards, ads, accounts, gameplay, security, native release configuration, and the public exclusions for Earnly Studio and Earnly Realms.

## Acceptance criteria

- Selecting an advanced category changes the Filters control to communicate one active filter visually and in its accessible name, including while the panel is collapsed.
- Reopening the panel exposes a visible, named Clear filters control.
- Clear filters is keyboard reachable; activation restores All games, the full count/cards and Pick for me pool without reload, removes the indicator/reset, and focuses Filters.
- No reset is shown for All games, Fresh picks, Favorites, Quick Play, Big Adventures, or search-only state.
- Existing filter selection, search and empty-state behaviors remain unchanged.
- Root and `www/` behavior and assets match.
- 320–440 px mobile WebKit and desktop Chromium layouts remain usable.
- Every applicable exact-head PR workflow/job and branch rule passes before normal expected-head merge, followed by exact main QA, Pages publication, both public hosts/root and `www/` smoke checks, and post-deployment mobile WebKit.

## Allowed operations and gates

Allowed: scoped implementation, tests, commits, same-repository PR, bounded recovery within the control file, normal protected merge, existing Pages deployment, and live read-only verification.

Not allowed: spending, paid generation, secrets, customer-data mutation, economy/reward changes, ad or purchase changes, security/review bypass, native submission, or public Studio/Realms access.

## Exact next action

Create `automation/queue-games-filter-status-reset` from the recorded base, add the matching queue row to `docs/development-continuation.md`, implement only this brief with root/`www` parity and focused tests, run local verification, then open the configured same-repository PR and wait for exact-head checks.
