# Completion: catalog card focus order

Status: complete
Completed: 2026-12-04
Task: `catalog-card-focus-order`
PR: https://github.com/lsddreamming/earnly-arcade/pull/588
Reviewed head: `a05e282bfd047f8e36f2c0e6959cae703990147f`
Merge: `bc07af0a041fe4635b4801212c93e5684892588a`

Verified through GitHub:
- PR #588 merged normally at the reviewed head and `main` points to the exact merge.
- Every applicable pull-request and push workflow completed successfully.
- Earnly automated tests push run 47410930570 passed simulation-and-contracts, desktop Chromium, and all three mobile WebKit jobs.
- Publish Earnly Pages after QA run 47418018261 published the exact merge successfully.
- The same Pages run passed its post-deployment mobile WebKit job 145339106349.
- The deployed root and www catalog assets matched the exact merge.
- The live phone catalog and native mirror passed.
- Root and www source mirrors are identical.
- Catalog cards expose Favorite and Play as the two focusable controls, while a non-control card tap still launches the game.
- The public-release exclusion check covers Earnly Studio and Earnly Realms assets.

Player benefit:
- Keyboard and assistive-technology users now move directly between the meaningful Favorite and Play controls without stopping on a duplicate card link.
- Touch and pointer players retain full-card launch behavior.

Next action: reconcile the checked-in queue and durable records, then inspect the live public catalog as a fresh guest for the next bounded player-facing improvement without overlapping the open Studio or stale legacy pull requests.

Completion update:
Live: The game catalog now gives keyboard players one clear route through Favorite and Play controls while full-card taps still launch games.
PR #588: checks passed, merged and verified live.
Next: inspecting the public game catalog for another bounded player-facing improvement.
No action needed.
