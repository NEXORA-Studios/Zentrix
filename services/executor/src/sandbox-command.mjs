import { randomUUID } from "node:crypto";
import { execFile, spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { promisify } from "node:util";
import { runPreflight } from "./preflight.mjs";

const GiB = 1024 ** 3;
const maxOutputBytes = 1024 * 1024;
const execFileAsync = promisify(execFile);
const dockerCommand = (args) =>
    execFileAsync("docker", args, { encoding: "utf8", timeout: 5000, windowsHide: true, maxBuffer: 64 * 1024 });

export function isMissingContainerError(error) {
    const message = String(error?.stderr ?? error?.message ?? "");
    return /no such (object|container)/i.test(message);
}

export function buildSandboxArgs({ imageDigest, kind, cidFile, executionId }) {
    if (!/^sha256:[0-9a-f]{64}$/.test(imageDigest)) throw new Error("A pinned SHA-256 environment image is required");
    if (kind !== "run" && kind !== "test") throw new Error("Unsupported sandbox kind");

    const memory = kind === "run" ? "256m" : "512m";
    const cpus = kind === "run" ? "0.25" : "0.5";
    const seconds = kind === "run" ? "60" : "300";
    return [
        "run",
        "--init",
        "-i",
        ...(cidFile ? [`--cidfile=${cidFile}`] : []),
        ...(executionId ? [`--label=zentrix.execution_id=${executionId}`] : []),
        "--network=none",
        "--read-only",
        "--cap-drop=ALL",
        "--security-opt=seccomp=/etc/zentrix/seccomp.json",
        "--security-opt=no-new-privileges:true",
        "--user=65532:65532",
        `--memory=${memory}`,
        `--memory-swap=${memory}`,
        `--cpus=${cpus}`,
        `--ulimit=cpu=${seconds}:${seconds}`,
        "--ulimit=nofile=128:128",
        "--ulimit=fsize=209715200:209715200",
        "--pids-limit=64",
        "--workdir=/workspace",
        "--tmpfs=/workspace:rw,noexec,nosuid,nodev,size=256m,uid=65532,gid=65532,mode=0700",
        "--tmpfs=/tmp:rw,noexec,nosuid,nodev,size=32m,uid=65532,gid=65532,mode=0700",
        "--env=PYTHONDONTWRITEBYTECODE=1",
        "--env=PYTHONNOUSERSITE=1",
        "--entrypoint=/usr/local/bin/zentrix-runner",
        imageDigest,
        kind,
    ];
}

export async function runSandbox({ imageDigest, kind, input, timeoutMs, signal }) {
    if (kind !== "run" && kind !== "test") throw new Error("Unsupported sandbox kind");
    const maximumTimeout = resourceLimits[kind].timeoutMs;
    if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > maximumTimeout) {
        throw new Error("Sandbox timeout exceeds the allowed limit");
    }
    const readiness = runPreflight();
    if (!readiness.ready) {
        const failures = readiness.checks.filter((check) => !check.passed).map((check) => check.id);
        throw new Error(`Execution node preflight failed: ${failures.join(", ")}`);
    }

    if (signal?.aborted) throw new Error("Sandbox execution was cancelled");
    const tempDirectory = await mkdtemp(join(tmpdir(), "zentrix-exec-"));
    const cidFile = join(tempDirectory, "container-id");
    const executionId = randomUUID();
    let child;
    let spawnError;
    let timedOut = false;
    let aborted = false;
    let outputLimited = false;
    let outputBytes = 0;
    let killPromise;
    let killRequested = false;
    const stdout = [];
    const stderr = [];

    const requestContainerKill = () => {
        killRequested = true;
        child?.kill("SIGKILL");
        if (!killPromise) {
            killPromise = (async () => {
                for (let attempt = 0; attempt < 40; attempt += 1) {
                    try {
                        const id = (await readFile(cidFile, "utf8")).trim();
                        if (/^[0-9a-f]{12,64}$/i.test(id)) {
                            await dockerCommand(["kill", id]).catch(() => {});
                            return;
                        }
                    } catch {
                        await new Promise((resolve) => setTimeout(resolve, 50));
                    }
                }
                const listed = await dockerCommand([
                    "ps",
                    "--all",
                    "--quiet",
                    "--no-trunc",
                    "--filter",
                    `label=zentrix.execution_id=${executionId}`,
                ]);
                for (const id of listed.stdout
                    .split(/\r?\n/)
                    .map((value) => value.trim())
                    .filter((value) => /^[0-9a-f]{12,64}$/i.test(value))) {
                    await dockerCommand(["kill", id]).catch(() => {});
                }
            })().catch(() => {});
        }
    };

    try {
        const result = await new Promise((resolve) => {
            const args = buildSandboxArgs({ imageDigest, kind, cidFile, executionId });
            child = spawn("docker", args, { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
            const onAbort = () => {
                aborted = true;
                requestContainerKill();
            };
            signal?.addEventListener("abort", onAbort, { once: true });
            if (signal?.aborted) onAbort();
            const timer = setTimeout(() => {
                timedOut = true;
                requestContainerKill();
            }, timeoutMs);

            const collect = (target, chunk) => {
                const remaining = Math.max(0, maxOutputBytes - outputBytes);
                const accepted = chunk.subarray(0, remaining);
                if (accepted.length) target.push(accepted);
                outputBytes += accepted.length;
                if (accepted.length !== chunk.length) {
                    outputLimited = true;
                    requestContainerKill();
                }
            };

            child.stdout.on("data", (chunk) => collect(stdout, chunk));
            child.stderr.on("data", (chunk) => collect(stderr, chunk));
            child.once("error", (error) => {
                spawnError = error;
            });
            child.once("close", (code, childSignal) => {
                clearTimeout(timer);
                signal?.removeEventListener("abort", onAbort);
                resolve({ code, signal: childSignal });
            });
            child.stdin.on("error", () => {});
            child.stdin.end(input);
        });

        if (killPromise) await killPromise;
        let oomKilled = false;
        let containerCleanupFailed = false;
        const containerIds = new Set();
        try {
            const cid = (await readFile(cidFile, "utf8")).trim();
            if (!/^[0-9a-f]{12,64}$/i.test(cid)) throw new Error("Invalid container id file");
            containerIds.add(cid);
        } catch (error) {
            if (error && typeof error === "object" && "code" in error && error.code !== "ENOENT") containerCleanupFailed = true;
        }

        const listLabeledContainers = async () => {
            const listed = await dockerCommand([
                "ps",
                "--all",
                "--quiet",
                "--no-trunc",
                "--filter",
                `label=zentrix.execution_id=${executionId}`,
            ]);
            const ids = listed.stdout
                .split(/\r?\n/)
                .map((value) => value.trim())
                .filter(Boolean);
            if (ids.some((id) => !/^[0-9a-f]{12,64}$/i.test(id))) throw new Error("Invalid labeled container id");
            return ids;
        };

        let consecutiveEmptyLists = 0;
        for (let attempt = 0; attempt < (killRequested ? 3 : 1); attempt += 1) {
            try {
                const ids = await listLabeledContainers();
                for (const id of ids) containerIds.add(id);
                if (ids.length === 0) consecutiveEmptyLists += 1;
                else consecutiveEmptyLists = 0;
            } catch {
                containerCleanupFailed = true;
                break;
            }
            if (killRequested && consecutiveEmptyLists < 3) await new Promise((resolve) => setTimeout(resolve, 100));
        }
        if (killRequested && consecutiveEmptyLists < 3) containerCleanupFailed = true;

        for (const id of containerIds) {
            try {
                const inspected = await dockerCommand(["inspect", "--format", "{{json .State}}", id]);
                oomKilled ||= JSON.parse(inspected.stdout).OOMKilled === true;
            } catch (error) {
                if (!isMissingContainerError(error)) containerCleanupFailed = true;
            }
            try {
                await dockerCommand(["rm", "--force", id]);
            } catch (error) {
                if (!isMissingContainerError(error)) containerCleanupFailed = true;
            }
        }
        if (killRequested && !containerIds.size && consecutiveEmptyLists < 3) containerCleanupFailed = true;
        if (spawnError) throw spawnError;
        return {
            ...result,
            timedOut,
            aborted,
            outputLimited,
            oomKilled,
            containerCleanupFailed,
            stdout: Buffer.concat(stdout).toString("utf8"),
            stderr: Buffer.concat(stderr).toString("utf8"),
        };
    } finally {
        await rm(tempDirectory, { recursive: true, force: true });
    }
}

export const resourceLimits = Object.freeze({
    run: { memoryBytes: 256 * 1024 ** 2, cpuCores: 0.25, timeoutMs: 60_000, maxOutputBytes },
    test: { memoryBytes: GiB / 2, cpuCores: 0.5, timeoutMs: 300_000, maxOutputBytes },
});
