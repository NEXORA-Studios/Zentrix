import assert from "node:assert/strict";
import test from "node:test";
import { assessNode } from "../src/preflight.mjs";
import { buildSandboxArgs, resourceLimits, runSandbox } from "../src/sandbox-command.mjs";
import { classifySandboxResult, normalizePublicResult, runOne, runWorker } from "../src/test-worker.mjs";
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
    NCPU: 16,
    MemTotal: 32 * 1024 ** 3,
    CgroupVersion: "2",
    SecurityOptions: ["name=rootless", "name=seccomp,profile=builtin"],
    Runtimes: {
        runc: {
            status: {
                "org.opencontainers.runtime-spec.features": JSON.stringify({
                    linux: { apparmor: { enabled: true }, seccomp: { enabled: true } },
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
        diskBytes: 100 * 1024 ** 3,
        availableDiskBytes: 80 * 1024 ** 3,
        apparmorProfiles: "zentrix-executor (enforce)\n",
        apparmorProfileText: "profile zentrix-executor { deny network, deny mount, deny /sys/** rwklx, }",
        apparmorProfileDigest: "sha256:apparmor-policy",
        expectedApparmorProfileDigest: "sha256:apparmor-policy",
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

test("preflight rejects nodes below PLAN.md resource floors", () => {
    const undersized = { ...dockerInfo, NCPU: 8, MemTotal: 8 * 1024 ** 3 };
    const result = assessNode(eligibleHost({ dockerInfo: undersized, diskBytes: 35 * 1024 ** 3 }));
    assert.equal(result.ready, false);
    assert.equal(result.checks.find((check) => check.id === "cpu-capacity").passed, false);
    assert.equal(result.checks.find((check) => check.id === "memory-capacity").passed, false);
    assert.equal(result.checks.find((check) => check.id === "disk-capacity").passed, false);
});

test("sandbox command is pinned, unprivileged, offline, read-only, and mount-free", () => {
    const args = buildSandboxArgs({
        imageDigest: `sha256:${"a".repeat(64)}`,
        kind: "interactive",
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
    assert.ok(args.includes("--memory=1g"));
    assert.ok(args.includes("--cpus=1"));
    assert.throws(() => buildSandboxArgs({ imageDigest: "python:latest", kind: "interactive" }));
});

test("checked-in security profiles contain required restrictions", () => {
    const root = resolve(dirname(fileURLToPath(import.meta.url)), "../security");
    const seccomp = JSON.parse(readFileSync(resolve(root, "seccomp.json"), "utf8"));
    const denied = new Set(seccomp.syscalls.filter((rule) => rule.action === "SCMP_ACT_ERRNO").flatMap((rule) => rule.names));
    const apparmor = readFileSync(resolve(root, "zentrix-executor.apparmor"), "utf8");
    for (const name of ["mount", "ptrace", "bpf", "setns", "unshare", "keyctl", "perf_event_open", "userfaultfd"])
        assert.ok(denied.has(name));
    assert.match(apparmor, /deny network,/);
    assert.match(apparmor, /deny mount,/);
    assert.match(apparmor, /deny \/sys\/\*\* rwklx/);
    assert.match(apparmor, /\/dev\/null rw/);
    assert.match(apparmor, /\/dev\/urandom r/);
    assert.doesNotMatch(apparmor, /deny \/dev\/\*\*/);
    assert.match(apparmor, /zentrix-runner ix/);
    assert.match(apparmor, /python3 ix/);
    assert.doesNotMatch(apparmor, /^\s*(?:network|capability|file),/m);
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
            nodeMetrics: { displayName: "Worker A", cpuCapacity: 16, memoryCapacityMiB: 32768, diskCapacityMiB: 102400 },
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

test("sandbox refuses to spawn when host preflight is incomplete", async () => {
    await assert.rejects(
        runSandbox({ imageDigest: `sha256:${"a".repeat(64)}`, kind: "test", input: "{}", timeoutMs: 1000 }),
        /Execution node preflight failed/
    );
});

test("sandbox refuses interactive execution until persistent sessions exist", async () => {
    await assert.rejects(
        runSandbox({ imageDigest: `sha256:${"a".repeat(64)}`, kind: "interactive", input: "{}", timeoutMs: 1000 }),
        /Persistent interactive sessions are not implemented/
    );
});

test("interactive and clean-test resource ceilings match the approved plan", () => {
    assert.equal(resourceLimits.interactive.timeoutMs, 60_000);
    assert.equal(resourceLimits.test.timeoutMs, 300_000);
    assert.equal(resourceLimits.interactive.memoryBytes, 1024 ** 3);
    assert.equal(resourceLimits.test.memoryBytes, 512 * 1024 ** 2);
    assert.equal(resourceLimits.test.maxOutputBytes, 1024 ** 2);
});
