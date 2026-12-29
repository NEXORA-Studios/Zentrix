-- A04. Existing rows and the two-argument Console RPC stay legacy. An explicit
-- workspace is never inferred from the caller's currently selected organization.
alter table public.classes
    add column workspace_type text not null default 'legacy',
    add column personal_owner_id uuid references public.profiles(user_id) on delete restrict,
    add column organization_id uuid references public.organizations(id) on delete restrict,
    add constraint classes_workspace_check check (
        (workspace_type = 'legacy' and personal_owner_id is null and organization_id is null) or
        (workspace_type = 'personal' and personal_owner_id is not null and organization_id is null) or
        (workspace_type = 'organization' and personal_owner_id is null and organization_id is not null)
    );
create index classes_organization_idx on public.classes(organization_id) where organization_id is not null;
create index classes_personal_owner_idx on public.classes(personal_owner_id) where personal_owner_id is not null;

create function private.guard_class_workspace() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
    if (new.workspace_type, new.personal_owner_id, new.organization_id) is distinct from
       (old.workspace_type, old.personal_owner_id, old.organization_id) then
        raise exception 'Class workspace is fixed at creation' using errcode = '22023';
    end if;
    return new;
end;
$$;
revoke all on function private.guard_class_workspace() from public, anon, authenticated;
create trigger classes_workspace_fixed before update of workspace_type, personal_owner_id, organization_id
    on public.classes for each row execute function private.guard_class_workspace();

-- A removed row may be re-used by admin_set_organization_member. Never carry
-- forward the provenance of its prior membership. Existing rows remain unknown.
alter table public.organization_members add column join_source text not null default 'unknown'
    check (join_source in ('unknown', 'manual', 'key'));
alter table public.organization_members alter column join_source set default 'manual';
create function private.reset_membership_source() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
    -- Console upserts only set removed_at; they must not inherit a prior Key.
    -- A Key upsert explicitly supplies its source when restoring a removed row.
    if new.removed_at is not null then
        new.join_source := 'unknown';
    elsif new.join_source is not distinct from old.join_source then
        new.join_source := 'manual';
    end if;
    return new;
end;
$$;
revoke all on function private.reset_membership_source() from public, anon, authenticated;
create trigger organization_members_reset_source before update of removed_at on public.organization_members
    for each row execute function private.reset_membership_source();

create function private.create_workspace_class(p_name text, p_timezone text, p_teacher_id uuid,
    p_workspace_type text, p_organization_id uuid)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
    v_class uuid;
begin
    if length(trim(coalesce(p_name, ''))) not between 1 and 120
       or not exists (select from pg_catalog.pg_timezone_names where name = p_timezone)
       or p_workspace_type is null or p_workspace_type not in ('personal', 'organization')
       or (p_workspace_type = 'organization') <> (p_organization_id is not null) then
        raise exception 'Invalid class name, timezone or workspace' using errcode = '22023';
    end if;
    if p_organization_id is not null then
        perform 1 from public.organizations where id = p_organization_id for update;
        if not found or not exists (select from public.organization_members where organization_id = p_organization_id
            and user_id = p_teacher_id and removed_at is null) then
            raise exception 'Teacher must belong to this organization' using errcode = '42501';
        end if;
    end if;
    perform 1 from public.profiles where user_id = p_teacher_id and status = 'active' for update;
    if not found or not private.has_role(p_teacher_id, 'teacher') then
        raise exception 'Active teacher required' using errcode = '42501';
    end if;
    if p_workspace_type = 'personal' then
        perform public.server_sync_account_pause(p_teacher_id);
    end if;
    perform 1 from public.subscriptions where owner_type = case when p_workspace_type = 'personal'
        then 'account'::public.subscription_owner_type else 'organization'::public.subscription_owner_type end
        and owner_id = coalesce(p_organization_id, p_teacher_id) and status in ('trial', 'active')
        and (current_period_end is null or current_period_end > now()) for update;
    if not found then raise exception 'Active workspace subscription required' using errcode = '55000'; end if;

    insert into public.classes(name, timezone, workspace_type, personal_owner_id, organization_id)
    values (trim(p_name), p_timezone, p_workspace_type,
        case when p_workspace_type = 'personal' then p_teacher_id end, p_organization_id)
    returning id into v_class;
    insert into public.class_teachers(class_id, teacher_id) values (v_class, p_teacher_id);
    insert into public.audit_events(actor_id, action, object_type, object_id, result, details)
    values (auth.uid(), 'class_created', 'class', v_class::text, 'success',
        jsonb_build_object('timezone', p_timezone, 'teacher_id', p_teacher_id,
            'workspace_type', p_workspace_type, 'organization_id', p_organization_id));
    return v_class;
end;
$$;
revoke all on function private.create_workspace_class(text,text,uuid,text,uuid) from public, anon, authenticated;

create function public.teacher_create_class(p_name text, p_timezone text, p_workspace_type text, p_organization_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
begin
    if auth.uid() is null or not private.is_active_teacher() then
        raise exception 'Active teacher required' using errcode = '42501';
    end if;
    return private.create_workspace_class(p_name, p_timezone, auth.uid(), p_workspace_type, p_organization_id);
end;
$$;
create function public.admin_create_class(p_name text, p_timezone text, p_teacher_id uuid,
    p_workspace_type text, p_organization_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
begin
    if auth.uid() is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    return private.create_workspace_class(p_name, p_timezone, p_teacher_id, p_workspace_type, p_organization_id);
end;
$$;
revoke all on function public.teacher_create_class(text,text,text,uuid),
    public.admin_create_class(text,text,uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.teacher_create_class(text,text,text,uuid),
    public.admin_create_class(text,text,uuid,text,uuid) to authenticated;

-- Key checks are repeated at activation: registration does not reserve a seat.
create function private.lock_registration_key(p_code text) returns public.registration_keys
language plpgsql security invoker set search_path = '' as $$
declare
    k public.registration_keys%rowtype;
begin
    if p_code is null or p_code !~ '^[A-Z0-9]{6,16}$' then
        raise exception 'A valid registration key is required' using errcode = '22023';
    end if;
    select * into k from public.registration_keys where code = p_code for update;
    if not found then raise exception 'Registration key is invalid' using errcode = '22023'; end if;
    if k.revoked_at is not null then raise exception 'Registration key has been revoked' using errcode = '22023'; end if;
    if k.expires_at <= now() then raise exception 'Registration key has expired' using errcode = '22023'; end if;
    if k.used_count >= k.max_uses then raise exception 'Registration key has no remaining uses' using errcode = '22023'; end if;
    return k;
end;
$$;
revoke all on function private.lock_registration_key(text) from public, anon, authenticated;

-- Shared by registration, activation and Console. A precheck takes the same
-- capacity lock but does not mutate anything. Expiry affects write access,
-- not admission with a valid key. Only legacy classes consult class_teachers.
create function private.class_admission(p_class uuid, p_student uuid, p_mode text)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
    c public.classes%rowtype;
    v_subscription uuid;
    v_limit integer;
    v_membership uuid;
    v_member boolean;
begin
    if p_mode is null or p_mode not in ('precheck', 'key', 'manual') then
        raise exception 'Invalid admission mode' using errcode = '22023';
    end if;
    select * into c from public.classes where id = p_class;
    if not found then raise exception 'Class not found' using errcode = 'P0002'; end if;
    if c.workspace_type = 'organization' then
        -- Same organization row lock as capacity approval and direct membership changes.
        select seat_limit into v_limit from public.organizations where id = c.organization_id for update;
    end if;
    if p_mode <> 'precheck' then
        perform 1 from public.profiles where user_id = p_student and status = 'active' for update;
        if not found then raise exception 'Account is not active' using errcode = '42501'; end if;
    end if;

    if c.workspace_type = 'organization' then
        select exists (select from public.organization_members where organization_id = c.organization_id
            and user_id = p_student and removed_at is null) into v_member;
        if not v_member and v_limit is not null and (select count(*) from public.organization_members
            where organization_id = c.organization_id and removed_at is null) >= v_limit then
            raise exception '组织席位已满（最多 % 个账号）', v_limit using errcode = '55000';
        end if;
        if p_mode = 'precheck' then return null; end if;
        perform public.server_sync_account_pause(p_student);
        if not v_member then
            insert into public.organization_members(organization_id, user_id, join_source)
            values (c.organization_id, p_student, p_mode)
            on conflict (organization_id, user_id) do update set removed_at = null,
                created_at = now(), join_source = excluded.join_source;
            insert into public.audit_events(actor_id, action, object_type, object_id, result, details)
            values (case when p_mode = 'manual' then auth.uid() end, 'organization_member_assigned',
                'organization', c.organization_id::text, 'success',
                jsonb_build_object('user_id', p_student, 'class_id', p_class, 'source', p_mode));
            perform public.server_sync_account_pause(p_student);
        end if;
    else
        select s.id, p.seat_limit into v_subscription, v_limit
        from public.subscriptions s join public.plans p on p.code = s.plan_code
        where s.owner_type = 'account' and (s.owner_id = c.personal_owner_id or
            (c.workspace_type = 'legacy' and exists (select from public.class_teachers ct
                where ct.class_id = p_class and ct.teacher_id = s.owner_id)))
        order by (s.status in ('trial', 'active', 'paused')) desc, s.created_at desc, s.id desc
        limit 1 for update of s;
        if v_subscription is null and c.workspace_type = 'personal' then
            raise exception 'Personal subscription not found' using errcode = '55000';
        end if;
        if v_subscription is not null and not exists (select from public.subscription_members
            where subscription_id = v_subscription and user_id = p_student and removed_at is null) then
            if v_limit is not null and (select count(*) from public.subscription_members
                where subscription_id = v_subscription and removed_at is null) >= v_limit then
                raise exception '班级席位已满（最多 % 个账号），请联系老师升级订阅', v_limit using errcode = '55000';
            end if;
            if p_mode <> 'precheck' then
                insert into public.subscription_members(subscription_id, user_id) values (v_subscription, p_student)
                on conflict (subscription_id, user_id) do update set removed_at = null;
            end if;
        end if;
        if p_mode = 'precheck' then return null; end if;
    end if;
    insert into public.class_memberships(class_id, student_id) values (p_class, p_student)
    on conflict (class_id, student_id) do update set removed_at = null returning id into v_membership;
    return v_membership;
end;
$$;
revoke all on function private.class_admission(uuid,uuid,text) from public, anon, authenticated;

create or replace function public.admin_set_class_member(p_class_id uuid, p_student_id uuid, p_assign boolean, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
    c public.classes%rowtype;
    v_membership uuid;
begin
    if auth.uid() is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if p_assign is null or length(trim(coalesce(p_reason, ''))) = 0 then
        raise exception 'Assignment and reason are required' using errcode = '22023';
    end if;
    if not private.has_role(p_student_id, 'student') or not exists (select from public.profiles
        where user_id = p_student_id and status = 'active') then
        raise exception 'Active student account required' using errcode = '22023';
    end if;
    if p_assign then
        v_membership := private.class_admission(p_class_id, p_student_id, 'manual');
    else
        select * into c from public.classes where id = p_class_id;
        if c.organization_id is not null then
            perform 1 from public.organizations where id = c.organization_id for update;
        end if;
        perform 1 from public.profiles where user_id = p_student_id for update;
        update public.class_memberships set removed_at = now()
        where class_id = p_class_id and student_id = p_student_id and removed_at is null returning id into v_membership;
        if not found then raise exception 'Class membership not found' using errcode = 'P0002'; end if;

        if c.workspace_type = 'organization' then
            -- Roles here are scoped: a teacher or manager in a different org is unrelated.
            perform 1 from public.organization_members where organization_id = c.organization_id
                and user_id = p_student_id and removed_at is null and join_source = 'key' and not is_manager for update;
            if found and not exists (select from public.class_memberships cm join public.classes other on other.id = cm.class_id
                where cm.student_id = p_student_id and cm.removed_at is null and other.organization_id = c.organization_id)
                and not exists (select from public.class_teachers ct join public.classes taught on taught.id = ct.class_id
                    where ct.teacher_id = p_student_id and taught.organization_id = c.organization_id) then
                perform public.admin_set_organization_member(c.organization_id, p_student_id, false, p_reason);
            end if;
        else
            update public.subscription_members sm set removed_at = now() from public.subscriptions s
            where sm.subscription_id = s.id and sm.user_id = p_student_id and sm.removed_at is null
              and s.owner_type = 'account' and s.owner_id <> p_student_id
              and (s.owner_id = c.personal_owner_id or (c.workspace_type = 'legacy' and exists (
                  select from public.class_teachers ct where ct.class_id = c.id and ct.teacher_id = s.owner_id)))
              and not exists (select from public.class_memberships cm join public.classes other on other.id = cm.class_id
                  where cm.student_id = p_student_id and cm.removed_at is null and (other.personal_owner_id = s.owner_id
                      or (other.workspace_type = 'legacy' and exists (select from public.class_teachers ct
                          where ct.class_id = other.id and ct.teacher_id = s.owner_id))));
        end if;
    end if;
    insert into public.audit_events(actor_id, action, object_type, object_id, result, reason, details)
    values (auth.uid(), case when p_assign then 'class_student_assigned' else 'class_student_removed' end,
        'class_membership', v_membership::text, 'success', p_reason,
        jsonb_build_object('class_id', p_class_id, 'student_id', p_student_id));
end;
$$;

-- Read only the pending activation bound to the API-authenticated account. No
-- key, other members or billing details are exposed in the preview.
create function public.server_preview_student_activation(p_user_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
    select jsonb_build_object('class_id', c.id, 'class_name', c.name, 'workspace_type', c.workspace_type,
        'organization_id', o.id, 'organization_name', o.name, 'already_member', m.user_id is not null,
        'organization_active', os.id is not null, 'will_pause_personal', os.id is not null and exists (
            select from public.subscriptions s where s.owner_type = 'account' and s.owner_id = p_user_id
              and s.status in ('active', 'trial') and (s.current_period_end is null or s.current_period_end > now())))
    from public.role_activations a join public.classes c on c.id = a.class_id
    left join public.organizations o on o.id = c.organization_id
    left join public.organization_members m on m.organization_id = o.id and m.user_id = a.user_id and m.removed_at is null
    left join public.subscriptions os on os.owner_type = 'organization' and os.owner_id = o.id
        and os.status in ('active','trial') and (os.current_period_end is null or os.current_period_end > now())
    where a.user_id = p_user_id and a.role = 'student' and a.activated_at is null;
$$;
revoke all on function public.server_preview_student_activation(uuid) from public, anon, authenticated;
grant execute on function public.server_preview_student_activation(uuid) to service_role;

-- Preserve the public signatures, Auth checks and teacher trial flow. Only
-- student registration/activation use the common workspace admission helper.
create or replace function public.server_complete_registration(
    p_user_id uuid, p_username text, p_display_name text, p_email text,
    p_primary_role public.app_role, p_key_code text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
    k public.registration_keys%rowtype;
begin
    if auth.role() is distinct from 'service_role' then
        raise exception 'Server registration role required' using errcode = '42501';
    end if;
    if p_user_id is null or p_username is null or p_username !~ '^[a-z0-9._-]{3,40}$'
       or length(trim(coalesce(p_display_name, ''))) not between 1 and 80
       or p_primary_role is null or p_primary_role not in ('teacher', 'student') then
        raise exception 'Invalid registration details' using errcode = '22023';
    end if;
    if p_primary_role = 'teacher' then
        if p_email is null or p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or p_email ~* '@app\.zentrix$' then
            raise exception 'Open accounts require a real email address' using errcode = '22023';
        end if;
    elsif p_email is not null then
        raise exception 'Unified accounts do not use an email' using errcode = '22023';
    end if;
    if exists (select from public.profiles where username = p_username) then
        raise exception 'Username is already taken' using errcode = '22023';
    end if;
    if p_email is not null and exists (select from public.profiles where lower(email) = lower(p_email)) then
        raise exception 'Email is already registered' using errcode = '22023';
    end if;
    if p_primary_role = 'student' then
        k := private.lock_registration_key(p_key_code);
        perform private.class_admission(k.class_id, p_user_id, 'precheck');
    elsif exists (select from public.trial_grants where email = lower(p_email)) then
        raise exception 'This email has already used a trial' using errcode = '55000';
    end if;
    insert into public.profiles(user_id, username, display_name, role, status, must_change_password, email, role_activated)
    values (p_user_id, p_username, trim(p_display_name), p_primary_role, 'active', false, lower(p_email), false);
    insert into public.role_activations(user_id, role, key_code, class_id)
    values (p_user_id, p_primary_role, k.code, k.class_id);
    insert into public.audit_events(actor_id, action, object_type, object_id, result, details)
    values (null, 'account_registered', 'profile', p_user_id::text, 'success',
        jsonb_build_object('username', p_username, 'role', p_primary_role, 'class_id', k.class_id, 'activation_required', true));
    return jsonb_build_object('profile_id', p_user_id, 'role', p_primary_role, 'activation_required', true, 'class_id', k.class_id);
end;
$$;

create or replace function public.server_activate_role(p_user_id uuid, p_role public.app_role)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
    a public.role_activations%rowtype;
    k public.registration_keys%rowtype;
    v_trial_end timestamptz;
    v_email text;
    v_subscription uuid;
    v_details jsonb;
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
