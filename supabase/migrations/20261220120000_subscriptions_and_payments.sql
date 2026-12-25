-- M2: 套餐、订阅、支付订单与授权查询。
-- 设计要点：
--   1. 订阅挂在账号（account）或组织（organization）上；个人订阅与组织订阅并存时组织优先。
--   2. 状态流转与到期只读由 effective entitlement 计算，读取时惰性判定过期，不依赖 cron。
--   3. 所有新表只对 service_role 开放；浏览器侧只经 apps/api 访问。
--   4. 既有账号回填 legacy 订阅，保持现有账号行为不变。

create type public.subscription_status as enum ('trial', 'active', 'paused', 'expired', 'cancelled');
create type public.subscription_owner_type as enum ('account', 'organization');
create type public.billing_cycle as enum ('monthly', 'yearly', 'manual');
create type public.payment_order_status as enum ('pending', 'paid', 'cancelled');

create table public.plans (
    code text primary key check (code ~ '^[a-z0-9_-]{2,40}$'),
    name text not null check (length(trim(name)) between 1 and 80),
    tier text not null check (tier in ('standard', 'pro')),
    price_monthly_cents integer check (price_monthly_cents is null or price_monthly_cents >= 0),
    price_yearly_cents integer check (price_yearly_cents is null or price_yearly_cents >= 0),
    currency text not null default 'CNY' check (currency ~ '^[A-Z]{3}$'),
    seat_limit integer check (seat_limit is null or seat_limit > 0),
    features jsonb not null default '[]'::jsonb check (jsonb_typeof(features) = 'array'),
    is_public boolean not null default true,
    created_at timestamptz not null default now()
);

-- 官网价格：标准 ¥49/月、¥490/年；专业 ¥99/月、¥990/年；组织按账号数报价。
insert into public.plans (code, name, tier, price_monthly_cents, price_yearly_cents, seat_limit, features) values
    ('standard', '标准授权', 'standard', 4900, 49000, 8,
     '["courses","classes","notebook_runs","grading","progress"]'::jsonb),
    ('pro', '专业授权', 'pro', 9900, 99000, 16,
     '["courses","classes","notebook_runs","grading","progress","admin_console","course_review","audit_log"]'::jsonb),
    ('org_standard', '组织标准', 'standard', null, null, null,
     '["courses","classes","notebook_runs","grading","progress","org_management"]'::jsonb),
    ('org_pro', '组织专业', 'pro', null, null, null,
     '["courses","classes","notebook_runs","grading","progress","admin_console","course_review","audit_log","org_management"]'::jsonb);

create table public.organizations (
    id uuid primary key default gen_random_uuid(),
    name text not null check (length(trim(name)) between 1 and 120),
    seat_limit integer check (seat_limit is null or seat_limit > 0),
    billing_contact text not null default '',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table public.organization_members (
    organization_id uuid not null references public.organizations (id) on delete restrict,
    user_id uuid not null references public.profiles (user_id) on delete restrict,
    created_at timestamptz not null default now(),
    primary key (organization_id, user_id)
);

create index organization_members_user_idx on public.organization_members (user_id);

create table public.subscriptions (
    id uuid primary key default gen_random_uuid(),
    owner_type public.subscription_owner_type not null,
    owner_id uuid not null,
    plan_code text not null references public.plans (code),
    status public.subscription_status not null default 'active',
    billing_cycle public.billing_cycle not null default 'manual',
    source text not null default 'manual' check (source in ('manual', 'provider', 'legacy')),
    started_at timestamptz not null default now(),
    current_period_end timestamptz,
    paused_remaining_days integer check (paused_remaining_days is null or paused_remaining_days >= 0),
    cancel_at_period_end boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- 同一 owner 任一时刻最多一条生效/试用/暂停中的订阅；历史订阅保留在表中。
create unique index subscriptions_live_owner_idx
    on public.subscriptions (owner_type, owner_id)
    where status in ('trial', 'active', 'paused');

create index subscriptions_owner_idx on public.subscriptions (owner_type, owner_id, created_at desc);

create table public.payment_orders (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles (user_id) on delete restrict,
    plan_code text not null references public.plans (code),
    billing_cycle public.billing_cycle not null check (billing_cycle in ('monthly', 'yearly')),
    provider text not null default 'manual' check (provider ~ '^[a-z0-9_-]{2,40}$'),
    external_order_id text,
    amount_cents integer not null check (amount_cents >= 0),
    currency text not null default 'CNY' check (currency ~ '^[A-Z]{3}$'),
    status public.payment_order_status not null default 'pending',
    paid_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (provider, external_order_id)
);

create index payment_orders_user_idx on public.payment_orders (user_id, created_at desc);
create index payment_orders_status_idx on public.payment_orders (status, created_at);

-- 既有账号回填 legacy 订阅：保持上线前的访问能力；管理员走专业授权，其余走标准授权。
insert into public.subscriptions (owner_type, owner_id, plan_code, status, billing_cycle, source, started_at, current_period_end)
select
    'account'::public.subscription_owner_type,
    p.user_id,
    case when p.role = 'admin'::public.app_role then 'pro' else 'standard' end,
    'active'::public.subscription_status,
    'manual'::public.billing_cycle,
    'legacy',
    now(),
    null
from public.profiles p
where not exists (
    select 1 from public.subscriptions s
    where s.owner_type = 'account'::public.subscription_owner_type and s.owner_id = p.user_id
);

create function public.get_my_entitlement()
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
    with chosen as (
        select candidates.*
        from (
            select s.*, 1 as priority
            from public.organization_members m
            join public.subscriptions s
              on s.owner_type = 'organization'::public.subscription_owner_type
             and s.owner_id = m.organization_id
            where m.user_id = (select auth.uid())
              and s.status in ('trial'::public.subscription_status, 'active'::public.subscription_status, 'paused'::public.subscription_status)
            union all
            select s.*, 2 as priority
            from public.subscriptions s
            where s.owner_type = 'account'::public.subscription_owner_type
              and s.owner_id = (select auth.uid())
              and s.status in ('trial'::public.subscription_status, 'active'::public.subscription_status, 'paused'::public.subscription_status)
        ) candidates
        order by priority, created_at desc
        limit 1
    )
    select
        coalesce(p.code, 'standard'),
        coalesce(p.name, '标准授权'),
        coalesce(s.status, 'active'::public.subscription_status),
        coalesce(s.billing_cycle, 'manual'::public.billing_cycle),
        coalesce(s.source, 'legacy'),
        s.current_period_end,
        coalesce(s.cancel_at_period_end, false),
        coalesce(p.seat_limit, 8),
        coalesce(p.features, '[]'::jsonb),
        case
            when s.id is null then false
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

alter table public.plans enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payment_orders enable row level security;

revoke all on public.plans, public.organizations, public.organization_members,
    public.subscriptions, public.payment_orders from anon, authenticated;
grant select, insert, update, delete on public.plans, public.organizations, public.organization_members,
    public.subscriptions, public.payment_orders to service_role;

revoke all on function public.get_my_entitlement() from public, anon, authenticated;
grant execute on function public.get_my_entitlement() to authenticated;

comment on table public.subscriptions is 'Account/organization entitlements. Live rows are unique per owner; expiry is evaluated lazily from current_period_end.';
comment on table public.payment_orders is 'Payment orders created via the PaymentProvider adapter (manual first, external providers later).';
