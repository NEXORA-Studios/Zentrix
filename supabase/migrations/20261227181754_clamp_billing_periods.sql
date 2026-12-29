-- Only future grants and renewals change. Existing expiry dates and explicit
-- overrides remain untouched; retain the lifecycle RPC signature and grants.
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
        -- PostgreSQL calendar intervals clamp missing dates to the last day
        -- of the target month. The function runs in UTC, including paused renewals.
        v_base := greatest(now(), v_base);
        p_end := v_base + case when p_cycle = 'monthly' then interval '1 month' else interval '1 year' end;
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
