begin;
select plan(3);

do $$
declare
    operator_id uuid := gen_random_uuid();
    teacher uuid := gen_random_uuid();
    outsider uuid := gen_random_uuid();
    learner uuid := gen_random_uuid();
    fresh uuid := gen_random_uuid();
    org uuid := gen_random_uuid();
    class_org uuid;
    class_personal uuid;
    org_sub uuid;
    personal uuid;
    key_id uuid;
    result jsonb;
    admin_session uuid := gen_random_uuid();
    teacher_session uuid := gen_random_uuid();
    learner_session uuid := gen_random_uuid();
    admin_claims text := jsonb_build_object('role','authenticated','sub',operator_id,'session_id',admin_session)::text;
    teacher_claims text := jsonb_build_object('role','authenticated','sub',teacher,'session_id',teacher_session)::text;
    learner_claims text := jsonb_build_object('role','authenticated','sub',learner,'session_id',learner_session)::text;
    service_claims text := '{"role":"service_role"}';
begin
    insert into auth.users(id) values (operator_id), (teacher), (outsider), (learner), (fresh);
    insert into auth.sessions(id,user_id,created_at,updated_at) values
        (admin_session,operator_id,now(),now()), (teacher_session,teacher,now(),now()), (learner_session,learner,now(),now());
    insert into public.profiles(user_id,username,display_name,role,must_change_password) values
        (operator_id,'wg-console','Console','console',false), (outsider,'wg-outside','Outside','teacher',false),
        (learner,'wg-learner','Learner','student',false);
    insert into public.organizations(id,name,seat_limit) values (org,'Workspace Guard',4);

    perform set_config('request.jwt.claims',service_claims,true);
    perform public.server_complete_registration(teacher,'wg-teacher','Teacher','wg-teacher@example.org','teacher');
    perform public.server_complete_registration(fresh,'wg-fresh','Fresh','wg-fresh@example.org','teacher');
    personal := public.server_grant_subscription(operator_id,'account',teacher,'standard','manual',now()+interval '10 days','preprovision');
    result := public.server_activate_role(teacher,'teacher');
    if (result->>'subscription_id')::uuid is distinct from personal or result->>'trial_expires_at' is not null
       or (result->>'already_active')::boolean is distinct from false
       or exists (select from public.trial_grants where user_id = teacher) then
        raise exception 'pre-provisioned entitlement was not preserved';
    end if;
    perform set_config('request.jwt.claims',admin_claims,true);
    perform public.admin_create_class('Owner class','UTC',teacher,'personal',null);
    select id into strict class_personal from public.classes where personal_owner_id = teacher;
    begin
        perform public.admin_set_class_teacher(class_personal,outsider,true,'assign');
        raise exception 'personal class accepted a non-owner';
    exception when insufficient_privilege then null; end;
    org_sub := public.server_grant_subscription(operator_id,'organization',org,'org_standard','manual',now()+interval '3 days','open');
    perform public.admin_set_organization_member(org,teacher,true,'assign');
    perform public.admin_set_organization_member(org,fresh,true,'assign before activation');
    perform set_config('request.jwt.claims',service_claims,true);
    result := public.server_activate_role(fresh,'teacher');
    if result->>'trial_expires_at' is null or not exists (select from public.subscriptions
        where id = (result->>'subscription_id')::uuid and status = 'paused' and pause_reason = 'org'
            and paused_duration = interval '7 days') then
        raise exception 'new teacher trial did not freeze under live organization coverage';
    end if;
    perform set_config('request.jwt.claims',admin_claims,true);
    class_org := public.admin_create_class('Organization class','UTC',teacher,'organization',org);
    perform public.admin_set_class_member(class_org,learner,true,'assign');
    begin
        perform public.admin_set_class_teacher(class_org,outsider,true,'assign');
        raise exception 'organization class accepted an outside teacher';
    exception when insufficient_privilege then null; end;
    perform set_config('request.jwt.claims',teacher_claims,true);
    key_id := public.teacher_create_registration_key(class_org,'WGORG04');
    perform public.server_update_subscription(operator_id,org_sub,'expire','explicit expiry');
    execute 'set local role authenticated';
    if not exists (select from public.classes where id = class_org) then raise exception 'expiry hid class history'; end if;
    begin
        perform public.teacher_create_registration_key(class_org,'WGORG05');
        raise exception 'expired organization allowed key creation';
    exception when sqlstate '55000' then null; end;
    execute 'reset role';
    perform public.server_grant_subscription(operator_id,'organization',org,'org_standard','manual',null,'reopen');
    perform set_config('request.jwt.claims',admin_claims,true);
    perform public.admin_set_organization_member(org,teacher,false,'leave');
    perform public.admin_set_organization_member(org,learner,false,'leave');
    perform public.admin_set_organization_member(org,teacher,true,'allocate again');
    perform public.admin_set_organization_member(org,learner,true,'allocate again');
    if not exists (select from public.registration_keys where id = key_id and revoked_at is null)
       or not exists (select from public.class_memberships where class_id = class_org and student_id = learner and removed_at is not null) then
        raise exception 'organization removal discarded history';
    end if;
    execute 'set local role authenticated';
    perform set_config('request.jwt.claims',teacher_claims,true);
    if exists (select from public.classes where id = class_org) then raise exception 'teacher assignment returned on rejoin'; end if;
    perform set_config('request.jwt.claims',learner_claims,true);
    if exists (select from public.classes where id = class_org) then raise exception 'learner enrollment returned on rejoin'; end if;
    execute 'reset role';
end;
$$;
select pass('workspace writes honor target ownership, organization revocation leaves history, teacher activation preserves grants');

do $$
declare
    operator_id uuid := gen_random_uuid();
    operator_session uuid := gen_random_uuid();
    teacher uuid := gen_random_uuid();
    student uuid;
    inactive uuid;
    class_a uuid;
    class_b uuid;
    other_class uuid;
    org uuid := gen_random_uuid();
    original uuid;
    replacement uuid;
    own_student uuid;
    student_grant uuid;
    i integer;
begin
    insert into auth.users(id) values (operator_id), (teacher);
    insert into auth.sessions(id,user_id,created_at,updated_at) values (operator_session,operator_id,now(),now());
    perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',operator_id,'session_id',operator_session)::text,true);
    insert into public.profiles(user_id,username,display_name,role,must_change_password) values
        (operator_id,'wg-renew-console','Console','console',false), (teacher,'wg-renew-teacher','Teacher','teacher',false);
    insert into public.organizations(id,name) values (org,'Coverage');
    perform public.server_grant_subscription(operator_id,'organization',org,'org_standard','manual',null,'open');
    original := public.server_grant_subscription(operator_id,'account',teacher,'pro','manual',null,'open');
    class_a := public.admin_create_class('Renew A','UTC',teacher,'personal',null);
    class_b := public.admin_create_class('Renew B','UTC',teacher,'personal',null);
    insert into public.classes(name,timezone) values ('Unrelated','UTC') returning id into other_class;
    for i in 1..9 loop
        student := gen_random_uuid();
        insert into auth.users(id) values (student);
        insert into public.profiles(user_id,username,display_name,role,must_change_password)
        values (student,'wg-renew-'||i,'Student','student',false);
        if i < 9 then
            perform public.admin_set_class_member(class_a,student,true,'assign');
            perform public.admin_set_class_member(class_b,student,true,'second class');
            if i = 1 then own_student := student; end if;
        else
            insert into public.class_memberships(class_id,student_id) values (other_class,student);
            insert into public.subscription_members(subscription_id,user_id) values (original,student);
        end if;
    end loop;
    begin
        perform public.server_grant_subscription(operator_id,'account',teacher,'standard','manual',null,'downgrade');
        raise exception 'existing plan was downgraded below capacity';
    exception when sqlstate '55000' then null; end;
    perform public.server_update_subscription(operator_id,original,'expire','expire');
    begin
        perform public.server_grant_subscription(operator_id,'account',teacher,'standard','manual',null,'try reopening');
        raise exception 'new plan was granted below required capacity';
    exception when sqlstate '55000' then null; end;
    if (select count(*) from public.subscriptions where owner_id = teacher) <> 1 then
        raise exception 'failed reopen left a subscription row';
    end if;
    student_grant := public.server_grant_subscription(operator_id,'account',own_student,'standard','manual',now()+interval '2 days','open');
    perform public.admin_set_organization_member(org,own_student,true,'join');
    perform public.admin_set_user_status(own_student,'disabled','release seats');
    perform public.admin_set_user_status(own_student,'active','restore account only');
    if exists (select from public.class_memberships where student_id = own_student and removed_at is null)
       or exists (select from public.organization_members where user_id = own_student and removed_at is null)
       or not exists (select from public.subscriptions where id = student_grant and status = 'active'
            and current_period_end = now()+interval '2 days')
       or not exists (select from public.subscription_members where subscription_id = student_grant
            and user_id = own_student and removed_at is null) then
        raise exception 'reactivation did not preserve only the account entitlement';
    end if;
    replacement := public.server_grant_subscription(operator_id,'account',teacher,'standard','manual',null,'reopen');
    if replacement = original or (select count(*) from public.subscription_members where subscription_id = replacement
        and removed_at is null) <> 8 or exists (select from public.subscription_members where subscription_id = replacement
        and user_id in (student,own_student)) then
        raise exception 'replacement seats must deduplicate and exclude revoked/unrelated students';
    end if;
end;
$$;
select pass('explicit expiry/reopen restores only current deduplicated seats and rejects over-capacity changes atomically');

select ok(not has_function_privilege('authenticated','private.student_offering_write_grant(uuid,uuid)','execute')
    and not has_function_privilege('anon','private.check_trial_run_budget(uuid,uuid)','execute'),
    'internal grant resolution and quota functions are not client callable');
select * from finish();
rollback;
