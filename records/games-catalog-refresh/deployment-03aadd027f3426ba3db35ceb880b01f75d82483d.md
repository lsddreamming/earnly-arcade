# Deployment verification — games-catalog-refresh

- Repository: `lsddreamming/earnly-arcade`
- PR: [#589](https://github.com/lsddreamming/earnly-arcade/pull/589)
- Tested head: `404968a3cdae1a4b4b8bd015e8ce31ee531ec09c`
- Merge SHA: `03aadd027f3426ba3db35ceb880b01f75d82483d`
- Main remained at the exact merge SHA during verification.
- Exact-merge main QA: [Earnly automated tests run 47431438484](https://github.com/lsddreamming/earnly-arcade/actions/runs/47431438484), completed successfully. `simulation-and-contracts`, desktop Chromium, and mobile WebKit shards 1/3, 2/3 and 3/3 all succeeded.
- Applicable exact-merge push workflows also succeeded: Safari save clarity 47431438479; Memory polish 47431438459; Arcade trio polish 47431438480; Spuddy Turf 47431438506; Spuddy Evolution 47431438522; Neon Slice polish 47431438576; Tower architecture 47431438579.
- Authoritative publication: [Publish Earnly Pages after QA run 47437794434](https://github.com/lsddreamming/earnly-arcade/actions/runs/47437794434), attempt 1, completed successfully for the exact merge SHA at 2026-12-04T22:34:56Z.
- Publish job `145407319053` succeeded and used the exact commit that passed QA. Its Pages artifact was `github-pages-1` (artifact 15894088523, digest `sha256:00f448e20ba6b4194e419c0a30c5fa9f56b4b920cb43d6d2ecfa925fbca5bc8e`).
- Post-deployment job `145407600963` succeeded. It byte-verified the tested root and `www/` assets on both `https://earnlyarcade.com` and `https://www.earnlyarcade.com`, confirmed Studio and Realms preview files remained unavailable, then passed all live mobile WebKit catalog, native-mirror, starter-layout, Evolution, Big Fish, and World checks. Evidence artifact: `published-mobile-catalog` 15897035611, digest `sha256:a2745e615d4c523d03080b37a893da900ea9459a9317b074836d17139bb1ad95`.
- Fresh guest browser verification confirmed `https://earnlyarcade.com/games.html` serves `games-catalog-refresh.css?v=1`, shows “Find your next game,” keeps Chat inside `gamesChatSlot`, keeps Favorites and visible unobstructed Play links, expands the secondary filters, closes them with Escape while returning focus to Filters, and exposes no Studio or Realms links.
- Native mirror verification confirmed the same release and stylesheet at `https://earnlyarcade.com/www/games.html`, with Chat in the header, compact filters, working relative Play destinations, and no Studio or Realms links.

## Exact next action

Create `records/games-catalog-refresh/complete.md` atomically if it remains absent, mark the release complete, deduplicate the approved completion update, and leave the persistent webhook automation enabled. The next pass may inspect game discovery and launch flow for a new bounded improvement only after reconciling all active work.
