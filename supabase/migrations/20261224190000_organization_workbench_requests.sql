-- M3：组织工作台、组织管理员、席位增购申请与统一开票申请。

alter table public.organization_members
    add column is_manager boolean not null default false;

-- 移除成员时自动清除管理员标记，重新加入不会继承旧权限。
create or replace function private.clear_org_manager_on_remove()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if new.removed_at is not null then
        new.is_manager := false;
    end if;
    return new;
end;
$$;

revoke all on function private.clear_org_manager_on_remove() from public, anon, authenticated;

create trigger organization_members_clear_manager_on_remove
before update of removed_at on public.organization_members
for each row execute function private.clear_org_manager_on_remove();

create table public.organization_requests (
    id uuid primary key default gen_random_uuid(),
    organization_id uuid not null references public.organizations (id) on delete cascade,
    requested_by uuid not null references public.profiles (user_id) on delete restrict,
    kind text not null check (kind in ('seat_purchase', 'invoice')),
    requested_seat_limit integer check (requested_seat_limit is null or requested_seat_limit between 1 and 100000),
    invoice_title text,
    tax_id text,
    contact_email text,
    note text not null default '',
    status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
    resolution_note text,
    handled_by uuid references public.profiles (user_id) on delete set null,
    handled_at timestamptz,
    created_at timestamptz not null default now(),
    check (kind <> 'seat_purchase' or requested_seat_limit is not null),
    check (kind <> 'invoice' or (invoice_title is not null and contact_email is not null))
);

create index organization_requests_org_idx on public.organization_requests (organization_id, created_at desc);
create index organization_requests_status_idx on public.organization_requests (status, created_at);

alter table public.organization_requests enable row level security;
revoke all on public.organization_requests from anon, authenticated;
grant select, insert, update, delete on public.organization_requests to service_role;

create or replace function public.admin_set_organization_manager(
    p_org_id uuid,
    p_user_id uuid,
    p_is_manager boolean,
    p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if length(trim(coalesce(p_reason, ''))) = 0 then
        raise exception 'A reason is required' using errcode = '22023';
    end if;
    update public.organization_members m
    set is_manager = coalesce(p_is_manager, false)
    where m.organization_id = p_org_id and m.user_id = p_user_id and m.removed_at is null;
    if not found then
        raise exception 'Organization membership not found' using errcode = 'P0002';
    end if;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason, details)
    values ((select auth.uid()), 'organization_manager_updated', 'organization', p_org_id::text, 'success', p_reason,
        jsonb_build_object('organization_id', p_org_id, 'user_id', p_user_id, 'is_manager', coalesce(p_is_manager, false)));
end;
$$;

revoke all on function public.admin_set_organization_manager(uuid, uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.admin_set_organization_manager(uuid, uuid, boolean, text) to authenticated;

-- ------------------------------------------------------------------ 请求 RPC（组织管理员建单 / 管理员审批）

create or replace function public.organization_manager_create_request(
    p_organization_id uuid,
    p_kind text,
    p_requested_seat_limit integer,
    p_invoice_title text,
    p_tax_id text,
    p_contact_email text,
    p_note text default ''
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_id uuid;
begin
    if (select auth.uid()) is null
       or not exists (
           select 1 from public.organization_members m
           where m.organization_id = p_organization_id
             and m.user_id = (select auth.uid())
             and m.is_manager
             and m.removed_at is null
       ) then
        raise exception 'Organization manager required' using errcode = '42501';
    end if;
    if p_kind not in ('seat_purchase', 'invoice') then
        raise exception 'Invalid request kind' using errcode = '22023';
    end if;
    if p_kind = 'seat_purchase' then
        if p_requested_seat_limit is null or p_requested_seat_limit not between 1 and 100000 then
            raise exception 'requestedSeatLimit must be between 1 and 100000' using errcode = '22023';
        end if;
    else
        if p_invoice_title is null or length(trim(p_invoice_title)) not between 1 and 180 then
            raise exception 'invoiceTitle is required' using errcode = '22023';
        end if;
        if p_contact_email is null or p_contact_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
            raise exception 'contactEmail is required' using errcode = '22023';
        end if;
    end if;
    if length(coalesce(p_note, '')) > 2000 then
        raise exception 'note is too long' using errcode = '22023';
    end if;

    insert into public.organization_requests (
        organization_id, requested_by, kind, requested_seat_limit,
        invoice_title, tax_id, contact_email, note
    )
    values (
        p_organization_id, (select auth.uid()), p_kind, p_requested_seat_limit,
        p_invoice_title, p_tax_id, lower(p_contact_email), coalesce(p_note, '')
    )
    returning id into v_id;
    return v_id;
end;
$$;

revoke all on function public.organization_manager_create_request(uuid, text, integer, text, text, text, text) from public, anon, authenticated;
grant execute on function public.organization_manager_create_request(uuid, text, integer, text, text, text, text) to authenticated;

create or replace function public.admin_resolve_organization_request(
    p_request_id uuid,
    p_approve boolean,
    p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_kind text;
    v_org_id uuid;
    v_seat_limit integer;
begin
    if (select auth.uid()) is null or not private.is_active_admin() then
        raise exception 'Active administrator required' using errcode = '42501';
    end if;
    if p_approve is null then
        raise exception 'approve is required' using errcode = '22023';
    end if;
    select r.kind, r.organization_id, r.requested_seat_limit
      into v_kind, v_org_id, v_seat_limit
    from public.organization_requests r
    where r.id = p_request_id and r.status = 'pending';
    if not found then
        raise exception 'Organization request not found or already handled' using errcode = 'P0002';
    end if;

    update public.organization_requests
    set status = case when p_approve then 'approved' else 'rejected' end,
        resolution_note = p_note,
        handled_by = (select auth.uid()),
        handled_at = now()
    where id = p_request_id;

    if p_approve and v_kind = 'seat_purchase' then
        update public.organizations
        set seat_limit = v_seat_limit, updated_at = now()
        where id = v_org_id;
    end if;

    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason, details)
    values ((select auth.uid()), 'organization_request_resolved', 'organization_request', p_request_id::text, 'success',
        p_note,
        jsonb_build_object('organization_id', v_org_id, 'approved', p_approve, 'requested_seat_limit', v_seat_limit));
end;
$$;

revoke all on function public.admin_resolve_organization_request(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.admin_resolve_organization_request(uuid, boolean, text) to authenticated;
