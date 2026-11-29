-- Record whether the host can enforce cgroup v2 CPU quotas.
--
-- On some kernels (observed on the staging node, liquorix 7.3.4 in a VM) writes
-- to cpu.max and cpu.weight succeed but have no effect: four busy loops under a
-- one-core quota consumed 11.96s of CPU in 3s of wall clock. Memory and pids
-- limits still work. The operator accepted running without a hard CPU cap, so
-- the attestation records the measured value instead of pretending it passed.
--
-- resource_limits still requires the checks that do work (memory cap, pid cap,
-- non-root uid). CPU is reported separately and never counted as a pass.

alter table public.execution_nodes
    add column cpu_quota_enforced boolean not null default false;

create or replace function public.executor_attest_node(
    p_node_key text,
    p_seccomp_profile_digest text,
    p_checks jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_required text[] := array[
        'rootless_runtime',
        'network_isolation',
        'read_only_root',
        'no_host_mounts',
        'resource_limits',
        'seccomp_enforced'
    ];
    v_optional text[] := array['cpu_quota_enforced'];
    v_name text;
begin
    if coalesce(auth.role(), '') <> 'service_role' then
        raise exception 'Executor service role required' using errcode = '42501';
    end if;
    if p_node_key !~ '^[a-z0-9._-]{2,100}$'
       or p_seccomp_profile_digest !~ '^sha256:[0-9a-f]{64}$'
       or jsonb_typeof(p_checks) is distinct from 'object' then
        raise exception 'Invalid node attestation payload' using errcode = '22023';
    end if;
    foreach v_name in array v_required loop
        if jsonb_typeof(p_checks -> v_name) is distinct from 'boolean' or (p_checks ->> v_name)::boolean is not true then
            raise exception 'Required isolation check % did not pass', v_name using errcode = '22023';
        end if;
    end loop;
    if jsonb_typeof(p_checks -> 'cpu_quota_enforced') is distinct from 'boolean' then
        raise exception 'cpu_quota_enforced must be reported as a boolean' using errcode = '22023';
    end if;
    if exists (
        select 1 from jsonb_object_keys(p_checks) as keys(name)
        where keys.name <> all (v_required || v_optional)
    ) then
        raise exception 'Unexpected isolation check reported' using errcode = '22023';
    end if;

    update public.execution_nodes n
    set security_attested = true,
        rootless_runtime = true,
        network_isolation_verified = true,
        read_only_root_verified = true,
        no_host_mounts_verified = true,
        resource_limits_verified = true,
        cpu_quota_enforced = (p_checks ->> 'cpu_quota_enforced')::boolean,
        seccomp_profile_digest = p_seccomp_profile_digest,
        last_security_check_at = now(),
        updated_at = now()
    where n.node_key = p_node_key;
    if not found then
        raise exception 'Execution node is not registered' using errcode = 'P0002';
    end if;
end;
$$;

revoke all on function public.executor_attest_node(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.executor_attest_node(text, text, jsonb) to service_role;
