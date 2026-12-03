import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, statfsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";

const GiB = 1024 ** 3;
const sourceDirectory = dirname(fileURLToPath(import.meta.url));
const sha256 = (value) => `sha256:${createHash("sha256").update(value).digest("hex")}`;

function parseRuntimeFeatures(dockerInfo) {
    const featureString = dockerInfo.Runtimes?.runc?.status?.["org.opencontainers.runtime-spec.features"];
    if (typeof featureString !== "string") return {};
    try {
        return JSON.parse(featureString);
    } catch {
        return {};
    }
}

export function assessNode({
    platform,
    uid,
    dockerInfo,
    diskBytes,
    availableDiskBytes,
    seccompProfile,
    seccompProfileDigest,
    expectedSeccompProfileDigest,
}) {
    const securityOptions = dockerInfo?.SecurityOptions ?? [];
    const features = parseRuntimeFeatures(dockerInfo ?? {});
    const deniedCalls = new Set(
        (seccompProfile?.syscalls ?? []).filter((rule) => rule.action === "SCMP_ACT_ERRNO").flatMap((rule) => rule.names ?? [])
    );
    const checks = [
        {
            id: "linux-host",
            passed:
                platform === "linux" && dockerInfo?.OSType === "linux" && !/desktop/i.test(dockerInfo?.OperatingSystem ?? ""),
        },
        { id: "non-root-agent", passed: Number.isInteger(uid) && uid > 0 },
        { id: "architecture", passed: ["x86_64", "amd64"].includes(dockerInfo?.Architecture) },
        { id: "cpu-capacity", passed: Number(dockerInfo?.NCPU) >= 4 },
        { id: "memory-capacity", passed: Number(dockerInfo?.MemTotal) >= 7680 * 1024 ** 2 },
        { id: "disk-capacity", passed: diskBytes >= 24 * GiB && availableDiskBytes >= 16 * GiB },
        { id: "cgroup-v2", passed: dockerInfo?.CgroupVersion === "2" },
        { id: "rootless-daemon", passed: securityOptions.some((item) => /name=rootless/i.test(item)) },
        {
            id: "seccomp-enabled",
            passed: securityOptions.some((item) => /name=seccomp/i.test(item)) && features.linux?.seccomp?.enabled === true,
        },
        {
            id: "seccomp-profile",
            passed:
                seccompProfile?.defaultAction === "SCMP_ACT_ALLOW" &&
                seccompProfile?.architectures?.includes("SCMP_ARCH_X86_64") &&
                ["mount", "ptrace", "bpf", "setns", "unshare", "keyctl", "perf_event_open", "userfaultfd"].every((name) =>
                    deniedCalls.has(name)
                ) &&
                seccompProfileDigest === expectedSeccompProfileDigest,
        },
    ];
    return { ready: checks.every((check) => check.passed), checks };
}

function collectLocalFacts() {
    if (process.platform !== "linux") {
        return {
            platform: process.platform,
            uid: typeof process.getuid === "function" ? process.getuid() : null,
            dockerInfo: null,
            diskBytes: 0,
            availableDiskBytes: 0,
            seccompProfile: null,
        };
    }

    const dockerInfo = JSON.parse(
        execFileSync("docker", ["info", "--format", "{{json .}}"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] })
    );
    const dockerRoot = dockerInfo.DockerRootDir;
    const disk = statfsSync(dockerRoot);
    const seccompPath = "/etc/zentrix/seccomp.json";
    const seccompContents = readFileSync(seccompPath, "utf8");
    const checkedInSeccompContents = readFileSync(resolve(sourceDirectory, "../security/seccomp.json"), "utf8");
    return {
        platform: process.platform,
        uid: process.getuid(),
        dockerInfo,
        diskBytes: Number(disk.bsize * disk.blocks),
        availableDiskBytes: Number(disk.bsize * disk.bavail),
        seccompProfile: JSON.parse(seccompContents),
        seccompProfileDigest: sha256(seccompContents),
        expectedSeccompProfileDigest: sha256(checkedInSeccompContents),
    };
}

export function runPreflight() {
    try {
        const facts = collectLocalFacts();
        const assessment = assessNode(facts);
        const nodeMetrics = facts.dockerInfo
            ? {
                  displayName: facts.dockerInfo.Name || facts.dockerInfo.OperatingSystem || "ZENTRIX executor",
                  cpuCapacity: Number(facts.dockerInfo.NCPU),
                  memoryCapacityMiB: Math.floor(Number(facts.dockerInfo.MemTotal) / 1024 ** 2),
                  diskCapacityMiB: Math.floor(facts.diskBytes / 1024 ** 2),
              }
            : null;
        return { ...assessment, nodeMetrics };
    } catch (error) {
        return {
            ready: false,
            checks: [
                {
                    id: "preflight-readable",
                    passed: false,
                    detail: error instanceof Error ? error.message : "Unknown preflight error",
                },
            ],
        };
    }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
    const result = runPreflight();
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    if (!result.ready) process.exitCode = 1;
}
