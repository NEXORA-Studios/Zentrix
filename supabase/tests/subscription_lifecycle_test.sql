begin;
select plan(1);
set local timezone = 'UTC';

do $$
declare
    actor uuid := gen_random_uuid();
    session_id uuid := gen_random_uuid();
    target uuid := gen_random_uuid();
    org_a uuid := gen_random_uuid();
    org_b uuid := gen_random_uuid();
    sub_a uuid;
    sub_b uuid;
    personal uuid;
    payment uuid;
    remaining interval := interval '3 days 7 hours';
    expected timestamptz;
    selected public.subscriptions%rowtype;
begin
    if has_function_privilege('authenticated', 'public.server_effective_subscription(uuid)', 'execute') or
       has_function_privilege('anon', 'public.server_sync_account_pause(uuid)', 'execute') then
        raise exception 'account lifecycle RPC exposed';
    end if;
    insert into auth.users(id) values (actor), (target);
    insert into auth.sessions(id, user_id, created_at, updated_at) values (session_id, actor, now(), now());
    perform set_config('request.jwt.claims', jsonb_build_object('sub', actor, 'role', 'authenticated', 'session_id', session_id)::text, true);
    insert into public.profiles(user_id, username, display_name, role, must_change_password)
    values (actor, 'lifecycle-console', 'Console', 'console', false), (target, 'lifecycle-user', 'User', 'teacher', false);
    insert into public.user_roles(user_id, role) values (actor, 'console'), (target, 'teacher') on conflict do nothing;
    insert into public.organizations(id, name) values (org_a, 'Lifecycle A'), (org_b, 'Lifecycle B');
    insert into public.subscriptions(owner_type, owner_id, plan_code, status, source, current_period_end)
    values ('account', target, 'standard', 'trial', 'trial', now() + remaining) returning id into personal;
    insert into public.subscription_members(subscription_id, user_id) values (personal, target);
    sub_a := public.server_grant_subscription(actor, 'organization', org_a, 'org_pro', 'manual', now() + interval '1 day', 'grant');
    sub_b := public.server_grant_subscription(actor, 'organization', org_b, 'org_pro', 'manual', null, 'grant');
    perform public.admin_set_organization_member(org_a, target, true, 'join');
    perform public.admin_set_organization_member(org_b, target, true, 'join');
    perform public.server_update_subscription(actor, sub_b, 'expire', 'terminate');
    select * into strict selected from public.server_effective_subscription(target);
    if selected.id <> sub_a or not exists (select from public.subscriptions where id = personal
        and status = 'paused' and paused_remaining_days = 4 and paused_duration = remaining) then
        raise exception 'other valid organization must keep the trial frozen';
    end if;
    perform public.admin_set_organization_member(org_a, target, false, 'leave');
    if not private.user_is_trial(target) then raise exception 'leave lost trial quota'; end if;
    perform public.admin_set_organization_member(org_a, target, true, 'rejoin');
    perform public.server_update_subscription(actor, sub_a, 'expire', 'terminate');
    if not private.user_is_trial(target) then raise exception 'termination lost trial quota'; end if;

    sub_a := public.server_grant_subscription(actor, 'organization', org_a, 'org_pro', 'manual', now() + interval '2 days', 'renew');
    -- Simulate elapsed time without waiting or changing the DB clock.
    update public.subscriptions set current_period_end = now() - interval '1 day' where id = sub_a;
    update public.subscriptions set org_pause_until = now() - interval '1 day' where id = personal;
    select * into strict selected from public.server_effective_subscription(target);
    if selected.id <> personal or selected.status <> 'trial' or not private.user_is_trial(target)
       or selected.current_period_end is distinct from now() + remaining - interval '1 day' then
        raise exception 'late read must recover trial from natural expiry';
    end if;
    expected := selected.current_period_end;
    perform public.server_update_subscription(actor, personal, 'pause', 'manual');
    perform public.server_update_subscription(actor, personal, 'resume', 'manual');
    if not private.user_is_trial(target) then raise exception 'manual resume lost trial quota'; end if;
    sub_b := public.server_grant_subscription(actor, 'organization', org_b, 'org_pro', 'manual', null, 'renew');
    update public.subscriptions set current_period_end = now() - interval '10 days' where id = personal;
    insert into public.payment_orders(user_id, plan_code, billing_cycle, amount_cents)
    values (target, 'pro', 'monthly', 9900) returning id into payment;
    perform public.server_transition_payment_order(actor, payment, 'paid', 'confirm');
    perform public.server_transition_payment_order(actor, payment, 'paid', 'retry');
    expected := expected + interval '1 month';
    if not exists (select from public.subscriptions where id = personal and status = 'paused'
        and pause_reason = 'org' and paused_duration = expected - now() and plan_code = 'pro') then
        raise exception 'confirmation must preserve frozen remainder and add one cycle exactly once';
    end if;
    perform public.server_update_subscription(actor, sub_b, 'pause', 'pause org');
    select * into strict selected from public.server_effective_subscription(target);
    if selected.id <> personal or selected.status <> 'active' or private.user_is_trial(target)
        or selected.current_period_end is distinct from expected then
        raise exception 'paid plan must supersede trial after coverage ends';
    end if;
end;
$$;
select pass('organization priority, lazy expiry, trial recovery and frozen renewals');
select * from finish();
rollback;
