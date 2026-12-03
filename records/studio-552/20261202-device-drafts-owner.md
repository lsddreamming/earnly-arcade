# Studio #552 · device drafts during account verification

December 2, 2026. Local studio-post-finance commit e5e3285c42f3d727c2a27e4ceadb84f6ec4750f0 extends afdd3fa93ed79f50139633d4e6b027365d3377fb. Reproduced old device drafts remaining in the Library while a new account check was pending. The composer could also still write a draft into the previous namespace during this interval. Draft reads and writes now pause while identity is being verified. The fixture checks immediate removal of the old cards, disabled Save, preservation of a newly typed prompt, Save recovery, the new account's draft, and preservation of the old stored draft. Both source copies match.

All 22 browser fixture runs passed across phone Chromium and emulated Mobile WebKit. Sixteen Studio contract files and four native environment/release tests passed locally. No hosted auth, paid generation, billing, real ad, provider, device, or release action took place.

The current published main c0c179ca8e1613ff972f7153b86c81a3cee1054c remains a verified #573 descendant. [Pages run](https://github.com/lsddreamming/earnly-arcade/actions/runs/47010098808) is successful. Fresh HTTP checks returned eight Studio and admin 404s and no Studio links on Home or Games across both hostnames and both path prefixes. #563 and #567 remain drafts on their existing heads. Studio work stays private and active.
