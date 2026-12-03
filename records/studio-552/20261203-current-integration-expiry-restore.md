# Restore linked-image retention expiry in the current integration — 2026-12-03

Status: local-only private issue #552 checkpoint. No pull-request branch, public Studio route, deployment, provider, account, ad, billing, purchase, or production data was changed.

## Coordination

- Trusted main remains `95118cdae2014f71d3be9ac854a2c463a06c06e7`.
- Draft #563 remains open at exact head `4b89fbac4d7d3c3ae9b1ba199562e82c5c2168c5`.
- Draft #567 remains open at exact head `7bade4e0cad4ce21d8e791104d466804c98ef3e0`.
- #573 remains merged once as `29228015655084e383d463055d965ef910514925`. No merge was attempted.
- #570 and #571 remain merged and were not touched.
- Effective main ruleset 28564909 remains active with a pull-request requirement, strict current-base checks, five required repository checks, and no bypass actors.
- Local branch `local/studio-private-current` now ends at `a1365f1`.

## Restored behavior

The current-main consolidation had retained the server-provided linked-image deadline copy but had not carried forward the local removal timer previously verified under issue #552. A browser fixture reproduced that a linked guest card stayed visible after its `expires_at` deadline.

The source and packaged Studio scripts now:

- clear the prior retention timer on every linked-Library render;
- schedule the nearest server-provided deadline;
- remove only expired cards when the timer fires;
- keep other unexpired cards visible;
- safely reschedule deadlines longer than the browser timer maximum; and
- clear the timer and cards through the existing owner/account-change render path.

## Verification

- The regression failed before the patch with the expired card still present.
- Targeted phone Chromium and emulated mobile WebKit passed after the patch.
- All 24 current integrated phone browser cases passed across both engines.
- Guest-link owner/finance contracts, the private-Library contract, and all four native environment/release exclusions passed.
- Root and `www` Studio scripts are byte-identical.
- Tests were local fixtures and emulated browsers only. No hosted authentication, physical device, provider, real ad, spend, or production mutation was tested.

## Public release state

- Main QA run 47186391658 passed for `95118cdae2014f71d3be9ac854a2c463a06c06e7`.
- Metal Mayhem run 47186391590 succeeded on its one bounded retry.
- Pages run 47193734677 attempt 2 succeeded. Job 144595910992 published and job 144596233227 verified the published catalog on mobile WebKit.
- Home and Games at root and `/www` on both public hostnames match `95118cdae2014f71d3be9ac854a2c463a06c06e7` byte-for-byte and contain no Studio or Realms navigation.
- All eight Studio and Studio-admin URLs at root and `/www` on both hostnames finish at HTTP 404. The `www` hostname redirects to the apex first.

Studio remains private. Fresh explicit approval is still required before public access or App Store distribution.
