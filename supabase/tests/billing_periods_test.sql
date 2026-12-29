begin;
select plan(1);
-- The RPC must use UTC even if the caller is already on the next calendar day.
set local timezone = 'Asia/Shanghai';

do $$
declare
    target uuid := gen_random_uuid();
    sub uuid;
    payment uuid;
    test_case record;
    frozen_end timestamptz := '2099-01-31 23:45:00.123456+00';
    renewed_end timestamptz := '2099-02-28 23:45:00.123456+00';
begin
    insert into auth.users(id) values (target);
    insert into public.profiles(user_id, username, display_name, role, must_change_password)
    values (target, 'billing-period-user', 'Billing', 'teacher', false);
    for test_case in select * from (values
        ('monthly', '2099-01-31', '2099-02-28'),
        ('monthly', '2096-01-31', '2096-02-29'),
        ('monthly', '2099-03-31', '2099-04-30'),
        ('monthly', '2099-04-30', '2099-05-30'),
        ('monthly', '2099-12-15', '2100-01-15'),
        ('yearly', '2096-02-29', '2097-02-28')
    ) as cases(cycle, start_date, end_date) loop
        sub := public.server_grant_subscription(target, 'account', target, 'standard', 'monthly',
            (test_case.start_date || ' 23:45:00.123456+00')::timestamptz, 'explicit expiry');
        perform public.server_grant_subscription(target, 'account', target, 'standard',
            test_case.cycle::public.billing_cycle, null, 'early renewal');
        if not exists (select from public.subscriptions where id = sub
            and current_period_end = (test_case.end_date || ' 23:45:00.123456+00')::timestamptz) then
            raise exception 'unexpected early renewal for %', test_case;
        end if;
    end loop;

    perform public.server_update_subscription(target, sub, 'pause', 'freeze');
    update public.subscriptions set paused_duration = frozen_end - now(), current_period_end = now() - interval '10 days'
    where id = sub;
    insert into public.payment_orders(user_id, plan_code, billing_cycle, amount_cents)
    values (target, 'standard', 'monthly', 4900) returning id into payment;
    perform public.server_transition_payment_order(target, payment, 'paid', 'confirm');
    if not exists (select from public.subscriptions where id = sub and status = 'paused'
        and paused_duration = renewed_end - now() and pause_reason = 'manual') then
        raise exception 'paused renewal did not clamp the reconstructed expiry';
    end if;
    perform public.server_update_subscription(target, sub, 'resume', 'resume');
    if not exists (select from public.subscriptions where id = sub and status = 'active' and current_period_end = renewed_end) then
        raise exception 'resumed period does not match frozen duration';
    end if;
end;
$$;
select pass('UTC calendar clamping, explicit expiry, early and paused renewals');
select * from finish();
rollback;
