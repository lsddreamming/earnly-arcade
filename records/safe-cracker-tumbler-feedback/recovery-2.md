# Recovery 2 — compact playfield space

- Claimed: 2026-12-10 16:51 UTC by active development coordinator.
- PR #625 head before correction: `57752c656cc9ab51a8d11bd1040fe7b3d55e0835`; base `4380ef0be10a10c0af4b5580df92843b91aa04df`.
- Earnly automated tests run 48586565569, attempt 1, failed desktop Chromium job 149295051442 and mobile WebKit shard 2 job 149295052046. Both reproduce the existing >130px dial-size requirement in the 320×568 compact viewport: desktop 126.140625px, WebKit 111px. The focused mechanical-feedback and privacy tests passed. The attached mobile screenshot confirms the action panel repeats guidance and consumes vertical space while the dial is compressed.
- Correction scope: compact only the active 320×568 layout by visually collapsing redundant live command and combo copy while retaining both for assistive technology; keep visible direction, four-step guide, contact state, needle, wheel pack, bolt bank and Set control. Apply identical CSS to root and `www` mirrors. No test threshold or gameplay change.
- This is the second and final corrective action. Zero transient reruns used. Separately, iOS native run 48586565405 failed with cancelled simulator job and unavailable log; investigate before a bounded rerun.
- Exact next action: update both Safe Cracker CSS mirrors with the compact layout, verify parity and focused checks, then inspect every applicable workflow/job on the resulting exact head. Do not merge while any required gate is failed or pending.
