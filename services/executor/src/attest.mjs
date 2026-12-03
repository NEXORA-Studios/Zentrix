#!/usr/bin/env node
/**
 * Measure the isolation properties the database demands before a node may claim
 * work, then record them through the service-role-only `executor_attest_node`
 * RPC.
 *
 * Every check runs inside a real container that uses the same flags as the
 * sandbox. A failing probe aborts without attesting, so a node can never claim
 * work on a host that only looks correct in `docker info`.
 *
 *   node src/attest.mjs            # measure, attest when every check passes
 *   node src/attest.mjs --dry-run  # measure and print, never write
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";
import { createClient } from "@supabase/supabase-js";

const seccompPath = "/etc/zentrix/seccomp.json";
export const PROBE_IMAGE = process.env.ZENTRIX_PROBE_IMAGE ?? "alpine:3.20";
export const PROBE_MEMORY_MIB = 256;
export const PROBE_CPU_QUOTA = "25000 100000";
export const PROBE_PID_LIMIT = "64";
const sourceDirectory = dirname(fileURLToPath(import.meta.url));

export const PROBE_SCRIPT = [
    "set -u",
    "problems=''",
    'if ( : > /ephemeral-root-probe ) 2>/dev/null; then problems="$problems root-writable"; fi',
    'if ( echo ok > /workspace/.probe ) 2>/dev/null; then :; else problems="$problems workspace-readonly"; fi',
    'if unshare -U true 2>/dev/null; then problems="$problems seccomp-open"; fi',
    'if timeout 2 wget -q -O /dev/null http://1.1.1.1 2>/dev/null; then problems="$problems network-open"; fi',
    'echo "mem=$(cat /sys/fs/cgroup/memory.max 2>/dev/null || echo unknown)"',
    'echo "cpu=$(cat /sys/fs/cgroup/cpu.max 2>/dev/null || echo unknown)"',
    'echo "pids=$(cat /sys/fs/cgroup/pids.max 2>/dev/null || echo unknown)"',
    'echo "uid=$(id -u)"',
    'echo "problems=$problems"',
].join("\n");

export function buildProbeArgs({ image = PROBE_IMAGE, seccompProfile = seccompPath, workdir = "/workspace", cidFile } = {}) {
    return [
        "run",
        "--init",
        ...(cidFile ? [`--cidfile=${cidFile}`] : []),
        "--network=none",
        "--read-only",
        "--cap-drop=ALL",
        `--security-opt=seccomp=${seccompProfile}`,
        "--security-opt=no-new-privileges:true",
        "--user=65532:65532",
        `--memory=${PROBE_MEMORY_MIB}m`,
        `--memory-swap=${PROBE_MEMORY_MIB}m`,
        "--cpus=0.25",
        `--pids-limit=${PROBE_PID_LIMIT}`,
        `--workdir=${workdir}`,
        `--tmpfs=${workdir}:rw,noexec,nosuid,nodev,size=64m,uid=65532,gid=65532,mode=0700`,
        "--tmpfs=/tmp:rw,noexec,nosuid,nodev,size=16m,uid=65532,gid=65532,mode=0700",
        image,
        "sh",
        "-c",
        PROBE_SCRIPT,
    ];
}

/** Turn raw probe evidence into the attestation checks the RPC accepts. */
export function evaluateProbe({ stdout, mounts, binds, tmpfs, rootless }) {
    const output = String(stdout ?? "");
    const read = (key) => (output.match(new RegExp(`^${key}=(.*)$`, "m")) ?? [])[1]?.trim() ?? "";
    const problems = read("problems").split(/\s+/).filter(Boolean);

    const memoryMax = read("mem");
    const cpuMax = read("cpu").replace(/\s+/g, " ").trim();
    const pidsMax = read("pids");
    const uid = read("uid");

    const list = mounts ?? [];
    const mountTypes = list.map((mount) => mount.Type);
    const destinations = list.map((mount) => mount.Destination).sort();
    const bindCount = (binds ?? []).length;
    const tmpfsPaths = Object.keys(tmpfs ?? {}).sort();
    // Docker reports tmpfs mounts in HostConfig.Tmpfs, never in Mounts, so an
    // empty Mounts list alone proves nothing: require both workspace tmpfs
    // entries and zero bind mounts or named volumes.
    const noHostMounts =
        bindCount === 0 &&
        list.every((mount) => mount.Type === "tmpfs") &&
        tmpfsPaths.length === 2 &&
        tmpfsPaths[0] === "/tmp" &&
        tmpfsPaths[1] === "/workspace";

    return {
        rootless_runtime: rootless === true,
        network_isolation: !problems.includes("network-open"),
        read_only_root: !problems.includes("root-writable") && !problems.includes("workspace-readonly"),
        no_host_mounts: noHostMounts,
        // CPU quota is reported, not required: some kernels accept cpu.max
        // writes and ignore them. Memory and pid caps must still hold.
        resource_limits: memoryMax === String(PROBE_MEMORY_MIB * 1024 * 1024) && pidsMax === PROBE_PID_LIMIT && uid === "65532",
        cpu_quota_enforced: cpuMax === PROBE_CPU_QUOTA,
        seccomp_enforced: !problems.includes("seccomp-open"),
        evidence: { memoryMax, cpuMax, pidsMax, uid, problems, mountTypes, destinations, bindCount, tmpfsPaths },
    };
}

export function splitChecks(evaluated) {
    const {
        rootless_runtime,
        network_isolation,
        read_only_root,
        no_host_mounts,
        resource_limits,
        seccomp_enforced,
        cpu_quota_enforced,
    } = evaluated;
    return {
        rootless_runtime,
        network_isolation,
        read_only_root,
        no_host_mounts,
        resource_limits,
        seccomp_enforced,
        cpu_quota_enforced: cpu_quota_enforced === true,
    };
}

export function seccompDigest(contents) {
    return `sha256:${createHash("sha256").update(contents).digest("hex")}`;
}

export function buildClient(env = process.env) {
    const url = env.SUPABASE_URL;
    const key = env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");
    return createClient(url, key, { auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false } });
}

export function measure({ docker = (args) => execFileSync("docker", args, { encoding: "utf8" }) } = {}) {
    const info = JSON.parse(docker(["info", "--format", "{{json .}}"]));
    const rootless = (info.SecurityOptions ?? []).some((option) => /name=rootless/i.test(option));

    const directory = mkdtempSync(join(tmpdir(), "zentrix-attest-"));
    const cidFile = join(directory, "container-id");
    try {
        const stdout = docker(buildProbeArgs({ cidFile }));
        const containerId = readFileSync(cidFile, "utf8").trim();
        const raw = docker([
            "inspect",
            "--format",
            "{{json .Mounts}}|{{json .HostConfig.Binds}}|{{json .HostConfig.Tmpfs}}",
            containerId,
        ]).trim();
        const [mountsJson, bindsJson, tmpfsJson] = raw.split("|");
        docker(["rm", "--force", containerId]);
        return evaluateProbe({
            stdout,
            mounts: JSON.parse(mountsJson || "null"),
            binds: JSON.parse(bindsJson || "null"),
            tmpfs: JSON.parse(tmpfsJson || "null"),
            rootless,
        });
    } finally {
        rmSync(directory, { recursive: true, force: true });
    }
}

async function main() {
    const dryRun = process.argv.includes("--dry-run");
    const seccompContents = readFileSync(seccompPath, "utf8");
    const checkedIn = readFileSync(resolve(sourceDirectory, "../security/seccomp.json"), "utf8");
    const digest = seccompDigest(seccompContents);
    if (digest !== seccompDigest(checkedIn)) {
        throw new Error("Installed seccomp profile does not match the reviewed copy");
    }

    const evaluated = measure();
    const checks = splitChecks(evaluated);
    const failed = Object.entries(checks)
        .filter(([name, passed]) => name !== "cpu_quota_enforced" && !passed)
        .map(([name]) => name);

    process.stdout.write(`${JSON.stringify({ checks, evidence: evaluated.evidence, failed }, null, 2)}\n`);
    if (failed.length) {
        process.exitCode = 1;
        return;
    }
    if (dryRun) return;

    const nodeKey = process.env.ZENTRIX_EXECUTION_NODE_KEY;
    if (!nodeKey) throw new Error("ZENTRIX_EXECUTION_NODE_KEY is required");
    const { error } = await buildClient().rpc("executor_attest_node", {
        p_node_key: nodeKey,
        p_seccomp_profile_digest: digest,
        p_checks: checks,
    });
    if (error) throw new Error(`Could not record node attestation: ${error.message}`);
    process.stdout.write(`attested ${nodeKey}\n`);
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
    main().catch((error) => {
        process.stderr.write(`${error instanceof Error ? error.message : "Attestation failed"}\n`);
        process.exitCode = 1;
    });
}
