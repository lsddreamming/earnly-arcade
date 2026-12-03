# Private Studio file renewal for missing signed URLs

December 2, 2026. Local commit `4e587d873a8e8f731c4300754d195ebcbe3e7b6a` in `/workspace/scratch/8093f6783e99/studio-post-finance`, on the prior integrated tip `f827672e6782264ce0d7f55bb4405d64bd84e22a`. Scope is the Studio Save or share action in root and www.

An unavailable original returning 410 reproduced an empty share result before the fix. HTTP 404 and 410 now use the existing owner-checked Library refresh to renew the exact creation's signed URL. The browser fixture verifies a successful 410 recovery and that switching accounts during a 404 renewal produces no fresh file request. Root and www JavaScript matched. All 11 Studio fixtures passed in each of phone-sized Chromium and emulated mobile WebKit. The 16 Studio contract commands and four native environment/release exclusion tests passed locally.

No source changes pushed. #563 and #567 remain drafts pending hosted compatibility. No hosted auth, physical device, real ad, spend or provider tests. [#571 web publication and exclusion evidence](../studio-571/deployment-5f8b89f815950bacdc8570140b98db30d7f8ef7b.md).
