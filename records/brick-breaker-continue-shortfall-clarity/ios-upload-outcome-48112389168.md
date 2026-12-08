# Guarded iOS upload outcome

- Run `48112389168`, `Earnly 1.14 TestFlight upload`, workflow_dispatch attempt 1, head `72e6e7f1a1fdb12d9978af73cbd1f0ea0fc77d9b`: completed failure.
- Release-gates job `147640681344` failed; all downstream upload jobs were skipped. No upload was verified.
- The gate waited on native build `48111398986`, which later completed cancelled. The gate log ended with GitHub Actions runs API HTTP 500 / “Unexpected end of JSON input”.
- The old temporary hold tied to run `48112389168` is released because that run conclusively completed.
- New separate Apple release window: candidate `95bd85e92663dde3ac7c2e0dcc07661464102353`; native run `48120493187` queued. The Apple release coordinator owns any guarded upload and processing. Maintain its new protected merge hold until its upload run completes or a genuine blocker is recorded.
- Repair PR #616 is merged; its descendant-main QA run `48112955059` has passed all five jobs. Parent PR #615 remains open.
- Exact next action: verify Pages publication and native run for `95bd85e92663dde3ac7c2e0dcc07661464102353`; keep PR #615 unmerged and its branch unchanged during the new Apple release window. Reconcile the Apple coordinator's upload outcome before resuming protected merges.
