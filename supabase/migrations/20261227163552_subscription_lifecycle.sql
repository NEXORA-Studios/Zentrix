-- Keep exact remaining time across repeated joins. Older pauses only recorded whole days.
alter table public.subscriptions
    add column paused_duration interval,
    add column org_pause_until timestamptz;

-- Reconstruct the last known coverage boundary for legacy org pauses. An
-- explicitly terminated/missing membership has no future time to consume.
update public.subscriptions a set org_pause_until = (
    select max(coalesce(o.current_period_end, 'infinity'::timestamptz))
    from public.organization_members m join public.subscriptions o
        on o.owner_type = 'organization' and o.owner_id = m.organization_id
    where m.user_id = a.owner_id and m.removed_at is null and o.status in ('active', 'trial')
) where a.owner_type = 'account' and a.status = 'paused' and a.pause_reason = 'org';

-- All membership/organization changes and purchases serialize on the same account.
-- NULL duration means unlimited. Only an org pause may be automatically lifted.
create function public.server_sync_account_pause(p_user uuid)
returns void language plpgsql security invoker set search_path = '' set timezone = 'UTC' as $$
declare
    s public.subscriptions%rowtype;
    v_until timestamptz;
    v_remaining interval;
begin
    perform 1 from public.profiles where user_id = p_user for update;
    select * into s from public.subscriptions where owner_type = 'account' and owner_id = p_user
        and status in ('active', 'trial', 'paused') for update;
    if not found or (s.status = 'paused' and s.pause_reason is distinct from 'org') then return; end if;

    select max(coalesce(o.current_period_end, 'infinity'::timestamptz)) into v_until
    from public.organization_members m join public.subscriptions o
        on o.owner_type = 'organization' and o.owner_id = m.organization_id
    where m.user_id = p_user and m.removed_at is null and o.status in ('active', 'trial')
        and (o.current_period_end is null or o.current_period_end > now());

    if s.status = 'paused' then
        if v_until is not null then
            if s.org_pause_until is distinct from v_until then
                update public.subscriptions set org_pause_until = v_until, updated_at = now() where id = s.id;
            end if;
            return;
        end if;
        -- Natural expiry starts the personal clock at expiry, not at the next login.
        v_remaining := coalesce(s.paused_duration, make_interval(days => s.paused_remaining_days));
        update public.subscriptions set
            status = case when source = 'trial' then 'trial' else 'active' end::public.subscription_status,
            current_period_end = least(now(), s.org_pause_until) + v_remaining,
            paused_remaining_days = null, paused_duration = null, org_pause_until = null,
            pause_reason = null, updated_at = now() where id = s.id;
    elsif v_until is not null and (s.current_period_end is null or s.current_period_end > now()) then
        v_remaining := s.current_period_end - now();
        update public.subscriptions set status = 'paused', pause_reason = 'org',
            paused_remaining_days = ceil(extract(epoch from v_remaining) / 86400),
            paused_duration = v_remaining, org_pause_until = v_until, updated_at = now() where id = s.id;
    end if;
end;
$$;

create or replace function public.server_sync_organization_pause(p_org_id uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare
    v_user uuid;
begin
    if p_org_id is null then raise exception 'Invalid organization' using errcode = '22023'; end if;
    for v_user in select user_id from public.organization_members
        where organization_id = p_org_id and removed_at is null order by user_id
    loop
        perform public.server_sync_account_pause(v_user);
    end loop;
end;
$$;

-- One transaction for lazy recovery and selection, including teachers whose seats
-- are read before the teacher logs in. No arbitrary cap on orgs or history.
create function public.server_effective_subscription(p_user uuid)
returns setof public.subscriptions language plpgsql security invoker set search_path = '' as $$
declare
    v_owner uuid;
begin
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

revoke all on function public.server_sync_account_pause(uuid), public.server_effective_subscription(uuid),
    public.server_sync_organization_pause(uuid) from public, anon, authenticated;
grant execute on function public.server_sync_account_pause(uuid), public.server_effective_subscription(uuid),
    public.server_sync_organization_pause(uuid) to service_role;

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
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'A reason is required' using errcode = '22023'; end if;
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
        on conflict (organization_id, user_id) do update set removed_at = null;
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
    v_source text := case when p_provider is null or p_provider = 'manual' then 'manual' else 'provider' end;
begin
    -- Lock the owner first: on a first purchase there is no subscription to lock yet.
    if p_owner_type = 'account' then
        perform 1 from public.profiles where user_id = p_owner for update;
        if not found then raise exception 'Account not found' using errcode = 'P0002'; end if;
    else
        perform 1 from public.organizations where id = p_owner for update;
        if not found then raise exception 'Organization not found' using errcode = 'P0002'; end if;
    end if;
    if not exists (select 1 from public.plans where code = p_plan) then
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
        -- Preserve JS setUTCMonth/setUTCFullYear overflow (e.g. Jan 31 -> Mar 3).
        v_base := greatest(now(), v_base);
        p_end := date_trunc('month', v_base) + (case when p_cycle = 'monthly' then interval '1 month' else interval '1 year' end)
                 + (v_base - date_trunc('month', v_base));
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
        v_event := 'subscription_resumed';
        s.status := case when s.source = 'trial' then 'trial' else 'active' end;
        s.current_period_end := now() + coalesce(s.paused_duration, make_interval(days => s.paused_remaining_days));
        s.pause_reason := null;
        s.paused_remaining_days := null;
    else
        raise exception 'Invalid subscription action' using errcode = '22023';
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

create or replace function public.get_my_entitlement()
returns table (
    plan_code text,
    plan_name text,
    status public.subscription_status,
    billing_cycle public.billing_cycle,
    source text,
    current_period_end timestamptz,
    cancel_at_period_end boolean,
    seat_limit integer,
    features jsonb,
    read_only boolean,
    subscription_id uuid
)
language sql
security definer
set search_path = ''
as $$
    select
        coalesce(p.code, 'standard'),
        coalesce(p.name, '标准授权'),
        case when s.status in ('trial', 'active') and s.current_period_end <= now() then 'expired'::public.subscription_status else
        coalesce(s.status, 'expired'::public.subscription_status) end,
        coalesce(s.billing_cycle, 'manual'::public.billing_cycle),
        coalesce(s.source, 'legacy'),
        s.current_period_end,
        coalesce(s.cancel_at_period_end, false),
        coalesce(p.seat_limit, 8),
        coalesce(p.features, '[]'::jsonb),
        case
            when s.id is null then true
            when s.status in ('expired'::public.subscription_status, 'cancelled'::public.subscription_status) then true
            when s.status = 'paused'::public.subscription_status then true
            when s.current_period_end is not null and s.current_period_end <= now() then true
            else false
        end,
        s.id
    from (select 1) as anchor
    left join public.server_effective_subscription((select auth.uid())) s on true
    left join public.plans p on p.code = s.plan_code;
$$;
