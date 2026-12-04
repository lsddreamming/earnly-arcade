# Homepage 3.0 Phase 6 — recovery 1

- PR: https://github.com/lsddreamming/earnly-arcade/pull/584
- Exact head: `de495f094a441c93f7fd934786a950b861d58303`
- Workflow: Earnly automated tests, run https://github.com/lsddreamming/earnly-arcade/actions/runs/47243109822
- Failed job: `smoke (mobile-webkit, shard 3/3)`, job `144738543831`
- Evidence: Tower Stack navigation timed out waiting for `load` twice; a reduced-motion reload also timed out. The same exact head passed the independent Tower architecture QA workflow. The runner then repeatedly timed out contacting GitHub's ArtifactService.
- Scope comparison: Phase 6 changes no Tower Stack HTML, JavaScript, CSS, tests or assets; shared `premium.css` changes are limited to the existing bottom navigation.
- Decision: proven runner/network infrastructure flake. Use recovery slot 1 for one failed-job rerun only; no test or product change.
