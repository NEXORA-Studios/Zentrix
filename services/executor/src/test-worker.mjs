import { createClient } from "@supabase/supabase-js";
import process from "node:process";
import { runPreflight } from "./preflight.mjs";
import { runSandbox, resourceLimits } from "./sandbox-command.mjs";

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
const maxPublicOutputBytes = 64 * 1024;
const maxRunOutputChars = 30000;
const maxRunCells = 100;

/** The node can boot before DNS/Supabase is reachable; those failures must not stop the worker. */
export function isTransientNetworkError(error) {
    const message =
        error instanceof Error
            ? `${error.name}: ${error.message}`
            : typeof error === "string"
              ? error
              : `${error?.message ?? error}`;
    return /fetch failed|network|ECONNRESET|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|socket hang up|UND_ERR/i.test(message);
}

function readConfig() {
    const url = process.env.SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const nodeKey = process.env.ZENTRIX_EXECUTION_NODE_KEY;
    let parsedUrl;
    try {
        parsedUrl = new URL(url);
    } catch {
        throw new Error("Executor Supabase URL is invalid");
    }
    if (parsedUrl.protocol !== "https:") throw new Error("Executor requires an HTTPS Supabase endpoint");
    if (!serviceRoleKey || !nodeKey || !/^[a-z0-9._-]{2,100}$/.test(nodeKey)) {
        throw new Error("Executor server configuration is incomplete");
    }
    return { url: parsedUrl.toString(), serviceRoleKey, nodeKey };
}

export function classifySandboxResult(result) {
    if (result.containerCleanupFailed)
        return { status: "system_failure", score: null, publicResult: { reason: "container_cleanup_failed" } };
    if (result.aborted) return { status: "system_failure", score: null, publicResult: { reason: "worker_shutdown" } };
    if (result.timedOut) return { status: "timeout", score: 0, publicResult: { reason: "test_time_limit" } };
    if (result.outputLimited || result.oomKilled) {
        return {
            status: "resource_limit",
            score: 0,
            publicResult: { reason: result.outputLimited ? "output_limit" : "container_memory_limit" },
        };
    }
    if (result.code !== 0) return { status: "system_failure", score: null, publicResult: { reason: "runner_process_failed" } };
    return null;
}

export function normalizePublicResult(value) {
    if (
        !value ||
        typeof value !== "object" ||
        Array.isArray(value) ||
        Object.keys(value).length !== 1 ||
        !Array.isArray(value.public_tests) ||
        value.public_tests.length > 100
    ) {
        throw new Error("Runner result must contain only a bounded public_tests array");
    }
    const publicTests = value.public_tests.map((item) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) throw new Error("Public test entry must be an object");
        const keys = Object.keys(item);
        if (keys.length !== 2 || !keys.includes("name") || !keys.includes("passed"))
            throw new Error("Public test entry contains non-public fields");
        if (
            typeof item.name !== "string" ||
            item.name.length < 1 ||
            item.name.length > 80 ||
            typeof item.passed !== "boolean"
        ) {
            throw new Error("Public test entry has an invalid name or status");
        }
        return { name: item.name, passed: item.passed };
    });
    const sanitized = { public_tests: publicTests };
    if (Buffer.byteLength(JSON.stringify(sanitized)) > maxPublicOutputBytes)
        throw new Error("Runner result exceeded the public result limit");
    return sanitized;
}

export function normalizeRunResult(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Runner run result must be an object");
    const outputs = value.outputs;
    if (!Array.isArray(outputs) || outputs.length > maxRunCells)
        throw new Error("Runner run result has an invalid outputs array");

    let remaining = maxRunOutputChars;
    const normalized = outputs.map((item) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) throw new Error("Run output entry must be an object");
        const index = item.index;
        if (!Number.isSafeInteger(index) || index < 0 || index > 1000) throw new Error("Run output index is invalid");
        const stdout = typeof item.stdout === "string" ? item.stdout : "";
        const stderr = typeof item.stderr === "string" ? item.stderr : "";
        const stdoutBudget = Math.min(stdout.length, Math.max(0, Math.ceil(remaining / 2)));
        const stderrBudget = Math.min(stderr.length, Math.max(0, remaining - stdoutBudget));
        remaining = Math.max(0, remaining - stdoutBudget - stderrBudget);
        return {
            index,
            stdout: stdout.slice(0, stdoutBudget),
            stderr: stderr.slice(0, stderrBudget),
            failed: item.failed === true,
        };
    });
    return { outputs: normalized };
}

/** Lesson-check 编程题：每个题目的 runner 结果只保留分数与公开用例。 */
export function normalizeCheckQuestionResult(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Runner check result must be an object");
    if (value.status !== "passed" && value.status !== "failed") throw new Error("Runner returned an unknown status");
    const score = Number(value.score);
    if (!Number.isFinite(score) || score < 0 || score > 100) throw new Error("Runner returned an invalid score");
    const publicResult = normalizePublicResult(value.public_result);
    return { score, public_tests: publicResult.public_tests };
}

export async function runOne(
    {
        supabase,
        nodeKey,
        signal,
        heartbeat = async () => {},
        heartbeatIntervalMs = 30_000,
        sandbox = runSandbox,
        pollIntervalMs = 1000,
    },
    job
) {
    const imageDigest = job.environment_image_digest;
    if (!imageDigest) {
        await finish(supabase, nodeKey, job.test_run_id, "system_failure", null, { reason: "verified_image_unavailable" });
        return;
    }

    if (signal?.aborted) {
        await finish(supabase, nodeKey, job.test_run_id, "system_failure", null, { reason: "worker_shutdown" });
        return;
    }

    const controller = new AbortController();
    const onShutdown = () => controller.abort();
    signal?.addEventListener("abort", onShutdown, { once: true });
    let leaseRevoked = false;
    let checkingLease = false;
    let leaseTimer;
    let heartbeatTimer;
    let sendingHeartbeat = false;
    const checkLease = async () => {
        if (checkingLease || leaseRevoked) return;
        checkingLease = true;
        try {
            const { data, error } = await supabase.rpc("executor_test_lease_active", {
                p_node_key: nodeKey,
                p_test_run_id: job.test_run_id,
            });
            if (error || data !== true) {
                leaseRevoked = true;
                controller.abort();
            }
        } catch {
            leaseRevoked = true;
            controller.abort();
        } finally {
            checkingLease = false;
        }
    };

    let result;
    try {
        await checkLease();
        if (leaseRevoked) return;
        leaseTimer = setInterval(() => {
            void checkLease();
        }, pollIntervalMs);
        heartbeatTimer = setInterval(async () => {
            if (sendingHeartbeat || leaseRevoked) return;
            sendingHeartbeat = true;
            try {
                await heartbeat();
            } catch {
                leaseRevoked = true;
                controller.abort();
            } finally {
                sendingHeartbeat = false;
            }
        }, heartbeatIntervalMs);
        const input = JSON.stringify({
            kind: "test",
            snapshot: job.document_snapshot,
            test_config: job.test_config,
        });
        result = await sandbox({
            imageDigest,
            kind: "test",
            input,
            timeoutMs: resourceLimits.test.timeoutMs,
            signal: controller.signal,
        });
    } catch {
        if (!leaseRevoked)
            await finish(supabase, nodeKey, job.test_run_id, "system_failure", null, { reason: "sandbox_start_failed" });
        return;
    } finally {
        if (leaseTimer) clearInterval(leaseTimer);
        if (heartbeatTimer) clearInterval(heartbeatTimer);
        signal?.removeEventListener("abort", onShutdown);
    }
    if (leaseRevoked) return;

    const outcome = classifySandboxResult(result);
    if (outcome) {
        await finish(supabase, nodeKey, job.test_run_id, outcome.status, outcome.score, outcome.publicResult);
        return;
    }

    try {
        const parsed = JSON.parse(result.stdout);
        const publicResult = normalizePublicResult(parsed.public_result);
        if (parsed.status !== "passed" && parsed.status !== "failed") throw new Error("Runner returned an unknown status");
        const status = parsed.status;
        const score = Number(parsed.score);
        if (!Number.isFinite(score) || score < 0 || score > 100) throw new Error("Runner returned an invalid score");
        await finish(supabase, nodeKey, job.test_run_id, status, score, publicResult);
    } catch {
        await finish(supabase, nodeKey, job.test_run_id, "system_failure", null, { reason: "invalid_runner_result" });
    }
}

async function finish(supabase, nodeKey, testRunId, status, score, publicResult) {
    const { error } = await supabase.rpc("executor_finish_test", {
        p_node_key: nodeKey,
        p_test_run_id: testRunId,
        p_status: status,
        p_score: score,
        p_public_result: publicResult,
    });
    if (error?.code === "55000") return false;
    if (error) throw new Error(`Could not persist execution result: ${error.message}`);
    return true;
}

export async function runOneShot(
    {
        supabase,
        nodeKey,
        signal,
        heartbeat = async () => {},
        heartbeatIntervalMs = 30_000,
        sandbox = runSandbox,
        pollIntervalMs = 1000,
    },
    job
) {
    const imageDigest = job.environment_image_digest;
    if (!imageDigest) {
        await finishRun(supabase, nodeKey, job.run_id, "system_failure", { reason: "verified_image_unavailable" });
        return;
    }

    const controller = new AbortController();
    const onShutdown = () => controller.abort();
    signal?.addEventListener("abort", onShutdown, { once: true });
    let leaseRevoked = false;
    let heartbeatTimer;
    let leaseTimer;

    let result;
    try {
        leaseTimer = setInterval(async () => {
            if (leaseRevoked) return;
            try {
                const { data, error } = await supabase.rpc("executor_run_lease_active", {
                    p_node_key: nodeKey,
                    p_run_id: job.run_id,
                });
                if (error || data !== true) {
                    leaseRevoked = true;
                    controller.abort();
                }
            } catch {
                leaseRevoked = true;
                controller.abort();
            }
        }, pollIntervalMs);
        heartbeatTimer = setInterval(async () => {
            if (leaseRevoked) return;
            try {
                await heartbeat();
            } catch {
                leaseRevoked = true;
                controller.abort();
            }
        }, heartbeatIntervalMs);
        result = await sandbox({
            imageDigest,
            kind: "run",
            input: JSON.stringify({ kind: "run", snapshot: job.document, cell_index: job.cell_index ?? null }),
            timeoutMs: Math.min(resourceLimits.run.timeoutMs, Math.max(1, Number(job.max_runtime_seconds) || 60) * 1000),
            signal: controller.signal,
        });
    } catch {
        if (!leaseRevoked) await finishRun(supabase, nodeKey, job.run_id, "system_failure", { reason: "sandbox_start_failed" });
        return;
    } finally {
        if (leaseTimer) clearInterval(leaseTimer);
        if (heartbeatTimer) clearInterval(heartbeatTimer);
        signal?.removeEventListener("abort", onShutdown);
    }
    if (leaseRevoked) return;

    if (result.containerCleanupFailed) {
        await finishRun(supabase, nodeKey, job.run_id, "system_failure", { reason: "container_cleanup_failed" });
        return;
    }
    if (result.aborted) {
        await finishRun(supabase, nodeKey, job.run_id, "system_failure", { reason: "worker_shutdown" });
        return;
    }
    if (result.timedOut) {
        await finishRun(supabase, nodeKey, job.run_id, "timeout", { reason: "run_time_limit" });
        return;
    }
    if (result.outputLimited) {
        await finishRun(supabase, nodeKey, job.run_id, "resource_limit", { reason: "output_limit" });
        return;
    }
    if (result.oomKilled) {
        await finishRun(supabase, nodeKey, job.run_id, "resource_limit", { reason: "container_memory_limit" });
        return;
    }

    try {
        const parsed = JSON.parse(result.stdout);
        const outputs = normalizeRunResult(parsed);
        const status = parsed.status === "failed" ? "failed" : "completed";
        await finishRun(supabase, nodeKey, job.run_id, status, outputs);
    } catch {
        await finishRun(supabase, nodeKey, job.run_id, "system_failure", { reason: "invalid_runner_result" });
    }
}

async function finishRun(supabase, nodeKey, runId, status, result) {
    const { error } = await supabase.rpc("executor_finish_run", {
        p_node_key: nodeKey,
        p_run_id: runId,
        p_status: status,
        p_result: result,
    });
    if (error?.code === "55000") return false;
    if (error) throw new Error(`Could not persist run result: ${error.message}`);
    return true;
}

const CHECK_BUDGET_MS = 10 * 60 * 1000;
const CHECK_QUESTION_TIMEOUT_MS = 120_000;
const MAX_CHECK_QUESTIONS = 5;

async function finishCheck(supabase, nodeKey, checkRunId, status, result) {
    const { error } = await supabase.rpc("executor_finish_check", {
        p_node_key: nodeKey,
        p_check_run_id: checkRunId,
        p_status: status,
        p_result: result,
    });
    if (error?.code === "55000") return false;
    if (error) throw new Error(`Could not persist check result: ${error.message}`);
    return true;
}

/**
 * 一次 fail-closed 的判分运行：逐个编程题在 test 沙箱中执行，
 * 只保留每题分数与公开用例。任一沙箱平台故障都会让整次运行失败，
 * 学员可重试；超时/资源限制则按零分结案。
 */
export async function runLessonCheck(
    {
        supabase,
        nodeKey,
        signal,
        heartbeat = async () => {},
        heartbeatIntervalMs = 30_000,
        sandbox = runSandbox,
        pollIntervalMs = 1000,
        budgetMs = CHECK_BUDGET_MS,
    },
    job
) {
    const imageDigest = job.environment_image_digest;
    const checkRunId = job.check_run_id;
    const questions = Array.isArray(job.questions) ? job.questions : [];
    const answers = job.answers && typeof job.answers === "object" ? job.answers : {};

    if (!imageDigest) {
        await finishCheck(supabase, nodeKey, checkRunId, "system_failure", { reason: "verified_image_unavailable" });
        return;
    }
    if (questions.length < 1 || questions.length > MAX_CHECK_QUESTIONS) {
        await finishCheck(supabase, nodeKey, checkRunId, "system_failure", { reason: "invalid_runner_result" });
        return;
    }
    if (signal?.aborted) {
        await finishCheck(supabase, nodeKey, checkRunId, "system_failure", { reason: "worker_shutdown" });
        return;
    }

    const controller = new AbortController();
    const onShutdown = () => controller.abort();
    signal?.addEventListener("abort", onShutdown, { once: true });
    let leaseRevoked = false;
    let leaseTimer;
    let heartbeatTimer;
    let sendingHeartbeat = false;
    const checkLease = async () => {
        if (leaseRevoked) return;
        try {
            const { data, error } = await supabase.rpc("executor_check_lease_active", {
                p_node_key: nodeKey,
                p_check_run_id: checkRunId,
            });
            if (error || data !== true) {
                leaseRevoked = true;
                controller.abort();
            }
        } catch {
            leaseRevoked = true;
            controller.abort();
        }
    };

    const startedAt = Date.now();
    const results = {};
    try {
        await checkLease();
        if (leaseRevoked) return;
        leaseTimer = setInterval(() => {
            void checkLease();
        }, pollIntervalMs);
        heartbeatTimer = setInterval(async () => {
            if (sendingHeartbeat || leaseRevoked) return;
            sendingHeartbeat = true;
            try {
                await heartbeat();
            } catch {
                leaseRevoked = true;
                controller.abort();
            } finally {
                sendingHeartbeat = false;
            }
        }, heartbeatIntervalMs);

        for (const question of questions) {
            if (leaseRevoked) return;
            if (signal?.aborted) {
                await finishCheck(supabase, nodeKey, checkRunId, "system_failure", { reason: "worker_shutdown" });
                return;
            }
            const questionId = typeof question.id === "string" ? question.id : "";
            const code = typeof answers[questionId] === "string" ? answers[questionId] : "";
            const testConfig = question.test_config;
            if (!questionId || !testConfig || typeof testConfig !== "object" || Buffer.byteLength(code) > 1024 * 1024) {
                await finishCheck(supabase, nodeKey, checkRunId, "system_failure", { reason: "invalid_runner_result" });
                return;
            }
            const remaining = budgetMs - (Date.now() - startedAt);
            if (remaining <= 0) {
                await finishCheck(supabase, nodeKey, checkRunId, "timeout", { reason: "test_time_limit" });
                return;
            }
            const result = await sandbox({
                imageDigest,
                kind: "test",
                input: JSON.stringify({
                    kind: "test",
                    snapshot: { cells: [{ cell_type: "code", metadata: {}, source: code }] },
                    test_config: testConfig,
                }),
                timeoutMs: Math.min(CHECK_QUESTION_TIMEOUT_MS, remaining),
                signal: controller.signal,
            });
            if (leaseRevoked) return;

            const outcome = classifySandboxResult(result);
            if (outcome) {
                await finishCheck(supabase, nodeKey, checkRunId, outcome.status, outcome.publicResult);
                return;
            }
            try {
                results[questionId] = normalizeCheckQuestionResult(JSON.parse(result.stdout));
            } catch {
                await finishCheck(supabase, nodeKey, checkRunId, "system_failure", { reason: "invalid_runner_result" });
                return;
            }
        }

        await finishCheck(supabase, nodeKey, checkRunId, "completed", { questions: results });
    } catch {
        if (!leaseRevoked) {
            await finishCheck(supabase, nodeKey, checkRunId, "system_failure", { reason: "sandbox_start_failed" });
        }
    } finally {
        if (leaseTimer) clearInterval(leaseTimer);
        if (heartbeatTimer) clearInterval(heartbeatTimer);
        signal?.removeEventListener("abort", onShutdown);
    }
}

export async function runWorker({
    config,
    preflight = runPreflight,
    createSupabase = createClient,
    pause = sleep,
    signal,
    concurrency = Number(process.env.ZENTRIX_WORKER_CONCURRENCY ?? 4),
    sandbox,
} = {}) {
    const readiness = preflight();
    if (!readiness.ready) {
        const failed = readiness.checks.filter((check) => !check.passed).map((check) => check.id);
        throw new Error(`Executor preflight failed: ${failed.join(", ")}`);
    }
    if (!readiness.nodeMetrics) throw new Error("Executor preflight did not return node capacity data");
    const workerConfig = config ?? readConfig();

    const supabase = createSupabase(workerConfig.url, workerConfig.serviceRoleKey, {
        auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
    });
    let lastHeartbeatAt = 0;
    const sendHeartbeat = async () => {
        const { error } = await supabase.rpc("executor_heartbeat_node", {
            p_node_key: workerConfig.nodeKey,
            p_display_name: readiness.nodeMetrics.displayName,
            p_cpu_capacity: readiness.nodeMetrics.cpuCapacity,
            p_memory_capacity_mib: readiness.nodeMetrics.memoryCapacityMiB,
            p_disk_capacity_mib: readiness.nodeMetrics.diskCapacityMiB,
        });
        if (error) throw new Error(`Could not update executor heartbeat: ${error.message}`);
        lastHeartbeatAt = Date.now();
    };
    const heartbeatWithRetry = async () => {
        for (;;) {
            try {
                await sendHeartbeat();
                return;
            } catch (error) {
                if (!isTransientNetworkError(error) || signal?.aborted) throw error;
                process.stderr.write(
                    `Executor heartbeat failed transiently, retrying: ${error instanceof Error ? error.message : String(error)}\n`
                );
                await pause(5_000);
                if (signal?.aborted) return;
            }
        }
    };
    await heartbeatWithRetry();

    const slots = Math.max(1, Math.min(8, Math.trunc(concurrency) || 1));
    const inFlight = new Set();
    const context = {
        supabase,
        nodeKey: workerConfig.nodeKey,
        signal,
        heartbeat: heartbeatWithRetry,
        ...(sandbox ? { sandbox } : {}),
    };
    const dispatch = (promise) => {
        const tracked = promise
            .catch((error) => {
                process.stderr.write(`${error instanceof Error ? error.message : "job failed"}
`);
            })
            .finally(() => {
                inFlight.delete(tracked);
            });
        inFlight.add(tracked);
    };

    try {
        while (!signal?.aborted) {
            if (Date.now() - lastHeartbeatAt >= 30_000) await heartbeatWithRetry();

            if (inFlight.size >= slots) {
                await Promise.race(inFlight);
                continue;
            }

            const { data, error } = await supabase.rpc("executor_claim_next_test", { p_node_key: workerConfig.nodeKey });
            if (error) {
                if (error.code === "55000" || isTransientNetworkError(error)) {
                    await pause(5_000);
                    continue;
                }
                throw new Error(`Could not claim execution work: ${error.message}`);
            }
            const job = Array.isArray(data) ? data[0] : data;
            if (job) {
                dispatch(runOne(context, job));
                continue;
            }

            const checkClaim = await supabase.rpc("executor_claim_next_check", { p_node_key: workerConfig.nodeKey });
            if (checkClaim.error) {
                if (checkClaim.error.code === "55000" || isTransientNetworkError(checkClaim.error)) {
                    await pause(5_000);
                    continue;
                }
                throw new Error(`Could not claim check work: ${checkClaim.error.message}`);
            }
            const check = Array.isArray(checkClaim.data) ? checkClaim.data[0] : checkClaim.data;
            if (check) {
                dispatch(runLessonCheck(context, check));
                continue;
            }

            const runClaim = await supabase.rpc("executor_claim_next_run", { p_node_key: workerConfig.nodeKey });
            if (runClaim.error) {
                if (runClaim.error.code === "55000" || isTransientNetworkError(runClaim.error)) {
                    await pause(5_000);
                    continue;
                }
                throw new Error(`Could not claim run work: ${runClaim.error.message}`);
            }
            const run = Array.isArray(runClaim.data) ? runClaim.data[0] : runClaim.data;
            if (run) {
                dispatch(runOneShot(context, run));
                continue;
            }

            await promiseWithTimeout(pause(1_000), 1_000);
        }
    } finally {
        await Promise.allSettled([...inFlight]);
    }
}

function promiseWithTimeout(promise, ms) {
    return Promise.race([promise, new Promise((resolve) => setTimeout(resolve, ms))]);
}

if (process.argv[1]?.endsWith("test-worker.mjs")) {
    const controller = new AbortController();
    process.once("SIGINT", () => controller.abort());
    process.once("SIGTERM", () => controller.abort());
    runWorker({ signal: controller.signal }).catch((error) => {
        process.stderr.write(`${error instanceof Error ? error.message : "Executor worker failed"}\n`);
        process.exitCode = 1;
    });
}
