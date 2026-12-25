# ZENTRIX Executor Boundary

This package contains a fail-closed worker, one-shot sandbox boundary, runner image, node attestation probe and the queue adapter for three job types: graded automated tests (`test_runs`), lesson-check programming questions (`lesson_check_runs`), and learner-requested Notebook runs (`execution_runs`). All three job types are verified end to end on the staging node.

The worker requires `SUPABASE_URL` over HTTPS, `SUPABASE_SERVICE_ROLE_KEY`, and `ZENTRIX_EXECUTION_NODE_KEY`. Never reuse a browser publishable key in place of the service key, and never place the service key in an app's `NEXT_PUBLIC_*` variables.

`pnpm --filter @zentrix/service-executor check` checks JavaScript syntax. `pnpm --filter @zentrix/service-executor test` covers resource policy, the runner contract, attestation evaluation and cleanup behaviour. `node src/preflight.mjs` inspects the local host and exits non-zero unless every gate passes. `node src/attest.mjs` measures isolation in a real container and records the result through `executor_attest_node` (use `--dry-run` to only measure).

The runner image lives in `runner/`:

```
runner/build.sh            # builds and prints the digest to pin in managed_environments.image_digest
runner/smoke-test.sh       # runs the io/pytest fixtures under the real sandbox flags
```

Its contract is one JSON job on stdin and one JSON result on stdout:
`{"status":"passed"|"failed","score":0..100,"public_result":{"public_tests":[{"name","passed"}]}}`.
Only public case names and pass/fail flags leave the container; hidden inputs, expected output and pytest source are never serialised. Hidden `io` cases are isolated by construction because each case runs in its own process. Hidden `pytest` cases use `runner/zentrix_hidden_pytest.py`: the trusted parent collects tests and unlinks the source, then runs learner code in a child process that can only exchange JSON-safe values through a private pipe. Tasks with hidden pytest cases require `hidden_test_isolation_verified` for the pinned runner digest.

The node installs the reviewed seccomp profile byte-for-byte at `/etc/zentrix/seccomp.json`; preflight compares its SHA-256 digest with the checked-in copy and requires the daemon to run rootless with seccomp enabled. AppArmor is not part of the baseline: rootless Docker silently ignores `--security-opt apparmor=...` (containers report `runc (unconfined)`), so requiring it would either block every job or validate host-wide state while containers run unconfined (see moby/moby#41931). The worker claims test jobs through service-role-only RPCs and reports capacity heartbeats through a separate RPC. Heartbeats never modify security attestations. Queue leases do not require `hidden_test_isolation_verified` as a blanket condition: tasks whose hidden cases are pytest code still require it, while hidden `io` cases are served because each case runs in its own process. The flag is set only after the node passes file-isolation and `/proc/<ppid>/{mem,environ,fd}` probes and reports the digest of the active environment; `hk-zentrix-01` is attested for the pinned `sha256:3dbbaad...` runner.

Emergency arrangement disable cancels queued/running snapshots and invalidates active test leases; the worker polls the lease and kills its container after revocation. Execution timeouts and resource exhaustion become zero-score learner results, while platform failures retry the same immutable snapshot. Each sandbox is a one-shot container that is removed after it returns; the application does not yet submit ordinary Notebook runs to this boundary, and the shared ceiling currently applies to automated tests only because they are the only queued job type.

Student accounts have no direct `INSERT` privilege on `submission_snapshots`. The authenticated Server Action first sanitizes the notebook, then calls the service-role-only `server_submit_notebook_snapshot` RPC. The RPC rechecks active student/class membership, offering and deadline, task environment, snapshot size, and current runtime attestations in the database transaction; the environment key is taken from the task row rather than the request.

- The checked-in seccomp policy has not been validated against hostile-code escape tests yet.
- This kernel ignores cgroup v2 CPU control, so `--cpus` has no effect (measured 11.96s of CPU over a 3s wall clock under a 1-core quota). Memory and pids limits do work. The operator accepted running without a hard CPU cap: `resource_limits` checks memory/pids/uid, and `execution_nodes.cpu_quota_enforced` records `false` rather than pretending the cap held.
- No free 4 vCPU / 8 GiB / 24 GiB execution node has been provisioned; preflight additionally requires at least 16 GiB of free disk. The 8 GiB memory target accepts a +/-512 MiB measurement window, so the enforced floor is 7680 MiB.
- No load test at 30 online users and 8 total one-shot jobs (including up to 3 automated tests), hostile-code escape suite, clean-environment rerun, or kernel-level network-denial test has passed.
- The user-confirmed capacity target is up to 8 total concurrent one-shot jobs, with automated tests capped at 3 and counted within that total. Ordinary runs are limited to 256 MiB / 0.25 vCPU / 60 seconds; test jobs are limited to 512 MiB / 0.5 vCPU / 5 minutes. The 256 MiB floor is measured, not guessed: a 128 MiB sandbox is OOM-killed (exit 137) while reading a 20 MB CSV with pandas, 192 MiB and 256 MiB both pass. The planning reserve is 2 GiB / 1 vCPU, leaving about 0.25 vCPU / 3.25 GiB in the worst planned mix (3 tests + 5 ordinary runs) on a 4 vCPU / 8 GiB node. This is a budget hypothesis, not measured capacity.
- `execution.concurrent_job_limit` is seeded at 8, the admin RPC refuses values above 8, and `executor_claim_next_test` now refuses to lease when running jobs reach that ceiling. Automated tests keep their own cap of 3 and count toward the total.

Runs use the same queue discipline: `server_request_notebook_run` (service role) enqueues, `executor_claim_next_run` leases under the shared ceiling, `executor_finish_run` validates the output payload. A learner may hold two runs in flight; runs are 256 MiB / 0.25 vCPU / 60s and disappear after returning bounded output. `executor_run_lease_active` lets the worker kill a sandbox whose lease was revoked.

Lesson-check programming questions follow the same discipline with a second queue: `server_request_lesson_check_run` (service role) snapshots the learner's code for every python question, the environment is resolved from the course version's first Notebook task (falling back to the newest active managed environment), and each check may hold at most 5 code answers and 2 in-flight runs per learner. The worker leases a run through `executor_claim_next_check` (25 minute lease, counted as a test slot), executes one `kind=test` sandbox per question with the question's stored `test_config`, and stores only per-question scores plus public test facts through `executor_finish_check`. Submission then calls `submit_lesson_check(..., p_run_id)` which recomputes the combined score and refuses code that no longer matches the graded run.

The worker keeps `ZENTRIX_WORKER_CONCURRENCY` jobs (default 4) in flight, claiming independently; tests are always claimed before runs so graded work is not starved. Boot-time DNS or Supabase failures are retried with a 5s backoff instead of exiting, so a transient network outage cannot trip systemd's StartLimit. The node also runs `zentrix-attest.timer` every 6 hours; it refreshes `last_security_check_at`, because the availability gate rejects attestations older than 24 hours.

Verified on the staging node: `node src/attest.mjs` passed every required check and recorded the attestation; a service-role submission ran through the worker and produced `passed` / 100 with two public test results; `scripts/load-runs.mjs` then drove 8 learners (16 runs) and observed exactly 4 concurrent sandboxes, all completed, with the queue draining in 8.8s and enqueue p50 68ms.

Still missing before the trial gate opens: hostile-code escape tests and the 30-online-user acceptance run.
