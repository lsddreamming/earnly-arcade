# Exact-merge main QA transient failure evidence

- Task: `spuddy-turf-island-makeover`
- Repository: `lsddreamming/earnly-arcade`
- Recorded at: 2026-12-05T18:19:00Z
- Merge/main SHA: `06866784e27eb9082599ce306050ee12a3a70323`
- Push workflow: `Earnly automated tests` run 47548611655, attempt 1
- Failed job: `smoke (mobile-webkit, shard 2/3)` job 145762865959
- Scope: unrelated to the Spuddy Turf release; the sole failure was `tests/mobile-density.spec.js:433`, “Home Daily Gift updates the signed-in wallet only after the receipt and uses the server reset”
- Result: 218 tests passed; that one test failed on its initial assertion and its built-in retry with opposite timing observations (message not yet empty, then points already changed), consistent with an asynchronous test race rather than the Spuddy Turf code
- Exact-tree proof: PR head `d74536ef9804d35e3a30c05bc5bf1aa8a12eed96` and merge `06866784e27eb9082599ce306050ee12a3a70323` both point to tree `91f29fc051f2468ba5a162740f5a91b8849b3fa7`
- Prior independent proof: the same shard job 145752067211 passed all 219 tests on the identical PR-head tree; the same Daily Gift test passed there
- Other exact-merge evidence: six applicable push workflows succeeded; smoke desktop and WebKit shard 3 succeeded; WebKit shard 1 remained in progress when recorded
- Recovery slots used: 0
- No rerun or code change was started by this hourly pass

## Exact next action

Wait for WebKit shard 1 and run 47548611655 to settle. Re-read the durable state first. If no concurrent recovery exists and no additional failure appears, the event-driven coordinator may atomically create `recovery-1.md` and use the single permitted proven-transient rerun for failed job 145762865959. Preserve this failed evidence. Do not deploy until the newest exact-merge attempt is conclusive and successful. If shard 1 fails or the rerun does not pass, classify the new evidence before any second corrective action and stop if recovery is exhausted or scope would expand.
