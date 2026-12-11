-- Evidence-based attestation for hidden pytest isolation.
--
-- executor_attest_node deliberately never sets hidden_test_isolation_verified;
-- this RPC is the separate gate. The executor may only set it after running the
-- hidden-pytest leak probe against the runner image that is currently pinned to
-- an active managed environment. The evidence keys are the probe results:
-- file_isolation, proc_memory, proc_environ, proc_fd.
--
-- The flag is tied to the runner digest. Changing managed_environments.image_digest
-- (or retiring the environment) requires running the probe again and re-attesting;
-- the deployment procedure resets the flag before pinning a new image.

alter table public.execution_nodes
    add column hidden_test_runner_digest text,
    add column hidden_test_verified_at timestamptz;

create function public.executor_attest_hidden_pytest(
    p_node_key text,
    p_runner_digest text,
    p_evidence jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_required text[] := array['file_isolation', 'proc_memory', 'proc_environ', 'proc_fd'];
    v_name text;
begin
    if coalesce(auth.role(), '') <> 'service_role' then
        raise exception 'Executor service role required' using errcode = '42501';
    end if;
    if p_node_key !~ '^[a-z0-9._-]{2,100}$'
       or p_runner_digest !~ '^sha256:[0-9a-f]{64}$'
       or jsonb_typeof(p_evidence) is distinct from 'object' then
        raise exception 'Invalid hidden pytest attestation' using errcode = '22023';
    end if;
    foreach v_name in array v_required loop
        if jsonb_typeof(p_evidence -> v_name) is distinct from 'boolean'
           or (p_evidence ->> v_name)::boolean is not true then
            raise exception 'Hidden pytest probe % did not pass', v_name using errcode = '22023';
        end if;
    end loop;
    if exists (
        select 1 from jsonb_object_keys(p_evidence) as keys(name)
        where keys.name <> all (v_required)
    ) then
        raise exception 'Unexpected hidden pytest probe result' using errcode = '22023';
    end if;
    if not exists (
        select 1
        from public.execution_nodes n
        join public.managed_environments e
          on e.image_digest = p_runner_digest and e.status = 'active'
        where n.node_key = p_node_key
    ) then
        raise exception 'Runner image is not pinned to an active environment' using errcode = '55000';
    end if;

    update public.execution_nodes n
    set hidden_test_isolation_verified = true,
        hidden_test_runner_digest = p_runner_digest,
        hidden_test_verified_at = now(),
        updated_at = now()
    where n.node_key = p_node_key;
    if not found then
        raise exception 'Execution node is not registered' using errcode = 'P0002';
    end if;

    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason, details)
    values (
        (select auth.uid()),
        'executor_hidden_pytest_attested',
        'execution_node',
        p_node_key,
        'success',
        null,
        jsonb_build_object('runner_digest', p_runner_digest, 'checks', v_required)
    );
end;
$$;

revoke all on function public.executor_attest_hidden_pytest(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.executor_attest_hidden_pytest(text, text, jsonb) to service_role;
