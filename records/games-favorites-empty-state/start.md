# Atomic claim — games-favorites-empty-state

- Task ID: `games-favorites-empty-state`
- Approval origin: Justin's December 4 standing Earnly Arcade improvement authorization.
- Claimed: 2026-12-04.
- Repository: `lsddreamming/earnly-arcade`.
- Base: `main` at `03aadd027f3426ba3db35ceb880b01f75d82483d`.
- Deterministic branch: `automation/queue-games-favorites-empty-state`.
- Existing matching branch: none.
- Existing matching PR: none.
- Existing configured queue PR: none.

## Trusted selection evidence

A live public guest inspection of `https://earnlyarcade.com/games.html` selected Favorites with no saved favorites. The page reported “0 games found,” disabled Pick for me, and showed only the generic “Try another search or category” empty state. It did not explain how to add a favorite or provide a direct recovery control. A clean local mobile WebKit fixture on the exact main tree confirmed the no-history baseline and root source behavior.

Open same-repository PRs and their changed paths were checked first. Stale unconfigured PRs #13 and #471 also list `games.html`; this task will not reuse their branches, modify their unrelated Star Defender or Spuddy Defense scope, or treat them as merge candidates. Studio drafts #563 and #567 remain separate and hidden.

## Specific bounded brief

Improve only the empty Favorites state on the public Games screen:

1. When the active filter is Favorites and zero games are saved, explain that the player can tap a star on any game to save it here.
2. Provide one clear recovery control that returns to Fresh picks without navigation or reload.
3. Restore the Fresh picks filter state, focus, result count, enabled Pick for me control, and current rotating starter cards when that recovery control is used.
4. Keep generic no-result messaging for searches and every non-Favorites category unchanged.
5. Keep root and `www/` mirrors identical and bump only the existing web cache version needed to release the updated assets.
6. Preserve catalog destinations, full-card taps, explicit Play links, favorite storage, rotation, play limits, rewards, ads, accounts, gameplay, security, native release configuration, and the public exclusions for Earnly Studio and Earnly Realms.

## Acceptance criteria

- A clean guest selecting Favorites sees the specific guidance and a keyboard-accessible recovery control.
- The control returns to Fresh picks, updates `aria-pressed`, focuses Fresh picks, restores the starter count/cards, and enables Pick for me.
- A Favorites view containing saved games still renders the saved cards and no empty guidance.
- A search with no matches and an empty non-Favorites category retain the current generic message and do not show the Favorites recovery control.
- Root and `www/` behavior and assets match.
- Focus order and screen-reader names are explicit; 320–440 px mobile WebKit and desktop Chromium layouts remain usable.
- Every applicable exact-head PR workflow/job and branch rule passes before normal expected-head merge, followed by exact main QA, Pages publication, both public hosts/root and `www/` smoke checks, and post-deployment mobile WebKit.

## Allowed operations and gates

Allowed: scoped implementation, tests, commits, same-repository PR, bounded recovery within the control file, normal protected merge, existing Pages deployment, and live read-only verification.

Not allowed: spending, paid generation, secrets, customer-data mutation, economy/reward changes, ad or purchase changes, security/review bypass, native submission, or public Studio/Realms access.

Physical iPhone and authenticated production-account observations may be recorded separately but do not replace required automated and published WebKit evidence.

## Exact next action

Create `automation/queue-games-favorites-empty-state` from the recorded base, add the matching queue row to `docs/development-continuation.md`, implement only this brief with root/`www` parity and focused tests, run local verification, then open the configured same-repository PR and wait for exact-head checks.
