# Studio #552 · community account verification

December 2, 2026. Local studio-post-finance commit 4fbab5ce411755f5d2987a29ea175f47595a3e0a extends 6d84b2a82f6ea5953f5ecb51657fa774c71b141c. Both browser engines reproduced the old account's filtered community feed remaining visible while the next account was verified. Studio now clears the feed during verification, restores it using the verified account's scope, and ignores stale community or publication responses. A delayed fixture report no longer shows feedback or reloads the next account's feed. No production moderation action occurred. Source and packaged JS match.

All 24 browser fixture runs passed across phone Chromium and emulated Mobile WebKit. Sixteen Studio contract files and four native environment/release tests passed. Code remains local. No hosted authentication, physical-device tests, ad provider, generation, grant, purchase, or Studio deployment.

Fresh HTTP checks confirmed no Studio links on Home or Games and eight Studio/admin 404s across both hostnames and both paths on published main 152ff0166029ea222fc5a5d2ea2f3e21f2c337b6. [Pages](https://github.com/lsddreamming/earnly-arcade/actions/runs/47034370140) remains successful. #563 and #567 remain drafts on unchanged heads. Private Studio work remains active.
