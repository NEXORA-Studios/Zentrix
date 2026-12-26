-- Serialize account status and role decisions before checking either actor or target.
create or replace function public.admin_set_user_status(p_user_id uuid, p_status public.account_status, p_reason text)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_affected integer;
begin
    perform pg_advisory_xact_lock(hashtext('zentrix.console.roles'));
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
    end if;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason, details)
    values ((select auth.uid()), case when p_status = 'disabled' then 'account_disabled' else 'account_enabled' end,
        'profile', p_user_id::text, 'success', p_reason, jsonb_build_object('revoked_sessions', v_affected));
    return v_affected;
end;
$$;

-- A PostgREST RPC is one transaction. The API authenticates the actor; these
-- entry points accept explicit actor IDs and must never be granted to clients.
create function public.server_set_user_roles(p_actor uuid, p_user uuid, p_roles public.app_role[], p_reason text)
returns void language plpgsql security invoker set search_path = '' as $$
declare
    v_primary public.app_role;
begin
    if p_actor = p_user or p_actor is null then
        raise exception 'You cannot change your own roles' using errcode = '42501';
    end if;
    if coalesce(cardinality(p_roles), 0) = 0 or array_position(p_roles, null) is not null then
        raise exception 'At least one role is required' using errcode = '22023';
    end if;
    -- Serialize the last-operator check even when two different users are edited.
    perform pg_advisory_xact_lock(hashtext('zentrix.console.roles'));
    if not exists (select 1 from public.user_roles r join public.profiles p using (user_id)
                   where r.user_id = p_actor and r.role = 'console' and p.status = 'active' and not p.must_change_password) then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    select role into v_primary from public.profiles where user_id = p_user for update;
    if not found then raise exception 'Account not found' using errcode = 'P0002'; end if;
    if not ('console' = any(p_roles))
       and exists (select 1 from public.user_roles where user_id = p_user and role = 'console')
       and not exists (select 1 from public.user_roles r join public.profiles p using (user_id)
                       where r.role = 'console' and p.status = 'active' and r.user_id <> p_user) then
        raise exception 'Cannot remove the last active platform operator role' using errcode = '22023';
    end if;
    if not (v_primary = any(p_roles)) then v_primary := p_roles[1]; end if;
    delete from public.user_roles where user_id = p_user and not (role = any(p_roles));
    insert into public.user_roles(user_id, role, granted_by)
    select p_user, role, p_actor from unnest(p_roles) as roles(role) on conflict do nothing;
    update public.profiles set role = v_primary, updated_at = now() where user_id = p_user;
    insert into public.audit_events(actor_id, action, object_type, object_id, result, reason, details)
    values (p_actor, 'user_roles_updated', 'profile', p_user::text, 'success', p_reason,
            jsonb_build_object('roles', p_roles, 'primary_role', v_primary));
end;
$$;

create function public.server_save_organization(p_actor uuid, p_id uuid, p_name text, p_seats integer, p_contact text, p_reason text)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare v_id uuid;
begin
    if p_id is null then
        insert into public.organizations(name, seat_limit, billing_contact)
        values (p_name, p_seats, p_contact) returning id into v_id;
    else
        update public.organizations set name = p_name, seat_limit = p_seats, billing_contact = p_contact, updated_at = now()
        where id = p_id returning id into v_id;
        if not found then raise exception 'Organization not found' using errcode = 'P0002'; end if;
    end if;
    insert into public.audit_events(actor_id, action, object_type, object_id, result, reason, details)
    values (p_actor, case when p_id is null then 'organization_created' else 'organization_updated' end,
            'organization', v_id::text, 'success', p_reason,
            jsonb_build_object('name', p_name, 'seat_limit', p_seats, 'billing_contact', p_contact));
    return v_id;
end;
$$;

create function public.server_complete_pending_registration(p_user uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare v_pending public.pending_registrations%rowtype;
begin
    -- DELETE takes the row lock; any failure in registration restores the pending row.
    delete from public.pending_registrations where user_id = p_user returning * into v_pending;
    if found then
        perform public.server_complete_registration(p_user, v_pending.username, v_pending.display_name,
            v_pending.email, v_pending.primary_role, v_pending.key_code);
    end if;
end;
$$;

create function public.server_update_profile(p_user uuid, p_name text, p_email text, p_avatar text, p_fields text[])
returns void language plpgsql security invoker set search_path = '' as $$
begin
    update public.profiles set display_name = p_name, email = p_email, contact_email = p_email,
        avatar_url = p_avatar, updated_at = now() where user_id = p_user;
    if not found then raise exception 'Account not found' using errcode = 'P0002'; end if;
    insert into public.audit_events(actor_id, action, object_type, object_id, result, details)
    values (p_user, 'profile_updated', 'profile', p_user::text, 'success', jsonb_build_object('fields', p_fields));
end;
$$;

create function public.server_record_password_change(p_user uuid)
returns void language plpgsql security invoker set search_path = '' as $$
begin
    update public.profiles set must_change_password = false, updated_at = now()
    where user_id = p_user and status = 'active';
    if not found then raise exception 'Active account not found' using errcode = 'P0002'; end if;
    insert into public.audit_events(actor_id, action, object_type, object_id, result)
    values (p_user, 'password_changed', 'profile', p_user::text, 'success');
end;
$$;

-- Keep the local order and its creation event together, before contacting a provider.
create function private.audit_payment_order_creation()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
    insert into public.audit_events(actor_id, action, object_type, object_id, result, details)
    values (new.user_id, 'payment_order_created', 'payment_order', new.id::text, 'success',
        jsonb_build_object('plan_code', new.plan_code, 'billing_cycle', new.billing_cycle,
                           'provider', new.provider, 'amount_cents', new.amount_cents));
    return new;
end;
$$;
revoke all on function private.audit_payment_order_creation() from public, anon, authenticated;
create trigger payment_order_creation after insert on public.payment_orders
for each row execute function private.audit_payment_order_creation();

create function public.server_grant_subscription(
    p_actor uuid, p_owner_type public.subscription_owner_type, p_owner uuid, p_plan text,
    p_cycle public.billing_cycle, p_end timestamptz, p_reason text, p_provider text default null
) returns uuid language plpgsql security invoker set search_path = '' set timezone = 'UTC' as $$
declare
    v_id uuid;
    v_base timestamptz;
    v_created boolean;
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
    select id, current_period_end into v_id, v_base from public.subscriptions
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
        update public.subscriptions set plan_code = p_plan, status = 'active', billing_cycle = p_cycle,
            source = v_source, current_period_end = p_end, paused_remaining_days = null, pause_reason = null,
            cancel_at_period_end = false, updated_at = now() where id = v_id;
    end if;
    if p_owner_type = 'account' then
        insert into public.subscription_members(subscription_id, user_id) values (v_id, p_owner)
        on conflict (subscription_id, user_id) do update set removed_at = null;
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

create function public.server_update_subscription(p_actor uuid, p_id uuid, p_action text, p_reason text)
returns void language plpgsql security invoker set search_path = '' set timezone = 'UTC' as $$
declare
    s public.subscriptions%rowtype;
    v_event text;
begin
    select * into s from public.subscriptions where id = p_id for update;
    if not found then raise exception 'Subscription not found' using errcode = 'P0002'; end if;
    if p_action in ('cancel', 'expire') then
        v_event := case when p_action = 'cancel' then 'subscription_cancelled' else 'subscription_expired' end;
        if p_action = 'cancel' and s.current_period_end > now() then
            s.cancel_at_period_end := true;
        else
            s.status := case when p_action = 'cancel' then 'cancelled' else 'expired' end;
            s.cancel_at_period_end := false;
            s.pause_reason := null;
            s.paused_remaining_days := null;
        end if;
    elsif p_action = 'pause' then
        v_event := 'subscription_paused';
        s.status := 'paused';
        s.pause_reason := 'manual';
        s.paused_remaining_days := case when s.current_period_end is not null then
            greatest(0, ceil(extract(epoch from (s.current_period_end - now())) / 86400)) end;
    elsif p_action = 'resume' then
        if s.status <> 'paused' then raise exception 'Only paused subscriptions can be resumed' using errcode = '22023'; end if;
        v_event := 'subscription_resumed';
        s.status := 'active';
        s.current_period_end := coalesce(now() + s.paused_remaining_days * interval '1 day', s.current_period_end);
        s.pause_reason := null;
        s.paused_remaining_days := null;
    else
        raise exception 'Invalid subscription action' using errcode = '22023';
    end if;
    update public.subscriptions set status = s.status, current_period_end = s.current_period_end,
        paused_remaining_days = s.paused_remaining_days, pause_reason = s.pause_reason,
        cancel_at_period_end = s.cancel_at_period_end, updated_at = now() where id = p_id;
    if s.owner_type = 'organization' then perform public.server_sync_organization_pause(s.owner_id); end if;
    insert into public.audit_events(actor_id, action, object_type, object_id, result, reason, details)
    values (p_actor, v_event, 'subscription', p_id::text, 'success', p_reason,
        jsonb_build_object('owner_type', s.owner_type, 'owner_id', s.owner_id));
end;
$$;

create function public.server_transition_payment_order(p_actor uuid, p_id uuid, p_status public.payment_order_status,
    p_reason text, p_paid_at timestamptz default null)
returns void language plpgsql security invoker set search_path = '' as $$
declare
    o public.payment_orders%rowtype;
    v_subscription uuid;
    v_details jsonb;
begin
    select * into o from public.payment_orders where id = p_id for update;
    if not found then raise exception 'Order not found' using errcode = 'P0002'; end if;
    if o.status = p_status and p_status in ('paid', 'cancelled') then return; end if;
    if o.status = 'paid' then
        if p_actor is null then return; end if; -- Ignore late cancellation webhooks.
        raise exception 'Paid orders cannot be cancelled' using errcode = '23505';
    end if;
    if o.status = 'cancelled' then raise exception 'Order has been cancelled' using errcode = '23505'; end if;
    if p_status not in ('paid', 'cancelled') or p_status is null then
        raise exception 'Invalid payment transition' using errcode = '22023';
    end if;
    update public.payment_orders set status = p_status, updated_at = now(),
        paid_at = case when p_status = 'paid' then coalesce(p_paid_at, now()) end where id = p_id;
    v_details := jsonb_build_object('user_id', o.user_id);
    if p_status = 'paid' then
        v_subscription := public.server_grant_subscription(p_actor, 'account', o.user_id, o.plan_code,
            o.billing_cycle, null, p_reason, o.provider);
        v_details := v_details || jsonb_build_object('subscription_id', v_subscription, 'plan_code', o.plan_code,
            'billing_cycle', o.billing_cycle, 'provider', o.provider);
    end if;
    insert into public.audit_events(actor_id, action, object_type, object_id, result, reason, details)
    values (p_actor, 'payment_order_' || p_status::text, 'payment_order', p_id::text, 'success', p_reason, v_details);
end;
$$;

revoke all on function
    public.server_set_user_roles(uuid, uuid, public.app_role[], text),
    public.server_save_organization(uuid, uuid, text, integer, text, text),
    public.server_complete_pending_registration(uuid), public.server_update_profile(uuid, text, text, text, text[]),
    public.server_record_password_change(uuid),
    public.server_grant_subscription(uuid, public.subscription_owner_type, uuid, text, public.billing_cycle, timestamptz, text, text),
    public.server_update_subscription(uuid, uuid, text, text),
    public.server_transition_payment_order(uuid, uuid, public.payment_order_status, text, timestamptz)
from public, anon, authenticated;
grant execute on function
    public.server_set_user_roles(uuid, uuid, public.app_role[], text),
    public.server_save_organization(uuid, uuid, text, integer, text, text),
    public.server_complete_pending_registration(uuid), public.server_update_profile(uuid, text, text, text, text[]),
    public.server_record_password_change(uuid),
    public.server_grant_subscription(uuid, public.subscription_owner_type, uuid, text, public.billing_cycle, timestamptz, text, text),
    public.server_update_subscription(uuid, uuid, text, text),
    public.server_transition_payment_order(uuid, uuid, public.payment_order_status, text, timestamptz)
to service_role;
