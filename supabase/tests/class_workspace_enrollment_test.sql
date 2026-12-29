begin;
select plan(1);

-- Fail late to check that account suspension, membership, seat and Key writes
-- all roll back with the activation audit rather than surviving separately.
create function pg_temp.fail_class_activation() returns trigger language plpgsql as $$
begin
    if new.action = 'role_activated' and current_setting('test.reject_activation', true) = 'yes' then
        raise exception 'reject activation audit' using errcode = 'P0404';
    end if;
    return new;
end;
$$;
create trigger fail_class_activation before insert on public.audit_events
    for each row execute function pg_temp.fail_class_activation();

do $$
declare
    operator_id uuid := gen_random_uuid();
    teacher uuid := gen_random_uuid();
    learner uuid := gen_random_uuid();
    existing uuid := gen_random_uuid();
    pending uuid := gen_random_uuid();
    blocked uuid := gen_random_uuid();
    org_only uuid := gen_random_uuid();
    expired_learner uuid := gen_random_uuid();
    org_only_class uuid;
    org uuid := gen_random_uuid();
    other_org uuid := gen_random_uuid();
    operator_session uuid := gen_random_uuid();
    teacher_session uuid := gen_random_uuid();
    admin_claims text := jsonb_build_object('role','authenticated','sub',operator_id,'session_id',operator_session)::text;
    teacher_claims text := jsonb_build_object('role','authenticated','sub',teacher,'session_id',teacher_session)::text;
    service_claims text := '{"role":"service_role"}';
    class_a uuid;
    class_b uuid;
    class_c uuid;
    legacy uuid;
    personal uuid;
    trial uuid;
    key_id uuid;
    preview jsonb;
    existing_preview jsonb;
    stale jsonb;
    user_id_i uuid;
    seat_7 uuid;
    seat_8 uuid;
begin
    if to_regprocedure('public.server_activate_role(uuid,public.app_role)') is not null
       or has_function_privilege('authenticated','public.server_activate_role(uuid,public.app_role,jsonb)','execute')
       or not has_function_privilege('service_role','public.server_activate_role(uuid,public.app_role,jsonb)','execute')
       or has_function_privilege('anon','public.teacher_create_class(text,text,text,uuid)','execute')
       or has_function_privilege('authenticated','public.server_preview_student_activation(uuid)','execute')
       or has_function_privilege('authenticated','private.class_admission(uuid,uuid,text)','execute')
       or not has_function_privilege('service_role','public.server_preview_student_activation(uuid)','execute') then
        raise exception 'unexpected workspace grants';
    end if;
    insert into auth.users(id) values (operator_id),(teacher),(learner),(existing),(pending),(blocked);
    insert into auth.sessions(id,user_id,created_at,updated_at)
        values (operator_session,operator_id,now(),now()),(teacher_session,teacher,now(),now());
    insert into public.profiles(user_id,username,display_name,role,must_change_password)
        values (operator_id,'a04-console','Console','console',false);
    insert into public.organizations(id,name,seat_limit) values (org,'Workspace A',3),(other_org,'Workspace B',10);
    perform set_config('request.jwt.claims',service_claims,true);
    perform public.server_complete_registration(teacher,'a04-teacher','Teacher','a04@example.org','teacher');
    trial := (public.server_activate_role(teacher,'teacher')->>'subscription_id')::uuid;
    if trial is null or not private.user_is_trial(teacher) then raise exception 'teacher trial lost'; end if;
    perform set_config('request.jwt.claims',teacher_claims,true);
    personal := public.teacher_create_class('Personal','UTC','personal',null);
    perform public.teacher_create_registration_key(personal,'PERSON04');
    begin
        perform public.admin_create_class('Denied','UTC',teacher,'personal',null);
        raise exception 'teacher could create as Console';
    exception when insufficient_privilege then null; end;
    begin
        perform public.teacher_create_class('Denied','UTC','organization',org);
        raise exception 'teacher could create in an unrelated organization';
    exception when insufficient_privilege then null; end;
    perform set_config('request.jwt.claims',admin_claims,true);
    legacy := public.admin_create_class('Old client','UTC');
    if not exists (select from public.classes where id = legacy and workspace_type = 'legacy'
        and organization_id is null and personal_owner_id is null) then raise exception 'legacy guessed a workspace'; end if;
    perform public.admin_set_class_teacher(legacy,teacher,true,'assign');
    perform public.admin_set_organization_member(org,teacher,true,'member');
    begin
        perform public.admin_create_class('Denied','UTC',teacher,'organization',org);
        raise exception 'inactive organization allowed creation';
    exception when sqlstate '55000' then null; end;
    perform public.server_grant_subscription(operator_id,'organization',org,'org_standard','manual',null,'active');
    perform public.server_grant_subscription(operator_id,'organization',other_org,'org_standard','manual',null,'active');
    perform public.admin_set_organization_member(other_org,teacher,true,'alternate workspace');
    class_b := public.admin_create_class('B','UTC',teacher,'organization',org);
    perform set_config('request.jwt.claims',teacher_claims,true);
    class_a := public.teacher_create_class('A','UTC','organization',org);
    class_c := public.teacher_create_class('C','UTC','organization',other_org);
    if not exists (select from public.class_teachers where class_id = class_b and teacher_id = teacher)
       or not exists (select from public.classes where id = class_a and organization_id = org)
       or not exists (select from public.classes where id = class_c and organization_id = other_org) then
        raise exception 'incorrect class workspace or teacher';
    end if;
    begin
        update public.classes set organization_id = other_org where id = class_a;
        raise exception 'workspace changed';
    exception when invalid_parameter_value then null; end;
    begin
        perform public.teacher_create_class('Paused','UTC','personal',null);
        raise exception 'paused personal plan allowed new class';
    exception when sqlstate '55000' then null; end;
    key_id := public.teacher_create_registration_key(class_a,'ORGKEY04');
    perform set_config('request.jwt.claims',service_claims,true);
    perform public.server_complete_registration(learner,'a04-learner','Learner',null,'student','ORGKEY04');
    perform public.server_complete_registration(existing,'a04-existing','Existing',null,'student','ORGKEY04');
    perform public.server_complete_registration(pending,'a04-pending','Pending',null,'student','ORGKEY04');
    insert into public.subscriptions(owner_type,owner_id,plan_code,status,source,current_period_end)
        values ('account',learner,'standard','trial','trial',now()+interval '2 days');
    preview := public.server_preview_student_activation(learner);
    if preview is null or not preview @> jsonb_build_object('organization_id',org,'organization_name','Workspace A',
        'workspace_type','organization','class_id',class_a,'already_member',false,'organization_active',true,'will_pause_personal',true)
       or exists (select from public.organization_members where user_id = learner) then
        raise exception 'bad preview or reservation: %',preview;
    end if;
    existing_preview := public.server_preview_student_activation(existing);
    perform set_config('request.jwt.claims',admin_claims,true);
    perform public.admin_set_organization_member(org,existing,true,'manual before activation');
    perform set_config('request.jwt.claims',service_claims,true);
    begin
        perform public.server_activate_role(existing,'student',existing_preview);
        raise exception 'stale membership accepted';
    exception when sqlstate 'P0409' then null; end;
    if exists (select from public.class_memberships where student_id = existing)
       or exists (select from public.role_activations where user_id = existing and activated_at is not null)
       or exists (select from public.user_roles where user_id = existing and role = 'student') then
        raise exception 'stale membership wrote activation state';
    end if;
    -- The membership has not changed for this learner, but their trial expired after preview.
    update public.subscriptions set current_period_end = now() - interval '1 hour'
        where owner_type = 'account' and owner_id = learner;
    begin
        perform public.server_activate_role(learner,'student',preview);
        raise exception 'stale pause impact accepted';
    exception when sqlstate 'P0409' then null; end;
    update public.subscriptions set current_period_end = now() + interval '2 days'
        where owner_type = 'account' and owner_id = learner;
    foreach stale in array array[null::jsonb, preview || jsonb_build_object('class_id',class_b),
        preview || jsonb_build_object('organization_id',other_org), preview || '{"will_pause_personal":false}'::jsonb,
        preview || '{"organization_active":false}'::jsonb] loop
        begin
            perform public.server_activate_role(learner,'student',stale);
            raise exception 'invalid confirmation accepted: %',stale;
        exception when sqlstate 'P0409' then null; end;
    end loop;
    perform set_config('test.reject_activation','yes',true);
    begin
        perform public.server_activate_role(learner,'student',preview);
        raise exception 'expected injected audit failure';
    exception when sqlstate 'P0404' then null; end;
    perform set_config('test.reject_activation','no',true);
    if exists (select from public.organization_members where user_id = learner)
       or exists (select from public.class_memberships where student_id = learner)
       or exists (select from public.subscriptions where owner_id = learner and status <> 'trial')
       or (select used_count from public.registration_keys where id = key_id) <> 0 then
        raise exception 'partial activation survived rollback';
    end if;
    perform public.server_activate_role(learner,'student',preview);
    perform public.server_activate_role(learner,'student');
    perform public.server_activate_role(existing,'student',public.server_preview_student_activation(existing)); -- refreshed at capacity
    if public.server_preview_student_activation(learner) is not null
       or not exists (select from public.organization_members where user_id = learner and organization_id = org and join_source = 'key')
       or not exists (select from public.organization_members where user_id = existing and organization_id = org and join_source = 'manual')
       or not exists (select from public.subscriptions where owner_id = learner and status = 'paused' and pause_reason = 'org')
       or exists (select from public.subscription_members where subscription_id = trial and user_id = learner) then
        raise exception 'wrong membership, pause or duplicate seat';
    end if;
    begin
        perform public.server_activate_role(pending,'student',public.server_preview_student_activation(pending));
        raise exception 'last seat race was not rechecked';
    exception when sqlstate '55000' then null; end;
    begin
        perform public.server_complete_registration(blocked,'a04-blocked','Blocked',null,'student','ORGKEY04');
        raise exception 'over-capacity precheck accepted';
    exception when sqlstate '55000' then null; end;
    if exists (select from public.profiles where user_id = blocked)
       or exists (select from public.organization_members where user_id = pending)
       or exists (select from public.class_memberships where student_id = pending)
       or (select used_count from public.registration_keys where id = key_id) <> 2 then
        raise exception 'full organization consumed Key, profile or membership';
    end if;

    perform set_config('request.jwt.claims',admin_claims,true);
    perform public.admin_set_class_member(class_b,learner,true,'reuse at capacity');
    perform public.admin_set_class_member(class_a,learner,false,'other class remains');
    if not exists (select from public.organization_members where user_id = learner and removed_at is null and join_source = 'key') then
        raise exception 'premature release or source overwritten';
    end if;
    perform public.admin_set_class_member(class_b,learner,false,'last class');
    if exists (select from public.organization_members where user_id = learner and removed_at is null)
       or not exists (select from public.subscriptions where owner_id = learner and status = 'trial'
            and current_period_end = now()+interval '2 days') then raise exception 'last class did not release and restore'; end if;
    perform public.admin_set_class_member(class_a,learner,true,'Console rejoin');
    perform public.admin_set_class_member(class_a,learner,false,'manual membership stays');
    perform public.admin_set_class_member(class_a,existing,false,'existing member stays');
    if (select count(*) from public.organization_members where user_id in (learner,existing)
        and removed_at is null and join_source = 'manual') <> 2 then raise exception 'manual membership lost'; end if;
    perform public.admin_set_organization_member(org,learner,false,'release');
    -- A removed manual membership can rejoin via Key and acquire a new source.
    perform public.admin_set_organization_member(org,pending,true,'previous membership');
    perform public.admin_set_organization_member(org,pending,false,'end previous membership');
    perform set_config('request.jwt.claims',service_claims,true);
    perform public.server_activate_role(pending,'student',public.server_preview_student_activation(pending));
    perform set_config('request.jwt.claims',admin_claims,true);
    perform public.admin_set_organization_manager(org,pending,true,'retain manager');
    perform public.admin_set_class_member(class_a,pending,false,'manager remains');
    if not exists (select from public.organization_members where user_id = pending and removed_at is null
        and join_source = 'key' and is_manager) then raise exception 'manager lost on exit'; end if;
    perform public.admin_set_organization_manager(org,pending,false,'no longer manager');
    insert into public.user_roles(user_id,role) values (pending,'teacher');
    perform public.admin_set_class_teacher(class_b,pending,true,'also teaches');
    perform public.admin_set_class_member(class_a,pending,true,'rejoin class');
    perform public.admin_set_class_member(class_a,pending,false,'teacher remains');
    if not exists (select from public.organization_members where user_id = pending and removed_at is null) then
        raise exception 'organization teacher lost on exit'; end if;
    update public.organization_members set join_source = 'unknown' where user_id = existing and organization_id = org;
    perform public.admin_set_class_member(class_a,existing,true,'legacy member');
    perform public.admin_set_class_member(class_a,existing,false,'unknown source stays');
    if not exists (select from public.organization_members where user_id = existing and removed_at is null and join_source = 'unknown') then
        raise exception 'historical member lost on exit'; end if;
    begin
        perform public.admin_set_class_member(class_a,learner,true,'full');
        raise exception 'Console overbooked organization';
    exception when sqlstate '55000' then null; end;

    -- Remove the current teacher assignment: personal charging is still fixed.
    perform public.admin_set_class_teacher(personal,teacher,false,'change teaching team');
    for i in 1..8 loop
        user_id_i := gen_random_uuid();
        insert into auth.users(id) values (user_id_i);
        if i = 7 then
            seat_7 := user_id_i;
            perform set_config('request.jwt.claims',service_claims,true);
            perform public.server_complete_registration(seat_7,'a04-seat7','Seventh',null,'student','PERSON04');
            perform public.server_activate_role(seat_7,'student');
            perform set_config('request.jwt.claims',admin_claims,true);
        else
            insert into public.profiles(user_id,username,display_name,role,must_change_password)
            values (user_id_i,'a04-seat'||i,'Seat','student',false);
            if i < 7 then perform public.admin_set_class_member(personal,user_id_i,true,'seat');
            else seat_8 := user_id_i; end if;
        end if;
    end loop;
    if (select count(*) from public.subscription_members where subscription_id = trial and removed_at is null) <> 8 then
        raise exception 'incorrect paused personal seats'; end if;
    begin
        perform public.admin_set_class_member(personal,seat_8,true,'eighth');
        raise exception 'eighth learner accepted';
    exception when sqlstate '55000' then null; end;
    perform public.admin_set_class_member(legacy,seat_7,true,'legacy uses teacher subscription');
    perform public.admin_set_class_member(personal,seat_7,false,'legacy class retains seat');
    if not exists (select from public.subscription_members where subscription_id = trial and user_id = seat_7 and removed_at is null) then
        raise exception 'premature personal seat release'; end if;
    perform public.admin_set_class_member(legacy,seat_7,false,'release last personal seat');
    perform public.admin_set_class_member(personal,seat_8,true,'released capacity');
    perform public.admin_set_user_status(seat_8,'disabled','release disabled account');
    if exists (select from public.subscription_members where subscription_id = trial and user_id = seat_8 and removed_at is null) then
        raise exception 'disabled learner retained seat'; end if;

    -- Valid Keys still admit into expired personal workspaces, but cannot
    -- manufacture a writable subscription. An org-only teacher needs no personal plan.
    update public.subscriptions set status = 'expired', current_period_end = now() - interval '1 hour' where id = trial;
    perform set_config('request.jwt.claims',service_claims,true);
    perform public.server_complete_registration(blocked,'a04-expired','Expired',null,'student','PERSON04');
    perform public.server_activate_role(blocked,'student');
    if not exists (select from public.server_effective_subscription(blocked) where id = trial and status = 'expired') then
        raise exception 'expired class should remain read-only'; end if;
    insert into auth.users(id) values (org_only),(expired_learner);
    insert into public.profiles(user_id,username,display_name,role,must_change_password)
        values (org_only,'a04-org-only','Org teacher','teacher',false);
    perform set_config('request.jwt.claims',admin_claims,true);
    perform public.admin_set_organization_member(other_org,org_only,true,'no personal plan');
    org_only_class := public.admin_create_class('Org only','UTC',org_only,'organization',other_org);
    insert into public.registration_keys(class_id,created_by,code) values (org_only_class,org_only,'ORGONLY04');
    perform set_config('request.jwt.claims',service_claims,true);
    perform public.server_complete_registration(expired_learner,'a04-org-student','Org student',null,'student','ORGONLY04');
    perform public.server_activate_role(expired_learner,'student',public.server_preview_student_activation(expired_learner));
    if not exists (select from public.server_effective_subscription(expired_learner)
        where owner_type = 'organization' and owner_id = other_org and status = 'active')
        or exists (select from public.subscription_members where user_id = expired_learner) then
        raise exception 'org-only class did not select organization entitlement'; end if;
    perform set_config('request.jwt.claims',admin_claims,true);
    perform public.admin_set_organization_member(other_org,expired_learner,false,'manual removal');
    perform public.admin_set_organization_member(other_org,expired_learner,true,'manual rejoin');
    if exists (select from public.class_memberships where class_id = org_only_class
        and student_id = expired_learner and removed_at is null) then
        raise exception 'organization seat silently restored a previous class';
    end if;
    perform public.admin_set_class_member(org_only_class,expired_learner,true,'explicit class readmission');
    perform public.admin_set_class_member(org_only_class,expired_learner,false,'membership source has changed');
    if not exists (select from public.organization_members where organization_id = other_org
        and user_id = expired_learner and removed_at is null and join_source = 'manual') then
        raise exception 'manual rejoin inherited Key provenance'; end if;
end;
$$;
select pass('workspace creation and immutable ownership, precheck/activation, shared seat limits and source-aware release');
select * from finish();
rollback;
