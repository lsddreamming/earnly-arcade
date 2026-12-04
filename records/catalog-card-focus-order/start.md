# Start: catalog-card-focus-order

Status: claimed
Claimed: 2026-12-04
Authorization: Justin's December 4 standing Earnly Arcade improvement authorization
Task ID: `catalog-card-focus-order`
Branch: `automation/queue-catalog-card-focus-order`
Base: `main` at `93cd977fb10a06e8df8c29fd71855163f246830c`

Live evidence:
- On https://earnlyarcade.com/games.html, each playable game card is a `section role="link" tabindex="0"` containing both a Favorite button and a separate Play link.
- The live DOM therefore exposes three focus stops per playable card: an outer “Play [game]” link role, Favorite, then another “Play [game]” link.
- The duplicate link role lengthens keyboard navigation and repeats the same action to screen-reader users.

Bounded scope:
- Keep the card surface pointer/touch navigation.
- Remove the redundant outer keyboard/link semantics from playable cards.
- Keep Favorite and the explicit Play control as the only focusable controls.
- Preserve all game destinations, filters, favorites, play limits, rewards, accounts, ads, economy, gameplay, root/www parity, and Studio/Realms exclusions.
- Add focused regression coverage and register this queue entry in the control file.

Acceptance criteria:
1. A playable catalog card remains a semantic section and has no outer `role="link"` or `tabindex`.
2. Favorite and explicit Play remain independently focusable with accurate accessible names.
3. Clicking/tapping non-control card space still launches the correct game.
4. Favorite does not launch the game; explicit Play still does.
5. Unavailable/ad-gated cards keep their existing button behavior.
6. Root and `www/` catalog implementations match.
7. Every applicable exact-head workflow/job and normal branch protection passes before merge, followed by main QA, exact Pages publication, live catalog verification, and post-deployment mobile WebKit.

Next action: create the deterministic branch from the recorded base, verify current overlaps once more, implement the two mirrored catalog changes plus focused tests and queue row, run available validation, and open one same-repository PR.
