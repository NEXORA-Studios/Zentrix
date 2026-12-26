begin;
select plan(1);

insert into auth.users (id) values
    ('00000000-0000-0000-0000-000000000901'),
    ('00000000-0000-0000-0000-000000000902'),
    ('00000000-0000-0000-0000-000000000903');

-- Fail the last write, after the order, subscription and seat have changed.
create function pg_temp.reject_test_audit() returns trigger language plpgsql as $$
begin
    if new.reason = 'simulate audit failure' then
        raise exception 'test audit rejection' using errcode = 'Z0001';
    end if;
    return new;
end;
$$;
create trigger reject_test_audit before insert on public.audit_events
for each row execute function pg_temp.reject_test_audit();

set local role service_role;
set local request.jwt.claims = '{"role":"service_role"}';
do $$
declare
    actor uuid := '00000000-0000-0000-0000-000000000901';
    target uuid := '00000000-0000-0000-0000-000000000902';
    pending uuid := '00000000-0000-0000-0000-000000000903';
    payment uuid;
    sub uuid;
    org uuid;
    period_end timestamptz;
begin
    insert into public.profiles(user_id, username, display_name, role, must_change_password)
    values (actor, 'atomic-console', 'Console', 'console', false), (target, 'atomic-user', 'User', 'student', true);
    insert into public.user_roles(user_id, role) values (actor, 'console'), (target, 'student') on conflict do nothing;
    begin
        perform public.server_set_user_roles(actor, target, '{teacher}', 'simulate audit failure');
        raise exception 'role change unexpectedly succeeded';
    exception when sqlstate 'Z0001' then null;
    end;
    if (select role from public.profiles where user_id = target) <> 'student'
       or not exists (select from public.user_roles where user_id = target and role = 'student')
       or exists (select from public.user_roles where user_id = target and role = 'teacher') then
        raise exception 'role change partially committed';
    end if;
    perform public.server_update_profile(target, 'Test', null, null, '{display_name}');
    perform public.server_record_password_change(target);
    insert into public.pending_registrations(user_id, username, display_name, email, primary_role)
    values (pending, 'atomic-user', 'Pending', 'atomic-pending@example.org', 'teacher');
    begin
        perform public.server_complete_pending_registration(pending);
        raise exception 'duplicate username unexpectedly accepted';
    exception when invalid_parameter_value then null;
    end;
    if not exists (select from public.pending_registrations where user_id = pending) then
        raise exception 'failed registration lost its pending record';
    end if;
    update public.pending_registrations set username = 'atomic-pending' where user_id = pending;
    perform public.server_complete_pending_registration(pending);
    perform public.server_complete_pending_registration(pending);
    if not exists (select from public.profiles where user_id = pending)
       or exists (select from public.pending_registrations where user_id = pending) then
        raise exception 'pending registration not finalized';
    end if;

    insert into public.payment_orders(user_id, plan_code, billing_cycle, amount_cents)
    values (target, 'pro', 'monthly', 9900) returning id into payment;
    begin
        perform public.server_transition_payment_order(actor, payment, 'paid', 'simulate audit failure');
        raise exception 'payment unexpectedly succeeded';
    exception when sqlstate 'Z0001' then null;
    end;
    if (select status from public.payment_orders where id = payment) <> 'pending'
       or exists (select from public.subscriptions where owner_id = target)
       or exists (select from public.subscription_members where user_id = target) then
        raise exception 'payment partially committed';
    end if;
    perform public.server_transition_payment_order(actor, payment, 'paid', 'confirm');
    select id, current_period_end into strict sub, period_end from public.subscriptions where owner_id = target;
    perform public.server_transition_payment_order(null, payment, 'paid', 'retry');
    perform public.server_transition_payment_order(null, payment, 'cancelled', 'late cancellation');
    if (select status from public.payment_orders where id = payment) <> 'paid'
       or (select current_period_end from public.subscriptions where id = sub) is distinct from period_end
       or not exists (select from public.subscription_members where subscription_id = sub and user_id = target and removed_at is null)
       or (select count(*) from public.audit_events where object_id = payment::text and action = 'payment_order_paid') <> 1 then
        raise exception 'paid order was not fulfilled exactly once';
    end if;
    perform public.server_update_subscription(actor, sub, 'pause', 'pause');
    perform public.server_update_subscription(actor, sub, 'resume', 'resume');
    insert into public.payment_orders(user_id, plan_code, billing_cycle, amount_cents)
    values (target, 'pro', 'monthly', 9900) returning id into payment;
    perform public.server_transition_payment_order(null, payment, 'cancelled', 'cancel');
    perform public.server_transition_payment_order(null, payment, 'cancelled', 'retry');
    if (select count(*) from public.audit_events where object_id = payment::text and action = 'payment_order_cancelled') <> 1 then
        raise exception 'duplicate cancellation audit';
    end if;
    org := public.server_save_organization(actor, null, 'Atomic org', 5, '', 'create');
    sub := public.server_grant_subscription(actor, 'organization', org, 'org_pro', 'manual', null, 'grant');
    perform public.server_update_subscription(actor, sub, 'expire', 'expire');
end;
$$;
reset role;
select pass('atomic API writes roll back on failure and tolerate duplicate registration and payment events');
select * from finish();
rollback;
