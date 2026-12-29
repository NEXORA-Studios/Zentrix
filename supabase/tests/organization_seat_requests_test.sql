begin;
select plan(1);

insert into auth.users (id) values
    ('00000000-0000-0000-0000-000000000951'),
    ('00000000-0000-0000-0000-000000000952'),
    ('00000000-0000-0000-0000-000000000953'),
    ('00000000-0000-0000-0000-000000000954');

do $$
declare
    manager uuid := '00000000-0000-0000-0000-000000000951';
    operator_id uuid := '00000000-0000-0000-0000-000000000952';
    teacher uuid := '00000000-0000-0000-0000-000000000953';
    student uuid := '00000000-0000-0000-0000-000000000954';
    org uuid;
    smaller uuid;
    larger uuid;
    invoice uuid;
    stale uuid;
begin
    insert into public.profiles(user_id, username, display_name, role, must_change_password) values
        (manager, 'seat-manager', 'Manager', 'admin', false),
        (operator_id, 'seat-console', 'Console', 'console', false),
        (teacher, 'seat-teacher', 'Teacher', 'teacher', false),
        (student, 'seat-student', 'Student', 'student', false);
    insert into public.user_roles(user_id, role) values (operator_id, 'console') on conflict do nothing;
    org := public.server_save_organization(operator_id, null, 'Seat test', 50, '', 'create');
    insert into public.organization_members(organization_id, user_id, is_manager) values
        (org, manager, true), (org, teacher, false);
    perform set_config('request.jwt.claim.sub', manager::text, true);
    begin
        perform public.organization_manager_create_request(org, 'seat_purchase', 50, null, null, null);
        raise exception 'non-increasing request accepted';
    exception when sqlstate '55000' then null;
    end;
    smaller := public.organization_manager_create_request(org, 'seat_purchase', 80, null, null, null);
    larger := public.organization_manager_create_request(org, 'seat_purchase', 100, null, null, null);
    perform set_config('request.jwt.claim.sub', operator_id::text, true);
    perform public.admin_resolve_organization_request(larger, true, 'first');
    begin
        perform public.admin_resolve_organization_request(smaller, true);
        raise exception 'stale request approved';
    exception when sqlstate '55000' then null;
    end;
    begin
        perform public.admin_resolve_organization_request(larger, true, 'again');
        raise exception 'duplicate approval accepted';
    exception when sqlstate 'P0002' then null;
    end;
    perform public.admin_resolve_organization_request(smaller, false, 'superseded');
    if (select seat_limit from public.organizations where id = org) is distinct from 100
       or not exists (select from public.organization_requests where id = larger and status = 'approved' and resolution_note = 'first')
       or not exists (select from public.organization_requests where id = smaller and status = 'rejected')
       or (select count(*) from public.audit_events where action = 'organization_request_resolved' and object_id = larger::text) <> 1 then
        raise exception 'incorrect contract, resolution or audit after reordered approvals';
    end if;

    begin
        perform public.server_save_organization(operator_id, org, 'Seat test', 1, '', 'below usage');
        raise exception 'manual reduction below usage accepted';
    exception when sqlstate '55000' then null;
    end;
    perform public.server_save_organization(operator_id, org, 'Seat test', 2, '', 'exact usage');
    if (select seat_limit from public.organizations where id = org) is distinct from 2 then
        raise exception 'manual reduction to exact usage failed';
    end if;

    -- Simulate historical over-allocation; a target above the contract may still be too small.
    update public.organizations set seat_limit = 1 where id = org;
    perform set_config('request.jwt.claim.sub', manager::text, true);
    stale := public.organization_manager_create_request(org, 'seat_purchase', 2, null, null, null);
    insert into public.organization_members(organization_id, user_id) values (org, student);
    begin
        perform public.organization_manager_create_request(org, 'seat_purchase', 2, null, null, null);
        raise exception 'request below usage accepted';
    exception when sqlstate '55000' then null;
    end;
    perform set_config('request.jwt.claim.sub', operator_id::text, true);
    begin
        perform public.admin_resolve_organization_request(stale, true);
        raise exception 'approval ignored new occupancy';
    exception when sqlstate '55000' then null;
    end;
    update public.organization_members set removed_at = now() where organization_id = org and user_id = student;
    perform public.admin_resolve_organization_request(stale, true);
    perform public.server_save_organization(operator_id, org, 'Seat test', null, '', 'unlimited');
    perform set_config('request.jwt.claim.sub', manager::text, true);
    begin
        perform public.organization_manager_create_request(org, 'seat_purchase', 100, null, null, null);
        raise exception 'finite purchase allowed on unlimited contract';
    exception when sqlstate '55000' then null;
    end;
    invoice := public.organization_manager_create_request(org, 'invoice', null, 'Seat test', null, 'Billing@example.org');
    perform set_config('request.jwt.claim.sub', operator_id::text, true);
    perform public.admin_resolve_organization_request(invoice, true, 'issued');
    if not exists (select from public.organizations where id = org and seat_limit is null)
       or not exists (select from public.organization_requests where id = invoice and status = 'approved'
                      and contact_email = 'billing@example.org' and resolution_note = 'issued') then
        raise exception 'invoice changed contract or was not processed';
    end if;
end;
$$;
select pass('seat requests enforce current capacity, once-only approval, manual limits and independent invoicing');
select * from finish();
rollback;
