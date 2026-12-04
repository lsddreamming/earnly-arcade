# Guest Featured Game fallback

Task ID: `guest-featured-fallback`
Authorization: Justin's December 4 standing Earnly Arcade improvement authorization
Deterministic branch: `automation/queue-guest-featured-fallback`

## Live inspection evidence

On December 4, 2026, a fresh public guest session at https://earnlyarcade.com/ showed:

- guest welcome state and zero Arcade Coins;
- a hero labeled **Continue Playing** with Spiral Drop even though the session had no recorded play history;
- the hero link successfully opened https://earnlyarcade.com/mini.html?game=spiralDrop.

The fallback works as a discovery surface, but the label implies prior activity that did not occur. This is a first-time-player clarity issue, not a request to change game selection or gameplay.

## Scope

- In the no-history path only, present the rotating fallback as **Featured Game** with an honest featured-play call to action.
- Keep returning-player Continue Playing behavior, most-recent ordering, five-item limit, saved-progress and personal-best reads unchanged.
- Keep the existing fallback game rotation, artwork, link, swipe/click safeguards and public catalog eligibility unchanged.
- Keep root and `www` native mirrors synchronized and update cache registration only if the changed asset requires it.
- Add focused regression coverage for guest/no-history and returning/history fixtures.

## Acceptance criteria

1. A clean guest/no-history fixture visibly identifies the hero as Featured Game and does not claim the player is continuing.
2. The fallback card launches the same selected public game correctly.
3. A returning fixture still identifies the section as Continue Playing and preserves recent order, deduplication and limits.
4. Accessible names and readable text match the displayed state.
5. Root/`www` parity and relevant service-worker registrations remain correct.
6. Studio and Realms remain absent from public navigation and discovery.
7. Every workflow applicable to the final changed paths, required rule, review and exact-head job passes; merge uses normal protections.
8. Main QA, authoritative Pages publication and post-deployment WebKit/live guest verification pass before completion.

## Exclusions

No gameplay, rewards, coin amounts, account data, advertisements, purchases, server validation, live player data, security controls, secrets, native release or hidden-product exposure.
