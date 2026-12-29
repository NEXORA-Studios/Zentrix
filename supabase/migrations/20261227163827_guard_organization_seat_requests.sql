-- Lock before counting: a waiter must see the contract and occupancy after the
-- previous writer commits. Only the two authenticated definer RPCs call this.
create function private.check_organization_seat_purchase(p_org_id uuid, p_target integer)
returns void language plpgsql security invoker set search_path = '' as $$
declare
    v_limit integer;
    v_used bigint;
begin
    if p_target is null or p_target not between 1 and 100000 then
        raise exception '目标席位上限须在 1 至 100000 之间' using errcode = '22023';
    end if;
    select seat_limit into v_limit from public.organizations where id = p_org_id for update;
    if not found then
        raise exception 'Organization not found' using errcode = 'P0002';
    end if;
    if v_limit is null then
        raise exception '组织席位不限，无需增购' using errcode = '55000';
    end if;
    select count(*) into v_used from public.organization_members
    where organization_id = p_org_id and removed_at is null;
    if p_target <= v_limit or p_target < v_used then
        raise exception '目标席位须高于当前上限（% 席），且不能低于已用席位（% 席）', v_limit, v_used using errcode = '55000';
    end if;
end;
$$;
revoke all on function private.check_organization_seat_purchase(uuid, integer) from public, anon, authenticated;

-- CREATE OR REPLACE retains the original RPC grants.
create or replace function public.organization_manager_create_request(
    p_organization_id uuid,
    p_kind text,
    p_requested_seat_limit integer,
    p_invoice_title text,
    p_tax_id text,
    p_contact_email text,
    p_note text default ''
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
    v_id uuid;
begin
    if (select auth.uid()) is null or not exists (
        select 1 from public.organization_members m
        where m.organization_id = p_organization_id and m.user_id = (select auth.uid())
          and m.is_manager and m.removed_at is null
    ) then
        raise exception 'Organization manager required' using errcode = '42501';
    end if;
    if p_kind is null or p_kind not in ('seat_purchase', 'invoice') then
        raise exception 'Invalid request kind' using errcode = '22023';
    end if;
    if p_kind = 'seat_purchase' then
        perform private.check_organization_seat_purchase(p_organization_id, p_requested_seat_limit);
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
    ) values (
        p_organization_id, (select auth.uid()), p_kind, p_requested_seat_limit,
        p_invoice_title, p_tax_id, lower(p_contact_email), coalesce(p_note, '')
    ) returning id into v_id;
    return v_id;
end;
$$;

create or replace function public.admin_resolve_organization_request(
    p_request_id uuid, p_approve boolean, p_note text default null
)
returns void language plpgsql security definer set search_path = '' as $$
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
    where r.id = p_request_id and r.status = 'pending' for update;
    if not found then
        raise exception '申请不存在或已处理，请刷新列表' using errcode = 'P0002';
    end if;

    -- Stale purchases stay pending so an operator can reject them with a note.
    if p_approve and v_kind = 'seat_purchase' then
        perform private.check_organization_seat_purchase(v_org_id, v_seat_limit);
        update public.organizations set seat_limit = v_seat_limit, updated_at = now()
        where id = v_org_id;
    end if;
    update public.organization_requests
    set status = case when p_approve then 'approved' else 'rejected' end,
        resolution_note = p_note, handled_by = (select auth.uid()), handled_at = now()
    where id = p_request_id;

    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason, details)
    values ((select auth.uid()), 'organization_request_resolved', 'organization_request', p_request_id::text, 'success',
        p_note, jsonb_build_object('organization_id', v_org_id, 'approved', p_approve, 'requested_seat_limit', v_seat_limit));
end;
$$;

-- Only the service-side manual edit can lower a contract limit. NULL is unlimited.
create or replace function public.server_save_organization(p_actor uuid, p_id uuid, p_name text, p_seats integer, p_contact text, p_reason text)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
    v_id uuid;
    v_used bigint;
begin
    if p_id is null then
        insert into public.organizations(name, seat_limit, billing_contact)
        values (p_name, p_seats, p_contact) returning id into v_id;
    else
        select id into v_id from public.organizations where id = p_id for update;
        if not found then raise exception 'Organization not found' using errcode = 'P0002'; end if;
        if p_seats is not null then
            select count(*) into v_used from public.organization_members
            where organization_id = p_id and removed_at is null;
            if p_seats < v_used then
                raise exception '组织席位上限不能低于已用席位（% 席）', v_used using errcode = '55000';
            end if;
        end if;
        update public.organizations set name = p_name, seat_limit = p_seats, billing_contact = p_contact, updated_at = now()
        where id = p_id;
    end if;
    insert into public.audit_events(actor_id, action, object_type, object_id, result, reason, details)
    values (p_actor, case when p_id is null then 'organization_created' else 'organization_updated' end,
            'organization', v_id::text, 'success', p_reason,
            jsonb_build_object('name', p_name, 'seat_limit', p_seats, 'billing_contact', p_contact));
    return v_id;
end;
$$;
