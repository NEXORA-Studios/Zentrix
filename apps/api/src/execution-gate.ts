import type { SupabaseClient } from "@supabase/supabase-js";

const environmentKeyPattern = /^[a-z0-9._-]{2,100}$/;
const heartbeatFreshnessMs = 90_000;

interface NodeRow {
    cpu_capacity: number | null;
    memory_capacity_mib: number | null;
    disk_capacity_mib: number | null;
    security_attested: boolean;
    seccomp_profile_digest: string | null;
    rootless_runtime: boolean;
    network_isolation_verified: boolean;
    read_only_root_verified: boolean;
    no_host_mounts_verified: boolean;
    resource_limits_verified: boolean;
}

/**
 * 执行可用性闸门：fail-closed。
 * 这里必须用 service_role 读取 execution_nodes（该表对 authenticated 无 grant）。
 */
export async function isExecutionAvailable(admin: SupabaseClient, environmentKey: string): Promise<boolean> {
    if (!environmentKeyPattern.test(environmentKey)) return false;

    try {
        const heartbeatAfter = new Date(Date.now() - heartbeatFreshnessMs).toISOString();
        const [{ data: environment, error: environmentError }, { data: nodes, error: nodesError }] = await Promise.all([
            admin.from("managed_environments").select("status").eq("environment_key", environmentKey).maybeSingle(),
            admin
                .from("execution_nodes")
                .select(
                    "node_key, cpu_capacity, memory_capacity_mib, disk_capacity_mib, security_attested, seccomp_profile_digest, rootless_runtime, network_isolation_verified, read_only_root_verified, no_host_mounts_verified, resource_limits_verified, last_security_check_at"
                )
                .eq("status", "healthy")
                .gte("last_heartbeat_at", heartbeatAfter)
                .gte("last_security_check_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
                .lte("last_security_check_at", new Date().toISOString()),
        ]);

        return (
            !environmentError &&
            !nodesError &&
            (environment as { status?: string } | null)?.status === "active" &&
            ((nodes ?? []) as NodeRow[]).some(
                (node) =>
                    (node.cpu_capacity ?? 0) >= 4 &&
                    (node.memory_capacity_mib ?? 0) >= 7680 &&
                    (node.disk_capacity_mib ?? 0) >= 24576 &&
                    node.security_attested &&
                    /^sha256:[0-9a-f]{64}$/.test(node.seccomp_profile_digest ?? "") &&
                    node.rootless_runtime &&
                    node.network_isolation_verified &&
                    node.read_only_root_verified &&
                    node.no_host_mounts_verified &&
                    node.resource_limits_verified
            )
        );
    } catch {
        return false;
    }
}
