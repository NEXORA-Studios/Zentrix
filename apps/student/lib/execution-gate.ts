import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

const environmentKeyPattern = /^[a-z0-9._-]{2,100}$/;
const heartbeatFreshnessMs = 90_000;

export async function isExecutionAvailable(environmentKey: string): Promise<boolean> {
    if (!environmentKeyPattern.test(environmentKey)) return false;

    try {
        const admin = createAdminClient();
        const heartbeatAfter = new Date(Date.now() - heartbeatFreshnessMs).toISOString();
        const [{ data: environment, error: environmentError }, { data: nodes, error: nodesError }] = await Promise.all([
            admin.from("managed_environments").select("status").eq("environment_key", environmentKey).maybeSingle(),
            admin
                .from("execution_nodes")
                .select(
                    "node_key, cpu_capacity, memory_capacity_mib, disk_capacity_mib, security_attested, seccomp_profile_digest, apparmor_profile_digest, apparmor_profile_name, rootless_runtime, network_isolation_verified, read_only_root_verified, no_host_mounts_verified, resource_limits_verified, hidden_test_isolation_verified, last_security_check_at"
                )
                .eq("status", "healthy")
                .gte("last_heartbeat_at", heartbeatAfter)
                .gte("last_security_check_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
                .lte("last_security_check_at", new Date().toISOString()),
        ]);

        return (
            !environmentError &&
            !nodesError &&
            environment?.status === "active" &&
            (nodes ?? []).some(
                (node) =>
                    node.cpu_capacity >= 16 &&
                    node.memory_capacity_mib >= 32768 &&
                    node.disk_capacity_mib >= 102400 &&
                    node.security_attested &&
                    /^sha256:[0-9a-f]{64}$/.test(node.seccomp_profile_digest ?? "") &&
                    /^sha256:[0-9a-f]{64}$/.test(node.apparmor_profile_digest ?? "") &&
                    node.apparmor_profile_name === "zentrix-executor" &&
                    node.rootless_runtime &&
                    node.network_isolation_verified &&
                    node.read_only_root_verified &&
                    node.no_host_mounts_verified &&
                    node.resource_limits_verified &&
                    node.hidden_test_isolation_verified
            )
        );
    } catch {
        return false;
    }
}
