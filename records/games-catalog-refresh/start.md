# Games catalog refresh

Status: claimed for implementation on 2026-12-04.
Authorization: Justin's December 4 request to update the entire pictured Games screen and standing ordinary web improvement authorization.
Branch: `automation/queue-games-catalog-refresh`; base `bc07af0a041fe4635b4801212c93e5684892588a`.
Dependency: PR #588 is complete and deployed. Open PRs #13 and #471 share catalog paths but are older separate changes. Keep this change scoped; compare overlapping hunks before integration.

Brief: refresh the Games page on the web and its native web mirror. Clean up header, Quick Play and Big Adventures, search, categories, recents, results header, card styling and Games-tab appearance. Live guest WebKit at 390px found the category scroller exposes only 364px of 751px and confirmed Search can find Neon Maze. The owner screenshot shows Chat over a card and repeated card copy.

Acceptance: retain all destinations, current catalog, selection, rotation, recents, Favorites, Play and disclosures. Keep common filters visible and give the remaining categories an explicit disclosure with keyboard support. Move the existing Chat launcher into the Games header so it cannot cover Play. Show identical card descriptions only once. Keep artwork and text separate, preserve clear focus, and keep a complete Play control in the first small-phone viewport. Verify 320, 390 and 440px phone layouts, desktop, root/www parity, automation checks, normal protected merge, Pages and post-deploy mobile WebKit. Preserve Studio and Realms exclusions and existing game/account/economy rules. No native release or production device changes.

Next action: implement and test the scoped refresh on the deterministic branch. Then open the same-repository PR and await all applicable checks for its exact head under the checked-in control file.
