import assert from "node:assert/strict";
import test from "node:test";
import { assessNode } from "../src/preflight.mjs";
import { buildSandboxArgs, isMissingContainerError, resourceLimits, runSandbox } from "../src/sandbox-command.mjs";
import { buildProbeArgs, evaluateProbe, splitChecks } from "../src/attest.mjs";
import {
    classifySandboxResult,
    normalizeCheckQuestionResult,
    normalizePublicResult,
    normalizeRunResult,
    runLessonCheck,
    runOne,
    runOneShot,
    runWorker,
} from "../src/test-worker.mjs";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const profile = {
    defaultAction: "SCMP_ACT_ALLOW",
    architectures: ["SCMP_ARCH_X86_64"],
    syscalls: [
        {
            action: "SCMP_ACT_ERRNO",
            names: ["mount", "ptrace", "bpf", "setns", "unshare", "keyctl", "perf_event_open", "userfaultfd"],
        },
    ],
};
const dockerInfo = {
    OperatingSystem: "Ubuntu 24.04",
    OSType: "linux",
    Architecture: "x86_64",
    NCPU: 4,
    MemTotal: 8 * 1024 ** 3,
    CgroupVersion: "2",
    SecurityOptions: ["name=rootless", "name=seccomp,profile=builtin"],
    Runtimes: {
        runc: {
            status: {
                "org.opencontainers.runtime-spec.features": JSON.stringify({
                    linux: { seccomp: { enabled: true } },
                }),
            },
        },
    },
};

function eligibleHost(overrides = {}) {
    return {
        platform: "linux",
        uid: 1000,
        dockerInfo,
        diskBytes: 24 * 1024 ** 3,
        availableDiskBytes: 16 * 1024 ** 3,
        seccompProfile: profile,
        seccompProfileDigest: "sha256:seccomp-policy",
        expectedSeccompProfileDigest: "sha256:seccomp-policy",
        ...overrides,
    };
}

test("preflight accepts only a fully provisioned dedicated host", () => {
    const result = assessNode(eligibleHost());
    assert.equal(result.ready, true);
    assert.ok(result.checks.every((check) => check.passed));
});

test("preflight rejects Docker Desktop and rootful daemons", () => {
    const desktop = { ...dockerInfo, OperatingSystem: "Docker Desktop", SecurityOptions: ["name=seccomp,profile=builtin"] };
    const result = assessNode(eligibleHost({ dockerInfo: desktop }));
    assert.equal(result.ready, false);
    assert.equal(result.checks.find((check) => check.id === "linux-host").passed, false);
    assert.equal(result.checks.find((check) => check.id === "rootless-daemon").passed, false);
});

test("preflight rejects security profile changes from the reviewed files", () => {
    const result = assessNode(eligibleHost({ seccompProfileDigest: "sha256:changed" }));
    assert.equal(result.ready, false);
    assert.equal(result.checks.find((check) => check.id === "seccomp-profile").passed, false);
});

test("preflight rejects nodes below the documented resource floors", () => {
    const undersized = { ...dockerInfo, NCPU: 3, MemTotal: 7 * 1024 ** 3 };
    const result = assessNode(
        eligibleHost({
            dockerInfo: undersized,
            diskBytes: 23 * 1024 ** 3,
            availableDiskBytes: 15 * 1024 ** 3,
        })
    );
    assert.equal(result.ready, false);
    assert.equal(result.checks.find((check) => check.id === "cpu-capacity").passed, false);
    assert.equal(result.checks.find((check) => check.id === "memory-capacity").passed, false);
    assert.equal(result.checks.find((check) => check.id === "disk-capacity").passed, false);
});

test("preflight accepts an 8 GiB host within the memory measurement window", () => {
    const reported = { ...dockerInfo, NCPU: 4, MemTotal: 7930 * 1024 ** 2 };
    const result = assessNode(
        eligibleHost({
            dockerInfo: reported,
            diskBytes: 24 * 1024 ** 3,
            availableDiskBytes: 16 * 1024 ** 3,
        })
    );
    assert.equal(result.checks.find((check) => check.id === "memory-capacity").passed, true);
    assert.equal(result.ready, true);
});

test("preflight still rejects memory below the measurement window", () => {
    const reported = { ...dockerInfo, MemTotal: 7679 * 1024 ** 2 };
    const result = assessNode(eligibleHost({ dockerInfo: reported }));
    assert.equal(result.checks.find((check) => check.id === "memory-capacity").passed, false);
    assert.equal(result.ready, false);
});

test("cleanup treats an already-removed container as success", () => {
    assert.equal(isMissingContainerError({ stderr: "Error: No such object: 1c607978e41e" }), true);
    assert.equal(isMissingContainerError({ stderr: "Error response from daemon: No such container: abc" }), true);
    assert.equal(isMissingContainerError({ stderr: "permission denied" }), false);
    assert.equal(isMissingContainerError(new Error("boom")), false);
});

test("sandbox command is pinned, unprivileged, offline, read-only, and mount-free", () => {
    const args = buildSandboxArgs({
        imageDigest: `sha256:${"a".repeat(64)}`,
        kind: "run",
        cidFile: "/tmp/zentrix/container-id",
    });
    assert.ok(args.includes("--network=none"));
    assert.ok(args.includes("--entrypoint=/usr/local/bin/zentrix-runner"));
    assert.ok(args.includes("--cidfile=/tmp/zentrix/container-id"));
    assert.ok(args.includes("--workdir=/workspace"));
    assert.equal(args.includes("--rm"), false);
    assert.ok(args.includes("--read-only"));
    assert.ok(args.includes("--cap-drop=ALL"));
    assert.ok(args.includes("--user=65532:65532"));
    assert.ok(args.includes("--ulimit=fsize=209715200:209715200"));
    assert.ok(args.includes("--tmpfs=/workspace:rw,noexec,nosuid,nodev,size=256m,uid=65532,gid=65532,mode=0700"));
    assert.equal(
        args.some((arg) => arg === "-v" || arg.startsWith("--mount")),
        false
    );
    assert.ok(args.includes("--memory=256m"));
    assert.ok(args.includes("--cpus=0.25"));
    assert.throws(() => buildSandboxArgs({ imageDigest: "python:latest", kind: "interactive" }));
});

test("checked-in security profile contains required restrictions", () => {
    const root = resolve(dirname(fileURLToPath(import.meta.url)), "../security");
    const seccomp = JSON.parse(readFileSync(resolve(root, "seccomp.json"), "utf8"));
    const denied = new Set(seccomp.syscalls.filter((rule) => rule.action === "SCMP_ACT_ERRNO").flatMap((rule) => rule.names));
    for (const name of ["mount", "ptrace", "bpf", "setns", "unshare", "keyctl", "perf_event_open", "userfaultfd"])
        assert.ok(denied.has(name));
    assert.equal(seccomp.defaultAction, "SCMP_ACT_ALLOW");
});

test("worker does not create a Supabase client if preflight fails", async () => {
    let clientCreated = false;
    await assert.rejects(
        runWorker({
            config: { url: "http://127.0.0.1", serviceRoleKey: "server-only", nodeKey: "worker-a", imageDigests: {} },
            preflight: () => ({ ready: false, checks: [{ id: "rootless-daemon", passed: false }] }),
            createSupabase: () => {
                clientCreated = true;
                throw new Error("must not be called");
            },
        }),
        /Executor preflight failed: rootless-daemon/
    );
    assert.equal(clientCreated, false);
});

test("worker kills an active sandbox after its database lease is revoked", async () => {
    let leaseChecks = 0;
    let finishCalls = 0;
    let sandboxKilled = false;
    const supabase = {
        rpc: async (name) => {
            if (name === "executor_test_lease_active") {
                leaseChecks += 1;
                return { data: leaseChecks === 1, error: null };
            }
            if (name === "executor_finish_test") finishCalls += 1;
            return { data: null, error: null };
        },
    };
    const sandbox = ({ signal }) =>
        new Promise((resolve) => {
            signal.addEventListener(
                "abort",
                () => {
                    sandboxKilled = true;
                    resolve({
                        code: 137,
                        signal: "SIGKILL",
                        aborted: true,
                        timedOut: false,
                        outputLimited: false,
                        oomKilled: false,
                        containerCleanupFailed: false,
                        stdout: "",
                        stderr: "",
                    });
                },
                { once: true }
            );
        });

    await runOne(
        { supabase, nodeKey: "worker-a", sandbox, pollIntervalMs: 5 },
        {
            test_run_id: "90000000-0000-0000-0000-000000000001",
            environment_image_digest: `sha256:${"a".repeat(64)}`,
            document_snapshot: { cells: [] },
            test_config: { mode: "pytest", tests: [] },
        }
    );
    assert.equal(leaseChecks >= 2, true);
    assert.equal(sandboxKilled, true);
    assert.equal(finishCalls, 0);
});

test("worker runs the digest returned by the managed environment and stores only public results", async () => {
    const calls = [];
    let sandboxArgs;
    const supabase = {
        rpc: async (name, args) => {
            calls.push([name, args]);
            return name === "executor_test_lease_active" ? { data: true, error: null } : { data: "completed", error: null };
        },
    };
    const sandbox = async (args) => {
        sandboxArgs = args;
        return {
            code: 0,
            signal: null,
            timedOut: false,
            aborted: false,
            outputLimited: false,
            oomKilled: false,
            containerCleanupFailed: false,
            stdout: JSON.stringify({
                status: "passed",
                score: 100,
                public_result: { public_tests: [{ name: "visible", passed: true }] },
            }),
            stderr: "",
        };
    };
    const digest = `sha256:${"d".repeat(64)}`;

    await runOne(
        { supabase, nodeKey: "worker-a", sandbox },
        {
            test_run_id: "90000000-0000-0000-0000-000000000002",
            environment_image_digest: digest,
            document_snapshot: { cells: [] },
            test_config: { mode: "io", tests: [{ visibility: "hidden", expectedOutput: "private" }] },
        }
    );

    assert.equal(sandboxArgs.imageDigest, digest);
    assert.equal(JSON.parse(sandboxArgs.input).test_config.tests[0].visibility, "hidden");
    assert.equal(calls.at(-1)[0], "executor_finish_test");
    assert.deepEqual(calls.at(-1)[1].p_public_result, { public_tests: [{ name: "visible", passed: true }] });
});

test("worker renews node heartbeat while a test container is running", async () => {
    let heartbeatCalls = 0;
    let finishCalls = 0;
    const supabase = {
        rpc: async (name) => {
            if (name === "executor_test_lease_active") return { data: true, error: null };
            if (name === "executor_finish_test") finishCalls += 1;
            return { data: "completed", error: null };
        },
    };
    await runOne(
        {
            supabase,
            nodeKey: "worker-a",
            heartbeat: async () => {
                heartbeatCalls += 1;
            },
            heartbeatIntervalMs: 2,
            sandbox: async () => {
                await new Promise((resolve) => setTimeout(resolve, 20));
                return {
                    code: 0,
                    signal: null,
                    timedOut: false,
                    aborted: false,
                    outputLimited: false,
                    oomKilled: false,
                    containerCleanupFailed: false,
                    stdout: JSON.stringify({ status: "passed", score: 100, public_result: { public_tests: [] } }),
                    stderr: "",
                };
            },
        },
        {
            test_run_id: "90000000-0000-0000-0000-000000000003",
            environment_image_digest: `sha256:${"e".repeat(64)}`,
            document_snapshot: { cells: [] },
            test_config: { mode: "io", tests: [] },
        }
    );
    assert.ok(heartbeatCalls >= 1);
    assert.equal(finishCalls, 1);
});

test("worker aborts the sandbox and avoids grading when heartbeat renewal fails", async () => {
    let finishCalls = 0;
    let sandboxAborted = false;
    const supabase = {
        rpc: async (name) => {
            if (name === "executor_test_lease_active") return { data: true, error: null };
            if (name === "executor_finish_test") finishCalls += 1;
            return { data: null, error: null };
        },
    };
    const sandbox = ({ signal }) =>
        new Promise((resolve) => {
            signal.addEventListener(
                "abort",
                () => {
                    sandboxAborted = true;
                    resolve({
                        code: 137,
                        signal: "SIGKILL",
                        aborted: true,
                        timedOut: false,
                        outputLimited: false,
                        oomKilled: false,
                        containerCleanupFailed: false,
                        stdout: "",
                        stderr: "",
                    });
                },
                { once: true }
            );
        });

    await runOne(
        {
            supabase,
            nodeKey: "worker-a",
            heartbeat: async () => {
                throw new Error("control plane unavailable");
            },
            heartbeatIntervalMs: 2,
            sandbox,
        },
        {
            test_run_id: "90000000-0000-0000-0000-000000000004",
            environment_image_digest: `sha256:${"f".repeat(64)}`,
            document_snapshot: { cells: [] },
            test_config: { mode: "io", tests: [] },
        }
    );
    assert.equal(sandboxAborted, true);
    assert.equal(finishCalls, 0);
});

test("worker posts heartbeats and polls only after a passing preflight", async () => {
    const controller = new AbortController();
    const calls = [];
    await runWorker({
        config: { url: "https://supabase.example", serviceRoleKey: "server-only", nodeKey: "worker-a" },
        preflight: () => ({
            ready: true,
            checks: [],
            nodeMetrics: { displayName: "Worker A", cpuCapacity: 4, memoryCapacityMiB: 8192, diskCapacityMiB: 24576 },
        }),
        createSupabase: () => ({
            rpc: async (name, args) => {
                calls.push([name, args]);
                return { data: [], error: null };
            },
        }),
        pause: async () => controller.abort(),
        signal: controller.signal,
    });
    assert.equal(calls[0][0], "executor_heartbeat_node");
    assert.equal(calls[1][0], "executor_claim_next_test");
});

test("sandbox outcome classification separates learner limits from platform failures", () => {
    assert.deepEqual(classifySandboxResult({ timedOut: true, code: 137 }), {
        status: "timeout",
        score: 0,
        publicResult: { reason: "test_time_limit" },
    });
    assert.deepEqual(classifySandboxResult({ outputLimited: true, code: 137 }), {
        status: "resource_limit",
        score: 0,
        publicResult: { reason: "output_limit" },
    });
    assert.deepEqual(classifySandboxResult({ code: 137, oomKilled: true }), {
        status: "resource_limit",
        score: 0,
        publicResult: { reason: "container_memory_limit" },
    });
    assert.deepEqual(classifySandboxResult({ code: 137, signal: null }), {
        status: "system_failure",
        score: null,
        publicResult: { reason: "runner_process_failed" },
    });
    assert.deepEqual(classifySandboxResult({ timedOut: true, containerCleanupFailed: true }), {
        status: "system_failure",
        score: null,
        publicResult: { reason: "container_cleanup_failed" },
    });
    assert.deepEqual(classifySandboxResult({ aborted: true, code: 137 }), {
        status: "system_failure",
        score: null,
        publicResult: { reason: "worker_shutdown" },
    });
    assert.deepEqual(classifySandboxResult({ code: 125 }), {
        status: "system_failure",
        score: null,
        publicResult: { reason: "runner_process_failed" },
    });
    assert.equal(classifySandboxResult({ code: 0 }), null);
});

test("worker result filtering accepts only minimal public test facts", () => {
    const valid = { public_tests: [{ name: "visible", passed: true }] };
    assert.deepEqual(normalizePublicResult(valid), valid);
    assert.throws(() => normalizePublicResult({ hidden_test_source: "assert secret" }), /bounded public_tests/);
    assert.throws(
        () => normalizePublicResult({ public_tests: [{ name: "visible", passed: true, output: "hidden source" }] }),
        /non-public fields/
    );
    assert.throws(
        () => normalizePublicResult({ public_tests: [{ name: "visible", passed: "yes" }] }),
        /invalid name or status/
    );
    assert.throws(
        () =>
            normalizePublicResult({
                public_tests: Array.from({ length: 101 }, (_, i) => ({ name: `test-${i}`, passed: true })),
            }),
        /bounded public_tests/
    );
    assert.throws(
        () => normalizePublicResult({ public_tests: [{ name: "visible", passed: true }], solution: "hidden" }),
        /bounded public_tests/
    );
});

test("attestation probe runs with the sandbox isolation flags", () => {
    const args = buildProbeArgs({ cidFile: "/tmp/zentrix/cid" });
    assert.ok(args.includes("--network=none"));
    assert.ok(args.includes("--read-only"));
    assert.ok(args.includes("--cap-drop=ALL"));
    assert.ok(args.includes("--security-opt=seccomp=/etc/zentrix/seccomp.json"));
    assert.ok(args.includes("--security-opt=no-new-privileges:true"));
    assert.ok(args.includes("--user=65532:65532"));
    assert.ok(args.includes("--memory=256m"));
    assert.ok(args.includes("--pids-limit=64"));
    assert.ok(args.includes("--cidfile=/tmp/zentrix/cid"));
    assert.equal(
        args.some((arg) => arg === "-v" || arg.startsWith("--mount")),
        false
    );
});

test("attestation only passes when every measured property holds", () => {
    const NL = String.fromCharCode(10);
    const healthy = {
        stdout: ["mem=268435456", "cpu=25000 100000", "pids=64", "uid=65532", "problems="].join(NL),
        mounts: [],
        binds: [],
        tmpfs: { "/workspace": "rw,noexec,nosuid,nodev,size=64m", "/tmp": "rw,noexec,nosuid,nodev,size=16m" },
        rootless: true,
    };
    assert.deepEqual(splitChecks(evaluateProbe(healthy)), {
        rootless_runtime: true,
        network_isolation: true,
        read_only_root: true,
        no_host_mounts: true,
        resource_limits: true,
        seccomp_enforced: true,
        cpu_quota_enforced: true,
    });

    const leaked = evaluateProbe({
        ...healthy,
        stdout: [
            "mem=268435456",
            "cpu=25000 100000",
            "pids=64",
            "uid=65532",
            "problems=network-open seccomp-open root-writable",
        ].join(NL),
        rootless: false,
    });
    assert.equal(splitChecks(leaked).network_isolation, false);
    assert.equal(splitChecks(leaked).seccomp_enforced, false);
    assert.equal(splitChecks(leaked).read_only_root, false);
    assert.equal(splitChecks(leaked).rootless_runtime, false);

    const hostMount = evaluateProbe({ ...healthy, binds: ["/host/data:/data"] });
    assert.equal(splitChecks(hostMount).no_host_mounts, false);

    const missingTmpfs = evaluateProbe({ ...healthy, tmpfs: {} });
    assert.equal(splitChecks(missingTmpfs).no_host_mounts, false);

    const extraTmpfs = evaluateProbe({ ...healthy, tmpfs: { "/workspace": "rw", "/tmp": "rw", "/extra": "rw" } });
    assert.equal(splitChecks(extraTmpfs).no_host_mounts, false);

    const looseLimits = evaluateProbe({
        ...healthy,
        stdout: ["mem=max", "cpu=max 100000", "pids=max", "uid=0", "problems="].join(NL),
    });
    assert.equal(splitChecks(looseLimits).resource_limits, false);

    // A host without working CPU quotas still passes memory/pids, but must
    // report the gap instead of claiming the cap is enforced.
    const noCpuQuota = evaluateProbe({
        ...healthy,
        stdout: ["mem=268435456", "cpu=max 100000", "pids=64", "uid=65532", "problems="].join(NL),
    });
    assert.equal(splitChecks(noCpuQuota).resource_limits, true);
    assert.equal(splitChecks(noCpuQuota).cpu_quota_enforced, false);
});

test("run results are bounded before they leave the worker", () => {
    const ok = normalizeRunResult({
        outputs: [{ index: 0, stdout: "hello", stderr: "", failed: false }],
    });
    assert.deepEqual(ok, { outputs: [{ index: 0, stdout: "hello", stderr: "", failed: false }] });

    const huge = normalizeRunResult({
        outputs: [
            { index: 0, stdout: "a".repeat(20000), stderr: "b".repeat(20000), failed: false },
            { index: 1, stdout: "c".repeat(20000), stderr: "", failed: true },
        ],
    });
    const total = huge.outputs.reduce((sum, item) => sum + item.stdout.length + item.stderr.length, 0);
    assert.ok(total <= 30000, `expected <=30000 chars, got ${total}`);
    assert.equal(huge.outputs[1].failed, true);

    assert.throws(() => normalizeRunResult({ outputs: [{ index: -1, stdout: "", stderr: "", failed: false }] }));
    assert.throws(() => normalizeRunResult({ outputs: [{ index: 0.5, stdout: "", stderr: "", failed: false }] }));
    assert.throws(() => normalizeRunResult({ outputs: "nope" }));
    assert.throws(() =>
        normalizeRunResult({
            outputs: Array.from({ length: 101 }, () => ({ index: 0, stdout: "", stderr: "", failed: false })),
        })
    );
});

test("one-shot runs persist bounded output and release the slot", async () => {
    const calls = [];
    const supabase = {
        rpc: async (name, args) => {
            calls.push([name, args]);
            if (name === "executor_run_lease_active") return { data: true, error: null };
            return { data: null, error: null };
        },
    };
    const sandbox = async () => ({
        code: 0,
        signal: null,
        timedOut: false,
        aborted: false,
        outputLimited: false,
        oomKilled: false,
        containerCleanupFailed: false,
        stdout: JSON.stringify({ status: "ok", outputs: [{ index: 0, stdout: "42", stderr: "", failed: false }] }),
        stderr: "",
    });

    await runOneShot(
        { supabase, nodeKey: "worker-a", sandbox, pollIntervalMs: 60_000 },
        {
            run_id: "90000000-0000-0000-0000-000000000010",
            environment_image_digest: `sha256:${"a".repeat(64)}`,
            document: { cells: [{ cell_type: "code", source: "print(42)" }] },
            cell_index: 0,
        }
    );

    const finish = calls.find(([name]) => name === "executor_finish_run");
    assert.ok(finish, "finish_run should be called");
    assert.equal(finish[1].p_status, "completed");
    assert.deepEqual(finish[1].p_result, { outputs: [{ index: 0, stdout: "42", stderr: "", failed: false }] });
});

test("one-shot runs report timeouts with a run-specific reason", async () => {
    const calls = [];
    const supabase = {
        rpc: async (name, args) => {
            calls.push([name, args]);
            if (name === "executor_run_lease_active") return { data: true, error: null };
            return { data: null, error: null };
        },
    };
    const sandbox = async () => ({
        code: 137,
        signal: "SIGKILL",
        timedOut: true,
        aborted: false,
        outputLimited: false,
        oomKilled: false,
        containerCleanupFailed: false,
        stdout: "",
        stderr: "",
    });

    await runOneShot(
        { supabase, nodeKey: "worker-a", sandbox, pollIntervalMs: 60_000 },
        {
            run_id: "90000000-0000-0000-0000-000000000011",
            environment_image_digest: `sha256:${"a".repeat(64)}`,
            document: { cells: [] },
            cell_index: null,
        }
    );

    const finish = calls.find(([name]) => name === "executor_finish_run");
    assert.equal(finish[1].p_status, "timeout");
    assert.deepEqual(finish[1].p_result, { reason: "run_time_limit" });
});

test("worker keeps several jobs in flight up to the configured limit", async () => {
    const controller = new AbortController();
    let claimed = 0;
    let active = 0;
    let maxActive = 0;
    let finished = 0;

    const supabase = {
        rpc: async (name) => {
            if (name === "executor_claim_next_test") return { data: [], error: null };
            if (name === "executor_claim_next_run") {
                if (claimed >= 6) return { data: [], error: null };
                claimed += 1;
                return {
                    data: [
                        {
                            run_id: `90000000-0000-0000-0000-0000000000${String(claimed).padStart(2, "0")}`,
                            environment_image_digest: `sha256:${"a".repeat(64)}`,
                            document: { cells: [] },
                            cell_index: null,
                        },
                    ],
                    error: null,
                };
            }
            if (name === "executor_run_lease_active") return { data: true, error: null };
            if (name === "executor_finish_run") {
                finished += 1;
                if (finished === 6) controller.abort();
                return { data: null, error: null };
            }
            return { data: null, error: null };
        },
    };

    const sandbox = async () => {
        active += 1;
        maxActive = Math.max(maxActive, active);
        await new Promise((resolve) => setTimeout(resolve, 40));
        active -= 1;
        return {
            code: 0,
            signal: null,
            timedOut: false,
            aborted: false,
            outputLimited: false,
            oomKilled: false,
            containerCleanupFailed: false,
            stdout: JSON.stringify({ status: "ok", outputs: [] }),
            stderr: "",
        };
    };

    await runWorker({
        config: { url: "https://supabase.example", serviceRoleKey: "server-only", nodeKey: "worker-a" },
        preflight: () => ({
            ready: true,
            checks: [],
            nodeMetrics: { displayName: "Worker A", cpuCapacity: 4, memoryCapacityMiB: 8192, diskCapacityMiB: 24576 },
        }),
        createSupabase: () => supabase,
        concurrency: 3,
        sandbox,
        pause: async () => new Promise((resolve) => setTimeout(resolve, 5)),
        signal: controller.signal,
    });

    assert.equal(finished, 6);
    assert.ok(maxActive <= 3, `parallelism ${maxActive} exceeded the limit`);
    assert.ok(maxActive >= 2, `expected overlapping jobs, saw ${maxActive}`);
});

test("sandbox refuses one-shot execution when host preflight is incomplete", async () => {
    await assert.rejects(
        runSandbox({ imageDigest: `sha256:${"a".repeat(64)}`, kind: "run", input: "{}", timeoutMs: 1000 }),
        /Execution node preflight failed/
    );
});

test("sandbox refuses tests when host preflight is incomplete", async () => {
    await assert.rejects(
        runSandbox({ imageDigest: `sha256:${"a".repeat(64)}`, kind: "test", input: "{}", timeoutMs: 1000 }),
        /Execution node preflight failed/
    );
});

test("one-shot and clean-test resource ceilings fit the candidate node budget", () => {
    assert.equal(resourceLimits.run.timeoutMs, 60_000);
    assert.equal(resourceLimits.test.timeoutMs, 300_000);
    assert.equal(resourceLimits.run.memoryBytes, 256 * 1024 ** 2);
    assert.equal(resourceLimits.run.cpuCores, 0.25);
    assert.equal(resourceLimits.test.memoryBytes, 512 * 1024 ** 2);
    assert.equal(resourceLimits.test.cpuCores, 0.5);
    assert.equal(resourceLimits.test.maxOutputBytes, 1024 ** 2);
});

test("lesson-check runs execute each programming answer and store public scores", async () => {
    const calls = [];
    let sandboxCalls = 0;
    const supabase = {
        rpc: async (name, args) => {
            calls.push([name, args]);
            if (name === "executor_check_lease_active") return { data: true, error: null };
            return { data: null, error: null };
        },
    };
    const sandbox = async (args) => {
        sandboxCalls += 1;
        const payload = JSON.parse(args.input);
        assert.equal(payload.kind, "test");
        assert.equal(payload.snapshot.cells[0].cell_type, "code");
        return {
            code: 0,
            signal: null,
            timedOut: false,
            aborted: false,
            outputLimited: false,
            oomKilled: false,
            containerCleanupFailed: false,
            stdout: JSON.stringify({
                status: sandboxCalls === 1 ? "passed" : "failed",
                score: sandboxCalls === 1 ? 100 : 50,
                public_result: { public_tests: [{ name: "Test 1", passed: sandboxCalls === 1 }] },
            }),
            stderr: "",
        };
    };

    await runLessonCheck(
        { supabase, nodeKey: "worker-a", sandbox, pollIntervalMs: 60_000 },
        {
            check_run_id: "90000000-0000-0000-0000-000000000020",
            environment_image_digest: `sha256:${"b".repeat(64)}`,
            answers: { "q-1": "print(1)", "q-2": "print(2)" },
            questions: [
                {
                    id: "q-1",
                    points: 10,
                    test_config: { mode: "io", tests: [{ input: "", expectedOutput: "1", visibility: "public", points: 1 }] },
                },
                {
                    id: "q-2",
                    points: 5,
                    test_config: { mode: "io", tests: [{ input: "", expectedOutput: "2", visibility: "public", points: 1 }] },
                },
            ],
        }
    );

    assert.equal(sandboxCalls, 2);
    const finish = calls.find(([name]) => name === "executor_finish_check");
    assert.equal(finish[1].p_status, "completed");
    assert.deepEqual(finish[1].p_result, {
        questions: {
            "q-1": { score: 100, public_tests: [{ name: "Test 1", passed: true }] },
            "q-2": { score: 50, public_tests: [{ name: "Test 1", passed: false }] },
        },
    });
});

test("lesson-check timeouts end the run with a zero python score", async () => {
    const calls = [];
    const supabase = {
        rpc: async (name, args) => {
            calls.push([name, args]);
            if (name === "executor_check_lease_active") return { data: true, error: null };
            return { data: null, error: null };
        },
    };
    const sandbox = async () => ({
        code: 137,
        signal: "SIGKILL",
        timedOut: true,
        aborted: false,
        outputLimited: false,
        oomKilled: false,
        containerCleanupFailed: false,
        stdout: "",
        stderr: "",
    });

    await runLessonCheck(
        { supabase, nodeKey: "worker-a", sandbox, pollIntervalMs: 60_000 },
        {
            check_run_id: "90000000-0000-0000-0000-000000000021",
            environment_image_digest: `sha256:${"b".repeat(64)}`,
            answers: { "q-1": "print(1)" },
            questions: [
                {
                    id: "q-1",
                    points: 10,
                    test_config: { mode: "io", tests: [{ input: "", expectedOutput: "1", visibility: "public", points: 1 }] },
                },
            ],
        }
    );

    const finish = calls.find(([name]) => name === "executor_finish_check");
    assert.equal(finish[1].p_status, "timeout");
    assert.deepEqual(finish[1].p_result, { reason: "test_time_limit" });
});

test("lesson-check rejects a question without test configuration without running it", async () => {
    const calls = [];
    let sandboxCalls = 0;
    const supabase = {
        rpc: async (name, args) => {
            calls.push([name, args]);
            if (name === "executor_check_lease_active") return { data: true, error: null };
            return { data: null, error: null };
        },
    };
    const sandbox = async () => {
        sandboxCalls += 1;
        throw new Error("should not run");
    };

    await runLessonCheck(
        { supabase, nodeKey: "worker-a", sandbox, pollIntervalMs: 60_000 },
        {
            check_run_id: "90000000-0000-0000-0000-000000000022",
            environment_image_digest: `sha256:${"b".repeat(64)}`,
            answers: { "q-1": "print(1)" },
            questions: [{ id: "q-1", points: 10, test_config: null }],
        }
    );

    assert.equal(sandboxCalls, 0);
    const finish = calls.find(([name]) => name === "executor_finish_check");
    assert.equal(finish[1].p_status, "system_failure");
    assert.deepEqual(finish[1].p_result, { reason: "invalid_runner_result" });
});

test("normalized lesson-check results expose only scores and public test facts", () => {
    const normalized = normalizeCheckQuestionResult({
        status: "failed",
        score: 40,
        public_result: { public_tests: [{ name: "Test 1", passed: false }] },
    });
    assert.deepEqual(normalized, { score: 40, public_tests: [{ name: "Test 1", passed: false }] });
    assert.throws(() =>
        normalizeCheckQuestionResult({
            status: "failed",
            score: 40,
            public_result: { public_tests: [{ name: "Test 1", passed: false, expectedOutput: "secret" }] },
        })
    );
});
