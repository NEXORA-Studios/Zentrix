-- 补齐授权判定、席位占用/释放、组织成员席位与组织优先暂停个人订阅。
-- 依赖 20261221090000_m1_registration_trial_multirole。

-- ------------------------------------------------------------------ 字段补充

alter table public.subscriptions
    add column pause_reason text check (pause_reason is null or pause_reason in ('manual', 'org'));

alter table public.organization_members
    add column removed_at timestamptz;

create index organization_members_active_idx
    on public.organization_members (organization_id)
    where removed_at is null;

-- ------------------------------------------------------------------ 授权查询：包含过期/取消并 fail-closed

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
stable
security definer
set search_path = ''
as $$
    with candidates as (
        select s.*, 1 as priority
        from public.organization_members m
        join public.subscriptions s
          on s.owner_type = 'organization'::public.subscription_owner_type
         and s.owner_id = m.organization_id
        where m.user_id = (select auth.uid())
          and m.removed_at is null

        union all

        select s.*, 2 as priority
        from public.subscription_members sm
        join public.subscriptions s on s.id = sm.subscription_id
        where sm.user_id = (select auth.uid())
          and sm.removed_at is null

        union all

        select s.*, 3 as priority
        from public.subscriptions s
        where s.owner_type = 'account'::public.subscription_owner_type
          and s.owner_id = (select auth.uid())
    ),
    chosen as (
        select *
        from candidates
        order by
            priority asc,
            case
                when status in ('trial'::public.subscription_status, 'active'::public.subscription_status, 'paused'::public.subscription_status)
                    then 0
                else 1
            end asc,
            created_at desc
        limit 1
    )
    select
        coalesce(p.code, 'standard'),
        coalesce(p.name, '标准授权'),
        coalesce(s.status, 'expired'::public.subscription_status),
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
    left join chosen s on true
    left join public.plans p on p.code = s.plan_code;
$$;

-- ------------------------------------------------------------------ 席位释放辅助

create or replace function private.release_user_seats(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_count integer;
begin
    update public.subscription_members
    set removed_at = now()
    where user_id = p_user_id and removed_at is null;
    get diagnostics v_count = row_count;

    update public.organization_members
    set removed_at = now()
    where user_id = p_user_id and removed_at is null;

    return v_count;
end;
$$;

revoke all on function private.release_user_seats(uuid) from public, anon, authenticated;

-- ------------------------------------------------------------------ 管理员账号状态：停用释放席位

create or replace function public.admin_set_user_status(p_user_id uuid, p_status public.account_status, p_reason text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_affected integer;
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if p_user_id = (select auth.uid()) or length(trim(coalesce(p_reason, ''))) = 0 then
        raise exception 'A reason is required and the current administrator cannot disable itself' using errcode = '22023';
    end if;

    if not exists (select 1 from public.profiles p where p.user_id = p_user_id) then
        raise exception 'Account not found' using errcode = 'P0002';
    end if;
    if private.has_role(p_user_id, 'admin'::public.app_role) then
        raise exception 'Administrators can only reset each other''s passwords' using errcode = '42501';
    end if;

    if p_status = 'disabled'::public.account_status
       and not exists (
           select 1
           from public.profiles p
           where private.has_role(p.user_id, 'admin'::public.app_role)
             and p.status = 'active'::public.account_status
             and p.user_id <> p_user_id
       ) then
        raise exception 'Cannot disable the last active administrator' using errcode = '22023';
    end if;

    update public.profiles set status = p_status, updated_at = now() where user_id = p_user_id;
    if not found then raise exception 'Account not found' using errcode = 'P0002'; end if;
    delete from auth.sessions where user_id = p_user_id;
    if p_status = 'disabled'::public.account_status then
        perform private.release_user_seats(p_user_id);
    end if;
    get diagnostics v_affected = row_count;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason, details)
    values ((select auth.uid()), case when p_status = 'disabled'::public.account_status then 'account_disabled' else 'account_enabled' end,
        'profile', p_user_id::text, 'success', p_reason, jsonb_build_object('revoked_sessions', v_affected));
    return v_affected;
end;
$$;

-- ------------------------------------------------------------------ 管理员班级成员：占用/释放个人订阅席位

create or replace function public.admin_set_class_member(p_class_id uuid, p_student_id uuid, p_assign boolean, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_membership_id uuid;
    v_sub_id uuid;
    v_plan_limit integer;
    v_seats integer;
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'A reason is required' using errcode = '22023'; end if;
    if not exists (
        select 1 from public.profiles p
        where p.user_id = p_student_id
          and private.has_role(p.user_id, 'student'::public.app_role)
          and p.status = 'active'::public.account_status
    ) then
        raise exception 'Active student account required' using errcode = '22023';
    end if;

    if p_assign then
        insert into public.class_memberships (class_id, student_id)
        values (p_class_id, p_student_id)
        on conflict (class_id, student_id) do update set removed_at = null
        returning id into v_membership_id;

        select s.id, p.seat_limit into v_sub_id, v_plan_limit
        from public.class_teachers ct
        join public.subscriptions s
          on s.owner_type = 'account'::public.subscription_owner_type
         and s.owner_id = ct.teacher_id
        join public.plans p on p.code = s.plan_code
        where ct.class_id = p_class_id
        order by (s.status in ('trial'::public.subscription_status, 'active'::public.subscription_status, 'paused'::public.subscription_status)) desc,
                 s.created_at desc
        limit 1;

        if v_sub_id is not null
           and not exists (
               select 1 from public.subscription_members sm
               where sm.subscription_id = v_sub_id and sm.user_id = p_student_id and sm.removed_at is null
           ) then
            select count(*) into v_seats
            from public.subscription_members sm
            where sm.subscription_id = v_sub_id and sm.removed_at is null;
            if v_plan_limit is not null and v_seats >= v_plan_limit then
                raise exception '班级席位已满（最多 % 个账号），请联系老师升级订阅', v_plan_limit using errcode = '55000';
            end if;
            insert into public.subscription_members (subscription_id, user_id)
            values (v_sub_id, p_student_id)
            on conflict (subscription_id, user_id) do update set removed_at = null;
        end if;
    else
        update public.class_memberships set removed_at = now()
        where class_id = p_class_id and student_id = p_student_id and removed_at is null
        returning id into v_membership_id;

        update public.subscription_members sm
        set removed_at = now()
        from public.subscriptions s
        where sm.subscription_id = s.id
          and sm.user_id = p_student_id
          and sm.removed_at is null
          and s.owner_type = 'account'::public.subscription_owner_type
          and exists (
              select 1 from public.class_teachers ct
              where ct.class_id = p_class_id and ct.teacher_id = s.owner_id
          )
          and not exists (
              select 1
              from public.class_memberships cm
              join public.class_teachers ct2 on ct2.class_id = cm.class_id
              where cm.student_id = p_student_id
                and cm.removed_at is null
                and ct2.teacher_id = s.owner_id
          );
    end if;

    if v_membership_id is null then raise exception 'Class membership not found' using errcode = 'P0002'; end if;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason, details)
    values ((select auth.uid()), case when p_assign then 'class_student_assigned' else 'class_student_removed' end,
        'class_membership', v_membership_id::text, 'success', p_reason,
        jsonb_build_object('class_id', p_class_id, 'student_id', p_student_id));
end;
$$;

-- ------------------------------------------------------------------ 组织成员：席位上限 + 组织优先暂停/恢复个人订阅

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
    v_has_org_subscription boolean;
    v_row_id integer;
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'A reason is required' using errcode = '22023'; end if;
    if not exists (select 1 from public.profiles p where p.user_id = p_user_id and p.status = 'active'::public.account_status) then
        raise exception 'Active account required' using errcode = '22023';
    end if;

    select o.seat_limit into v_seat_limit from public.organizations o where o.id = p_org_id;
    if not found then raise exception 'Organization not found' using errcode = 'P0002'; end if;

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

        select exists (
            select 1 from public.subscriptions s
            where s.owner_type = 'organization'::public.subscription_owner_type
              and s.owner_id = p_org_id
              and s.status in ('trial'::public.subscription_status, 'active'::public.subscription_status, 'paused'::public.subscription_status)
        ) into v_has_org_subscription;

        if v_has_org_subscription then
            update public.subscriptions s
            set status = 'paused'::public.subscription_status,
                pause_reason = 'org',
                paused_remaining_days = case
                    when s.current_period_end is not null and s.current_period_end > now()
                        then ceil(extract(epoch from (s.current_period_end - now())) / 86400)::integer
                    when s.current_period_end is not null then 0
                    else null
                end,
                updated_at = now()
            where s.owner_type = 'account'::public.subscription_owner_type
              and s.owner_id = p_user_id
              and s.status in ('trial'::public.subscription_status, 'active'::public.subscription_status);
        end if;
    else
        update public.organization_members
        set removed_at = now()
        where organization_id = p_org_id and user_id = p_user_id and removed_at is null;
        if not found then raise exception 'Organization membership not found' using errcode = 'P0002'; end if;

        if not exists (
            select 1
            from public.organization_members m
            join public.subscriptions s
              on s.owner_type = 'organization'::public.subscription_owner_type
             and s.owner_id = m.organization_id
            where m.user_id = p_user_id
              and m.removed_at is null
              and s.status in ('trial'::public.subscription_status, 'active'::public.subscription_status, 'paused'::public.subscription_status)
        ) then
            update public.subscriptions s
            set status = 'active'::public.subscription_status,
                current_period_end = case
                    when s.paused_remaining_days is not null
                        then now() + make_interval(days => s.paused_remaining_days)
                    else s.current_period_end
                end,
                cancel_at_period_end = false,
                paused_remaining_days = null,
                pause_reason = null,
                updated_at = now()
            where s.owner_type = 'account'::public.subscription_owner_type
              and s.owner_id = p_user_id
              and s.status = 'paused'::public.subscription_status
              and s.pause_reason = 'org';
        end if;
    end if;

    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason, details)
    values ((select auth.uid()), case when p_assign then 'organization_member_assigned' else 'organization_member_removed' end,
        'organization', p_org_id::text, 'success', p_reason, jsonb_build_object('organization_id', p_org_id, 'user_id', p_user_id));
end;
$$;

revoke all on function public.admin_set_organization_member(uuid, uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.admin_set_organization_member(uuid, uuid, boolean, text) to authenticated;

-- ------------------------------------------------------------------ 组织订阅生效/失效时同步暂停/恢复成员个人订阅

create or replace function public.server_sync_organization_pause(p_org_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_has_live boolean;
begin
    if coalesce(auth.role(), '') <> 'service_role' then
        raise exception 'Server role required' using errcode = '42501';
    end if;
    if p_org_id is null then raise exception 'Invalid organization' using errcode = '22023'; end if;

    select exists (
        select 1 from public.subscriptions s
        where s.owner_type = 'organization'::public.subscription_owner_type
          and s.owner_id = p_org_id
          and s.status in ('trial'::public.subscription_status, 'active'::public.subscription_status, 'paused'::public.subscription_status)
    ) into v_has_live;

    if v_has_live then
        update public.subscriptions s
        set status = 'paused'::public.subscription_status,
            pause_reason = 'org',
            paused_remaining_days = case
                when s.current_period_end is not null and s.current_period_end > now()
                    then ceil(extract(epoch from (s.current_period_end - now())) / 86400)::integer
                when s.current_period_end is not null then 0
                else null
            end,
            updated_at = now()
        from public.organization_members m
        where m.organization_id = p_org_id
          and m.removed_at is null
          and s.owner_type = 'account'::public.subscription_owner_type
          and s.owner_id = m.user_id
          and s.status in ('trial'::public.subscription_status, 'active'::public.subscription_status);
    else
        update public.subscriptions s
        set status = 'active'::public.subscription_status,
            current_period_end = case
                when s.paused_remaining_days is not null
                    then now() + make_interval(days => s.paused_remaining_days)
                else s.current_period_end
            end,
            paused_remaining_days = null,
            pause_reason = null,
            updated_at = now()
        where s.owner_type = 'account'::public.subscription_owner_type
          and s.status = 'paused'::public.subscription_status
          and s.pause_reason = 'org'
          and exists (
              select 1 from public.organization_members m
              where m.user_id = s.owner_id
                and m.organization_id = p_org_id
                and m.removed_at is null
          )
          and not exists (
              select 1
              from public.organization_members m2
              join public.subscriptions s2
                on s2.owner_type = 'organization'::public.subscription_owner_type
               and s2.owner_id = m2.organization_id
              where m2.user_id = s.owner_id
                and m2.removed_at is null
                and s2.status in ('trial'::public.subscription_status, 'active'::public.subscription_status, 'paused'::public.subscription_status)
          );
    end if;
end;
$$;

revoke all on function public.server_sync_organization_pause(uuid) from public, anon, authenticated;
grant execute on function public.server_sync_organization_pause(uuid) to service_role;
