-- Account subscription rows are billing history; current class relationships
-- determine which seats a replacement grant may restore, not the old seat rows.
create function private.account_class_seat_users(p_owner uuid)
returns table(user_id uuid) language sql stable security invoker set search_path = '' as $$
    select p_owner
    union
    select m.student_id from public.class_memberships m
    join public.classes c on c.id = m.class_id
    join public.profiles p on p.user_id = m.student_id and p.status = 'active'
    where m.removed_at is null and c.status in ('active', 'completed')
      and exists (select from public.user_roles r where r.user_id = p.user_id and r.role = 'student')
      and (c.personal_owner_id = p_owner or (c.workspace_type = 'legacy' and exists (
          select from public.class_teachers t where t.class_id = c.id and t.teacher_id = p_owner)));
$$;
revoke all on function private.account_class_seat_users(uuid) from public, anon, authenticated;
grant execute on function private.account_class_seat_users(uuid) to service_role;

-- These cases run under the lifecycle lock before any rows are locked. Individual
-- seat removals affect only the disabled account; history and seats of its students
-- are not destroyed. Re-enabling never silently rejoins external classes or orgs.
create or replace function private.release_user_seats(p_user_id uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare
    v_count integer;
begin
    perform public.server_sync_account_pause(p_user_id);
    update public.subscription_members set removed_at = now()
    where user_id = p_user_id and removed_at is null;
    get diagnostics v_count = row_count;
    update public.organization_members set removed_at = now()
    where user_id = p_user_id and removed_at is null;
    -- The organization trigger handles organization class assignments.
    update public.class_memberships m set removed_at = now()
    from public.classes c where c.id = m.class_id and m.student_id = p_user_id and m.removed_at is null
        and (c.workspace_type = 'legacy' or (c.workspace_type = 'personal' and c.personal_owner_id <> p_user_id));
    perform public.server_sync_account_pause(p_user_id);
    return v_count;
end;
$$;


create or replace function public.admin_set_user_status(p_user_id uuid, p_status public.account_status, p_reason text)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_affected integer;
begin
    perform private.lock_workspace_lifecycle();
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if p_user_id = (select auth.uid()) or length(trim(coalesce(p_reason, ''))) = 0 then
        raise exception 'A reason is required and the current administrator cannot disable itself' using errcode = '22023';
    end if;
    if private.has_role(p_user_id, 'console'::public.app_role) then
        raise exception 'Platform operators can only reset each other''s passwords' using errcode = '42501';
    end if;
    -- The active console actor is distinct from the target and cannot lose its role under this lock.
    update public.profiles set status = p_status, updated_at = now() where user_id = p_user_id;
    if not found then raise exception 'Account not found' using errcode = 'P0002'; end if;
    delete from auth.sessions where user_id = p_user_id;
    get diagnostics v_affected = row_count;
    if p_status = 'disabled'::public.account_status then
        perform private.release_user_seats(p_user_id);
    else
        perform public.server_sync_account_pause(p_user_id);
        insert into public.subscription_members(subscription_id, user_id)
        select s.id, p_user_id from public.subscriptions s
        where s.owner_type = 'account' and s.owner_id = p_user_id
          and ((s.status in ('active', 'trial') and (s.current_period_end is null or s.current_period_end > now()))
            or (s.status = 'paused' and (coalesce(s.paused_duration, make_interval(days => s.paused_remaining_days)) > interval '0'
                or (s.paused_duration is null and s.paused_remaining_days is null and s.current_period_end is null))))
        on conflict (subscription_id, user_id) do update set removed_at = null;
    end if;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason, details)
    values ((select auth.uid()), case when p_status = 'disabled' then 'account_disabled' else 'account_enabled' end,
        'profile', p_user_id::text, 'success', p_reason, jsonb_build_object('revoked_sessions', v_affected));
    return v_affected;
end;
$$;

create or replace function public.admin_set_organization_member(
    p_org_id uuid,
    p_user_id uuid,
    p_assign boolean,
    p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_seat_limit integer;
    v_seats integer;
begin
    perform private.lock_workspace_lifecycle();
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if p_assign is null or length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'Assignment and reason are required' using errcode = '22023'; end if;
    if not exists (select 1 from public.profiles p where p.user_id = p_user_id and p.status = 'active'::public.account_status) then
        raise exception 'Active account required' using errcode = '22023';
    end if;

    select o.seat_limit into v_seat_limit from public.organizations o where o.id = p_org_id for update;
    if not found then raise exception 'Organization not found' using errcode = 'P0002'; end if;

    perform public.server_sync_account_pause(p_user_id);
    if p_assign then
        if not exists (
            select 1 from public.organization_members m
            where m.organization_id = p_org_id and m.user_id = p_user_id and m.removed_at is null
        ) then
            select count(*) into v_seats
            from public.organization_members m
            where m.organization_id = p_org_id and m.removed_at is null;
            if v_seat_limit is not null and v_seats >= v_seat_limit then
                raise exception '组织席位已满（最多 % 个账号），请调整组织席位上限', v_seat_limit using errcode = '55000';
            end if;
        end if;
        insert into public.organization_members (organization_id, user_id)
        values (p_org_id, p_user_id)
        on conflict (organization_id, user_id) do update set removed_at = null, created_at = now()
        where organization_members.removed_at is not null;
    else
        update public.organization_members
        set removed_at = now()
        where organization_id = p_org_id and user_id = p_user_id and removed_at is null;
        if not found then raise exception 'Organization membership not found' using errcode = 'P0002'; end if;
    end if;
    perform public.server_sync_account_pause(p_user_id);

    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason, details)
    values ((select auth.uid()), case when p_assign then 'organization_member_assigned' else 'organization_member_removed' end,
        'organization', p_org_id::text, 'success', p_reason, jsonb_build_object('organization_id', p_org_id, 'user_id', p_user_id));
end;
$$;

create or replace function public.server_grant_subscription(
    p_actor uuid, p_owner_type public.subscription_owner_type, p_owner uuid, p_plan text,
    p_cycle public.billing_cycle, p_end timestamptz, p_reason text, p_provider text default null
) returns uuid language plpgsql security invoker set search_path = '' set timezone = 'UTC' as $$
declare
    v_id uuid;
    v_base timestamptz;
    v_created boolean;
    v_manual_pause boolean;
    v_capacity integer;
    v_required bigint;
    v_has_class_history boolean;
    v_source text := case when p_provider is null or p_provider = 'manual' then 'manual' else 'provider' end;
begin
    perform private.lock_workspace_lifecycle();
    -- Lock the owner first: on a first purchase there is no subscription to lock yet.
    if p_owner_type = 'account' then
        perform 1 from public.profiles where user_id = p_owner for update;
        if not found then raise exception 'Account not found' using errcode = 'P0002'; end if;
    else
        perform 1 from public.organizations where id = p_owner for update;
        if not found then raise exception 'Organization not found' using errcode = 'P0002'; end if;
    end if;
    select seat_limit into v_capacity from public.plans where code = p_plan;
    if not found then
        raise exception 'Plan not found' using errcode = 'P0002';
    end if;
    if (p_owner_type = 'organization') <> starts_with(p_plan, 'org_') then
        raise exception 'Plan does not match subscription owner' using errcode = '22023';
    end if;
    -- Close any gap after natural expiry before starting a new period.
    if p_owner_type = 'account' then perform public.server_sync_account_pause(p_owner);
    else perform public.server_sync_organization_pause(p_owner); end if;
    select id, case when status = 'paused' then now() + coalesce(paused_duration, make_interval(days => paused_remaining_days))
                    else current_period_end end,
           status = 'paused' and pause_reason is distinct from 'org'
    into v_id, v_base, v_manual_pause from public.subscriptions
    where owner_type = p_owner_type and owner_id = p_owner and status in ('trial', 'active', 'paused') for update;
    v_created := not found;
    if p_end is null and p_cycle <> 'manual' then
        -- PostgreSQL calendar intervals clamp missing dates to the last day
        -- of the target month. The function runs in UTC, including paused renewals.
        v_base := greatest(now(), v_base);
        p_end := v_base + case when p_cycle = 'monthly' then interval '1 month' else interval '1 year' end;
    end if;
    if p_owner_type = 'account' then
        -- Only an explicit end creates a successor to an existing account grant.
        -- On first grants keep the owner-only behavior of unprovisioned legacy accounts.
        v_has_class_history := v_created and exists (select from public.subscriptions
            where owner_type = 'account' and owner_id = p_owner);
        if v_has_class_history then
            select count(*) into v_required from private.account_class_seat_users(p_owner);
        else
            select count(*) + 1 into v_required from public.subscription_members m
            where m.subscription_id = v_id and m.user_id <> p_owner and m.removed_at is null;
        end if;
        if v_capacity is not null and v_required > v_capacity then
            raise exception 'Plan capacity is lower than the required account seats (% users, % seats)', v_required, v_capacity
                using errcode = '55000';
        end if;
    end if;
    if v_created then
        insert into public.subscriptions(owner_type, owner_id, plan_code, status, billing_cycle, source, started_at, current_period_end)
        values (p_owner_type, p_owner, p_plan, 'active', p_cycle, v_source, now(), p_end) returning id into v_id;
    else
        update public.subscriptions set plan_code = p_plan, billing_cycle = p_cycle,
            status = (case when v_manual_pause then 'paused' else 'active' end)::public.subscription_status,
            source = v_source, current_period_end = p_end,
            paused_duration = case when v_manual_pause then p_end - now() end,
            paused_remaining_days = case when v_manual_pause and p_end is not null then
                greatest(0, ceil(extract(epoch from (p_end - now())) / 86400)) end,
            pause_reason = case when v_manual_pause then 'manual' end, org_pause_until = null,
            cancel_at_period_end = false, updated_at = now() where id = v_id;
    end if;
    if p_owner_type = 'account' then
        insert into public.subscription_members(subscription_id, user_id) values (v_id, p_owner)
        on conflict (subscription_id, user_id) do update set removed_at = null;
        if v_has_class_history then
            insert into public.subscription_members(subscription_id, user_id)
            select v_id, u.user_id from private.account_class_seat_users(p_owner) u where u.user_id <> p_owner;
        end if;
        perform public.server_sync_account_pause(p_owner);
    else
        perform public.server_sync_organization_pause(p_owner);
    end if;
    -- For a payment the enclosing order transition writes the linked audit event.
    if p_provider is null then
        insert into public.audit_events(actor_id, action, object_type, object_id, result, reason, details)
        values (p_actor, case when v_created then 'subscription_granted' else 'subscription_renewed' end,
            'subscription', v_id::text, 'success', p_reason, jsonb_build_object('owner_type', p_owner_type,
            'owner_id', p_owner, 'user_id', case when p_owner_type = 'account' then p_owner end,
            'organization_id', case when p_owner_type = 'organization' then p_owner end,
            'plan_code', p_plan, 'billing_cycle', p_cycle, 'current_period_end', p_end));
    end if;
    return v_id;
end;
$$;

create or replace function public.server_update_subscription(p_actor uuid, p_id uuid, p_action text, p_reason text)
returns void language plpgsql security invoker set search_path = '' set timezone = 'UTC' as $$
declare
    s public.subscriptions%rowtype;
    v_event text;
begin
    perform private.lock_workspace_lifecycle();
    select * into s from public.subscriptions where id = p_id;
    if s.owner_type = 'account' then
        perform public.server_sync_account_pause(s.owner_id);
    elsif s.owner_type = 'organization' then
        perform 1 from public.organizations where id = s.owner_id for update;
        perform public.server_sync_organization_pause(s.owner_id);
    end if;
    select * into s from public.subscriptions where id = p_id for update;
    if not found then raise exception 'Subscription not found' using errcode = 'P0002'; end if;
    if p_action in ('cancel', 'expire') then
        v_event := case when p_action = 'cancel' then 'subscription_cancelled' else 'subscription_expired' end;
        if p_action = 'cancel' and (s.current_period_end > now() or
            (s.status = 'paused' and s.paused_remaining_days > 0)) then
            s.cancel_at_period_end := true;
        else
            s.status := case when p_action = 'cancel' then 'cancelled' else 'expired' end;
            s.cancel_at_period_end := false;
            s.pause_reason := null;
            s.paused_remaining_days := null;
        end if;
    elsif p_action = 'pause' then
        if s.status not in ('active', 'trial') or s.current_period_end <= now() then
            raise exception 'Only live subscriptions can be paused' using errcode = '22023';
        end if;
        s.paused_duration := s.current_period_end - now();
        v_event := 'subscription_paused';
        s.status := 'paused';
        s.pause_reason := 'manual';
        s.paused_remaining_days := case when s.current_period_end is not null then
            greatest(0, ceil(extract(epoch from (s.current_period_end - now())) / 86400)) end;
    elsif p_action = 'resume' then
        if s.status <> 'paused' then raise exception 'Only paused subscriptions can be resumed' using errcode = '22023'; end if;
        if s.pause_reason = 'org' then
            raise exception 'Organization coverage must end before the personal subscription resumes' using errcode = '55000';
        end if;
        v_event := 'subscription_resumed';
        s.status := case when s.source = 'trial' then 'trial' else 'active' end;
        s.current_period_end := now() + coalesce(s.paused_duration, make_interval(days => s.paused_remaining_days));
        s.pause_reason := null;
        s.paused_remaining_days := null;
    else
        raise exception 'Invalid subscription action' using errcode = '22023';
    end if;
    -- Record the exact end of coverage on explicit termination, preserving an
    -- earlier natural end if the operation arrived after expiry.
    if s.owner_type = 'organization' and s.status in ('expired', 'cancelled') then
        s.current_period_end := least(now(), s.current_period_end);
    end if;
    update public.subscriptions set status = s.status, current_period_end = s.current_period_end,
        paused_duration = case when s.status = 'paused' then s.paused_duration end,
        org_pause_until = case when s.status = 'paused' then s.org_pause_until end,
        paused_remaining_days = s.paused_remaining_days, pause_reason = s.pause_reason,
        cancel_at_period_end = s.cancel_at_period_end, updated_at = now() where id = p_id;
    if s.owner_type = 'organization' then perform public.server_sync_organization_pause(s.owner_id);
    else perform public.server_sync_account_pause(s.owner_id); end if;
    insert into public.audit_events(actor_id, action, object_type, object_id, result, reason, details)
    values (p_actor, v_event, 'subscription', p_id::text, 'success', p_reason,
        jsonb_build_object('owner_type', s.owner_type, 'owner_id', s.owner_id));
end;
$$;

create or replace function public.server_effective_subscription(p_user uuid)
returns setof public.subscriptions language plpgsql security invoker set search_path = '' as $$
declare
    v_owner uuid;
begin
    perform private.lock_workspace_lifecycle();
    if p_user is null then return; end if;
    for v_owner in
        select p_user union
        select s.owner_id from public.subscription_members m join public.subscriptions s on s.id = m.subscription_id
        where m.user_id = p_user and m.removed_at is null and s.owner_type = 'account'
          and s.status = 'paused' and s.pause_reason = 'org'
        order by 1
    loop
        perform public.server_sync_account_pause(v_owner);
    end loop;
    return query
    select s.* from public.subscriptions s
    where (s.owner_type = 'organization' and exists (
        select from public.organization_members m where m.organization_id = s.owner_id
            and m.user_id = p_user and m.removed_at is null))
       or (s.owner_type = 'account' and (s.owner_id = p_user or exists (
        select from public.subscription_members m where m.subscription_id = s.id
            and m.user_id = p_user and m.removed_at is null)))
    order by (s.status in ('active', 'trial') and (s.current_period_end is null or s.current_period_end > now())) desc,
        (s.status = 'paused' and s.owner_type = 'account' and s.owner_id = p_user) desc,
        case when s.owner_type = 'organization' and s.status in ('active', 'trial')
                  and (s.current_period_end is null or s.current_period_end > now()) then 0
             when s.owner_type = 'account' and s.owner_id <> p_user then 1
             when s.owner_type = 'account' then 2 else 3 end,
        s.created_at desc, s.id desc limit 1;
end;
$$;

create or replace function public.server_sync_organization_pause(p_org_id uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare
    v_user uuid;
begin
    perform private.lock_workspace_lifecycle();
    if p_org_id is null then raise exception 'Invalid organization' using errcode = '22023'; end if;
    for v_user in select user_id from public.organization_members
        where organization_id = p_org_id and removed_at is null order by user_id
    loop
        perform public.server_sync_account_pause(v_user);
    end loop;
end;
$$;

create or replace function public.admin_set_organization_manager(
    p_org_id uuid,
    p_user_id uuid,
    p_is_manager boolean,
    p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    perform private.lock_workspace_lifecycle();
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if length(trim(coalesce(p_reason, ''))) = 0 then
        raise exception 'A reason is required' using errcode = '22023';
    end if;
    update public.organization_members m
    set is_manager = coalesce(p_is_manager, false)
    where m.organization_id = p_org_id and m.user_id = p_user_id and m.removed_at is null;
    if not found then
        raise exception 'Organization membership not found' using errcode = 'P0002';
    end if;
    if coalesce(p_is_manager, false) then
        insert into public.user_roles (user_id, role, granted_by)
        values (p_user_id, 'admin'::public.app_role, (select auth.uid()))
        on conflict (user_id, role) do nothing;
    end if;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason, details)
    values ((select auth.uid()), 'organization_manager_updated', 'organization', p_org_id::text, 'success', p_reason,
        jsonb_build_object('organization_id', p_org_id, 'user_id', p_user_id, 'is_manager', coalesce(p_is_manager, false)));
end;
$$;

create or replace function public.server_complete_pending_registration(p_user uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare v_pending public.pending_registrations%rowtype;
begin
    perform private.lock_workspace_lifecycle();
    -- DELETE takes the row lock; any failure in registration restores the pending row.
    delete from public.pending_registrations where user_id = p_user returning * into v_pending;
    if found then
        perform public.server_complete_registration(p_user, v_pending.username, v_pending.display_name,
            v_pending.email, v_pending.primary_role, v_pending.key_code);
    end if;
end;
$$;
