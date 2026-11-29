-- Clamp Notebook interactive capacity to the revised maximum of eight sessions.
-- The current executor does not implement interactive session admission yet; this
-- setting is the fail-closed control-plane value for that future session manager.
insert into public.runtime_settings (setting_key, setting_value, description, updated_by, updated_at)
values (
    'interactive.session_limit',
    '{"value": 8}'::jsonb,
    'Maximum concurrent Notebook interactive sessions across execution nodes',
    null,
    now()
)
on conflict (setting_key) do update set
    setting_value = excluded.setting_value,
    description = excluded.description,
    updated_by = null,
    updated_at = now();

create or replace function public.admin_update_runtime_setting(p_setting_key text, p_setting_value jsonb, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if p_setting_key !~ '^[a-z0-9._-]{2,100}$'
       or p_setting_key ~* '(secret|token|password|credential|private[_-]?key|service[_-]?role|api[_-]?key)'
       or p_setting_value::text ~* '"[^"]*(secret|token|password|credential|private[_-]?key|service[_-]?role|api[_-]?key)[^"]*"[[:space:]]*:'
       or length(trim(coalesce(p_reason, ''))) = 0
       or octet_length(p_setting_value::text) > 32768 then
        raise exception 'Invalid runtime setting or audit reason' using errcode = '22023';
    end if;
    if p_setting_key = 'interactive.session_limit'
       and (jsonb_typeof(p_setting_value) is distinct from 'object'
            or coalesce(p_setting_value ->> 'value', '') !~ '^[1-8]$') then
        raise exception 'Interactive session limit must be an integer from 1 through 8' using errcode = '22023';
    end if;
    insert into public.runtime_settings (setting_key, setting_value, updated_by, updated_at)
    values (p_setting_key, p_setting_value, (select auth.uid()), now())
    on conflict (setting_key) do update set
        setting_value = excluded.setting_value,
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason)
    values ((select auth.uid()), 'runtime_setting_updated', 'runtime_setting', p_setting_key, 'success', p_reason);
end;
$$;

revoke all on function public.admin_update_runtime_setting(text, jsonb, text) from public, anon, authenticated;
grant execute on function public.admin_update_runtime_setting(text, jsonb, text) to authenticated;
