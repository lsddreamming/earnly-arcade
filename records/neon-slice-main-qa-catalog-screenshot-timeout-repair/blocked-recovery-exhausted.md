# Blocked — linked recovery budget exhausted

- Observed: 2026-12-12 13:31 CST.
- Original release: PR #629, main merge `caf608316815770159db94ee9777c53c7ffbee69`; release gate remains open.
- Linked PR #630 is open on `9a20ba7a33dcd31edc77fde13ca8556e571fe629`, based on the original merge. Its exact-head Memory polish QA run `49015822279`, mobile WebKit job `150765567282`, failed. Two Memory behavior tests timed out at `page.goto` on both initial attempt and retry; layout 320/390 cases passed on retry; desktop passed. This does not establish a Memory gameplay regression or a safe code correction. Core smoke run `49015822375` was still pending.
- Both corrective slots and the one transient rerun are already consumed/claimed under the parent recovery ledger. No additional rerun, correction, merge, deployment or competing task authorized. Keep original release gate open.
- Next: observe remaining exact-head jobs without mutations; reconcile any new authoritative GitHub evidence. Require explicit additional recovery authorization before another rerun or correction; do not weaken tests or bypass required gates. Keep webhook enabled.
- Evidence: https://github.com/lsddreamming/earnly-arcade/actions/runs/49015822279/job/150765567282
