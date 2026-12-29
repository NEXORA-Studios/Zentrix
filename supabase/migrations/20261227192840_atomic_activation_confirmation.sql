-- Keep two-argument calls for teacher, personal, legacy and idempotent retries.
-- Remove the unchecked entry point rather than exposing an alternate overload.
drop function public.server_activate_role(uuid, public.app_role);
create function public.server_activate_role(
    p_user_id uuid, p_role public.app_role, p_confirmation jsonb default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
    a public.role_activations%rowtype;
    k public.registration_keys%rowtype;
    v_trial_end timestamptz;
    v_email text;
    v_subscription uuid;
    v_details jsonb;
    v_class public.classes%rowtype;
    v_preview jsonb;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Server activation role required' using errcode = '42501';
    end if;
    if p_user_id is null or p_role is null or p_role not in ('student', 'teacher') then
        raise exception 'Invalid role activation' using errcode = '22023';
    end if;
    select * into a from public.role_activations where user_id = p_user_id and role = p_role for update;
    if a.activated_at is not null or private.has_role(p_user_id, p_role) then
        update public.role_activations set activated_at = coalesce(activated_at, now())
        where user_id = p_user_id and role = p_role;
        return jsonb_build_object('role', p_role, 'already_active', true);
    end if;
    if a.user_id is null then raise exception 'Role activation is not available' using errcode = 'P0002'; end if;
    select email into v_email from public.profiles where user_id = p_user_id and status = 'active';
    if not found then raise exception 'Account is not active' using errcode = '42501'; end if;
    if p_role = 'student' then
        k := private.lock_registration_key(a.key_code);
        if k.class_id is distinct from a.class_id then
            raise exception 'Registration key is invalid' using errcode = '22023';
        end if;
        -- As in class_admission: lock organization before profile. The shared
        -- class lock also stabilizes the displayed name until admission commits.
        select * into strict v_class from public.classes where id = k.class_id for share;
        if v_class.workspace_type = 'organization' then
            perform 1 from public.organizations where id = v_class.organization_id for update;
            perform 1 from public.profiles where user_id = p_user_id for update;
            -- Separate statement after the locks: see any changes committed while waiting.
            v_preview := public.server_preview_student_activation(p_user_id);
            if v_preview is null or p_confirmation is distinct from v_preview then
                raise exception '入班或授权信息已变化，请刷新页面后重新确认。' using errcode = 'P0409';
            end if;
        elsif p_confirmation is not null then
            raise exception '入班信息已变化，请刷新页面后重新确认。' using errcode = 'P0409';
        end if;
        perform private.class_admission(k.class_id, p_user_id, 'key');
        update public.registration_keys set used_count = used_count + 1 where id = k.id;
        v_details := jsonb_build_object('role', 'student', 'class_id', k.class_id);
    else
        if v_email is null or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or v_email ~* '@app\.zentrix$' then
            raise exception 'Open accounts require a real email address' using errcode = '22023';
        end if;
        if exists (select from public.trial_grants where email = lower(v_email)) then
            raise exception 'This email has already used a trial' using errcode = '55000';
        end if;
        v_trial_end := now() + interval '7 days';
        insert into public.trial_grants(email, user_id, started_at, expires_at)
        values (lower(v_email), p_user_id, now(), v_trial_end);
        insert into public.subscriptions(owner_type, owner_id, plan_code, status, billing_cycle, source, started_at, current_period_end)
        values ('account', p_user_id, 'standard', 'trial', 'manual', 'trial', now(), v_trial_end) returning id into v_subscription;
        insert into public.subscription_members(subscription_id, user_id) values (v_subscription, p_user_id);
        v_details := jsonb_build_object('role', 'teacher', 'trial_expires_at', v_trial_end);
    end if;
    update public.role_activations set activated_at = now() where user_id = p_user_id and role = p_role;
    update public.profiles set role = p_role, role_activated = true, updated_at = now() where user_id = p_user_id;
    insert into public.user_roles(user_id, role) values (p_user_id, p_role) on conflict do nothing;
    insert into public.audit_events(actor_id, action, object_type, object_id, result, details)
    values (null, 'role_activated', 'profile', p_user_id::text, 'success', v_details);
    if p_role = 'teacher' then
        return jsonb_build_object('role', p_role, 'subscription_id', v_subscription,
            'trial_expires_at', v_trial_end, 'already_active', false);
    end if;
    return v_details || jsonb_build_object('already_active', false);
end;
$$;
revoke all on function public.server_activate_role(uuid, public.app_role, jsonb) from public, anon, authenticated;
grant execute on function public.server_activate_role(uuid, public.app_role, jsonb) to service_role;
