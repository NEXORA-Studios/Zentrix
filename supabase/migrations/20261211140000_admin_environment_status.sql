-- Administrator control for managed environment lifecycle.
--
-- admin_upsert_environment always writes 'unverified', and nothing else could
-- promote an environment to 'active'. Without this, execution stays disabled
-- no matter how many nodes are attested. The transition is explicit, requires
-- an admin reason, and is recorded in audit_events.

create function public.admin_set_environment_status(
    p_environment_key text,
    p_status text,
    p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_current_status text;
    v_image_digest text;
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if p_environment_key !~ '^[a-z0-9._-]{2,100}$'
       or p_status not in ('active', 'unverified', 'retired')
       or length(trim(coalesce(p_reason, ''))) not between 1 and 2000 then
        raise exception 'Invalid environment status change' using errcode = '22023';
    end if;

    select e.status, e.image_digest
      into v_current_status, v_image_digest
    from public.managed_environments e
    where e.environment_key = p_environment_key;
    if v_current_status is null then
        raise exception 'Environment is not registered' using errcode = 'P0002';
    end if;

    if p_status = 'active' and (v_image_digest is null or v_image_digest !~ '^sha256:[0-9a-f]{64}$') then
        raise exception 'Environment image digest is not pinned' using errcode = '55000';
    end if;

    update public.managed_environments e
    set status = p_status,
        retired_at = case
            when p_status = 'retired' then coalesce(e.retired_at, now())
            else null
        end
    where e.environment_key = p_environment_key;

    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason, details)
    values (
        (select auth.uid()),
        'managed_environment_status_changed',
        'managed_environment',
        p_environment_key,
        'success',
        trim(p_reason),
        jsonb_build_object('from', v_current_status, 'to', p_status)
    );
end;
$$;

revoke all on function public.admin_set_environment_status(text, text, text) from public, anon, authenticated;
grant execute on function public.admin_set_environment_status(text, text, text) to authenticated;
