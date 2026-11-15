# ZENTRIX Executor Boundary

This package contains a fail-closed test-queue worker and sandbox boundary, but it is not a deployable or trial-ready execution service. No verified runner image is built, no persistent interactive kernel is wired to the student application, and no supported dedicated node is available in this workspace.

The worker requires `SUPABASE_URL` over HTTPS, `SUPABASE_SERVICE_ROLE_KEY`, and `ZENTRIX_EXECUTION_NODE_KEY`. Never reuse a browser publishable key in place of the service key, and never place the service key in an app's `NEXT_PUBLIC_*` variables.

`pnpm --filter @zentrix/executor check` checks JavaScript syntax. `pnpm --filter @zentrix/executor test` tests resource policy construction and rejects Desktop/rootful/undersized hosts. `node services/executor/src/preflight.mjs` inspects the local host and exits non-zero unless every gate passes.

The node must install the checked-in files byte-for-byte at `/etc/apparmor.d/zentrix-executor` and `/etc/zentrix/seccomp.json`; preflight compares their SHA-256 digests with the reviewed copies and requires the AppArmor profile to be loaded in enforce mode. The worker claims test jobs through service-role-only RPCs and reports capacity heartbeats through a separate RPC. Heartbeats never modify security attestations. Queue leases and student submissions additionally require a recent `hidden_test_isolation_verified` attestation; this is distinct from container/network/resource flags because hidden test source must not be introspectable by learner code. The current worker protocol has not proven this property, so the flag must remain false until a reviewed split-process/test-broker design passes adversarial leak tests.

Emergency arrangement disable cancels queued/running snapshots and invalidates active test leases; the worker polls the lease and kills its container after revocation. Execution timeouts and resource exhaustion become zero-score learner results, while platform failures retry the same immutable snapshot. Interactive sessions are explicitly rejected until a persistent kernel manager exists.


Student accounts have no direct `INSERT` privilege on `submission_snapshots`. The authenticated Server Action first sanitizes the notebook, then calls the service-role-only `server_submit_notebook_snapshot` RPC. The RPC rechecks active student/class membership, offering and deadline, task environment, snapshot size, and current runtime attestations in the database transaction; the environment key is taken from the task row rather than the request.

- The checked-in AppArmor and seccomp policies have not been loaded or validated by the kernel in this workspace.
- No verified runner image/entrypoint or image build pipeline exists, so the worker loop cannot yet process a claim successfully.
- There is no persistent session manager or interactive execution API.
- No free 16 vCPU / 32 GiB / 100 GiB execution node has been provisioned.
- No 30-session/3-test load test, hostile-code escape test suite, clean-environment rerun, or kernel-level network-denial test has passed.

Until all of those are implemented and evidenced, notebook execution and submission remain unavailable and the trial gate remains closed.
