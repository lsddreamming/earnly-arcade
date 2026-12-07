# Recovery 1 result — Pages retry pending

- GitHub accepted one rerun of failed jobs for Pages run `47947166696`.
- Attempt 2 is queued for the same main merge `928782d6d57de14854528a9599c511fe54703430`; publish job `147076389197` is queued. This consumes the single transient rerun slot.
- Next action: refetch attempt 2, verify publish and post-deploy mobile WebKit. If successful, correlate the authoritative deployment to the merge and check live root/`www/` assets and navigation. If it fails, diagnose without another transient rerun and use only an available corrective slot within the checked-in limit.
