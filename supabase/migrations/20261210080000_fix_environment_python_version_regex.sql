-- Fix the python_version guard in public.admin_upsert_environment.
--
-- The original body (20261115131445_moderator_management.sql) used
--     p_python_version !~ '^[0-9]+\\.[0-9]+(\\.[0-9]+)?$'
-- inside a dollar-quoted function body. Dollar quoting performs no escape
-- processing and standard_conforming_strings is on, so the regex the server
-- actually compiled was `^[0-9]+\\.+[0-9]+` — a literal backslash followed by
-- any character. No real version string ("3.12") ever matched, so every call
-- failed with 'Invalid managed environment configuration' (22023) and
-- administrators could not save a managed environment at all.
--
-- This migration only re-creates the function with the single-escaped regex.
-- Nothing else in the migration set contains an escaped backslash.

create or replace function public.admin_upsert_environment(
    p_environment_key text,
    p_display_name text,
    p_category text,
    p_python_version text,
    p_image_digest text,
    p_dependency_lock text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if p_environment_key !~ '^[a-z0-9._-]{2,100}$' or length(trim(p_display_name)) not between 1 and 160
       or p_category not in ('python_basic','data_analysis') or p_python_version !~ '^[0-9]+\.[0-9]+(\.[0-9]+)?$'
       or p_image_digest !~ '^sha256:[0-9a-f]{64}$' or length(p_dependency_lock) > 500000 then
        raise exception 'Invalid managed environment configuration' using errcode = '22023';
    end if;
    insert into public.managed_environments (environment_key, display_name, category, python_version, image_digest, dependency_lock, status, created_by)
    values (p_environment_key, trim(p_display_name), p_category, p_python_version, p_image_digest, p_dependency_lock, 'unverified', (select auth.uid()))
    on conflict (environment_key) do update set display_name = excluded.display_name, category = excluded.category,
        python_version = excluded.python_version, image_digest = excluded.image_digest, dependency_lock = excluded.dependency_lock,
        status = 'unverified', retired_at = null;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
    values ((select auth.uid()), 'managed_environment_saved', 'managed_environment', p_environment_key, 'success', jsonb_build_object('category', p_category, 'image_digest', p_image_digest));
end;
$$;

revoke all on function public.admin_upsert_environment(text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.admin_upsert_environment(text, text, text, text, text, text) to authenticated;
