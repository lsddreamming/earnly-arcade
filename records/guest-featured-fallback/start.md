# Guest Featured Game fallback

Status: claimed
Claimed: 2026-12-04
Approval origin: Justin's December 4 standing Earnly Arcade improvement authorization
Base commit: `0c93d1b67e04fa541e87e1ea28a76cff60a8eddb`
Branch: `automation/queue-guest-featured-fallback`

## Player benefit

A new guest with no play history currently sees a Continue Playing card, which implies activity that does not exist. Labeling that rotating fallback as Featured Game makes the recommendation honest and easier to understand while preserving the same playable discovery path.

## Scope

Change only the no-history homepage fallback identity from Continue Playing to Featured Game. Preserve returning-player recent history order and limits, the existing fair fallback rotation, artwork, launch targets, root/www parity, accessibility, service-worker behavior, gameplay, accounts, economy, rewards, ads, security controls, and Studio/Realms exclusions.

## Acceptance criteria

- A clean guest fixture with no local play history displays Featured Game for the fallback card.
- Returning fixtures with recorded history continue to display Continue Playing in recent order.
- The fallback swipe and click targets continue to launch the selected game.
- Root and www mirrors remain byte-consistent for changed public assets.
- Focused regression coverage proves both no-history and returning-player behavior.
- Every applicable workflow and required job passes on the final PR head.
- The protected merge, main QA, Pages publication, live public hosts, and post-deployment mobile WebKit verification succeed.

## Dependencies and allowed operations

Use the current main implementation and existing test patterns. Allowed operations are scoped public web code, mirrored files, targeted tests, cache registration when the changed asset is already cached, commits, same-repository PR creation, bounded CI recovery, protected merge, and existing Pages deployment.

## Gates

No native release, live account mutation, reward or economy change, ad or purchase change, secret change, branch-rule change, Studio or Realms exposure, paid generation, or spending. Signed-in production accounts and physical iPhone testing remain separate if required.

Next action: create the deterministic branch from `0c93d1b67e04fa541e87e1ea28a76cff60a8eddb`, inspect repository instructions and the home fallback implementation, implement the smallest scoped correction, run focused tests, and open the same-repository PR.
