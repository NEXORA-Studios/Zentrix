create type public.app_role as enum ('student', 'teacher', 'admin');
create type public.account_status as enum ('active', 'disabled');
create type public.course_status as enum ('draft', 'in_review', 'published', 'withdrawn');
create type public.version_status as enum ('draft', 'in_review', 'published', 'withdrawn');
create type public.offering_status as enum ('active', 'completed', 'disabled');
create type public.task_kind as enum ('notebook', 'project');
create type public.submission_status as enum ('queued', 'running', 'completed', 'system_failure');
create type public.test_status as enum ('queued', 'running', 'passed', 'failed', 'timeout', 'resource_limit', 'system_failure');
create type public.feedback_decision as enum ('needs_revision', 'passed');

create table public.profiles (
    user_id uuid primary key references auth.users (id) on delete restrict,
    username text not null unique check (username = lower(username) and username ~ '^[a-z0-9._-]{3,40}$'),
    display_name text not null check (length(trim(display_name)) between 1 and 80),
    role public.app_role not null,
    status public.account_status not null default 'active',
    must_change_password boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table public.classes (
    id uuid primary key default gen_random_uuid(),
    name text not null check (length(trim(name)) between 1 and 120),
    timezone text not null default 'Asia/Shanghai',
    status text not null default 'active' check (status in ('active', 'completed', 'disabled')),
    ended_at timestamptz,
    created_at timestamptz not null default now(),
    check ((status = 'completed') = (ended_at is not null) or status = 'disabled')
);

create table public.class_memberships (
    id uuid primary key default gen_random_uuid(),
    class_id uuid not null references public.classes (id) on delete restrict,
    student_id uuid not null references public.profiles (user_id) on delete restrict,
    assigned_at timestamptz not null default now(),
    removed_at timestamptz,
    unique (class_id, student_id)
);

create table public.class_teachers (
    class_id uuid not null references public.classes (id) on delete restrict,
    teacher_id uuid not null references public.profiles (user_id) on delete restrict,
    assigned_at timestamptz not null default now(),
    primary key (class_id, teacher_id)
);

create table public.courses (
    id uuid primary key default gen_random_uuid(),
    slug text not null unique check (slug ~ '^[a-z0-9-]{2,100}$'),
    title text not null check (length(trim(title)) between 1 and 180),
    summary text not null default '',
    status public.course_status not null default 'draft',
    owner_id uuid not null references public.profiles (user_id) on delete restrict,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table public.course_editors (
    course_id uuid not null references public.courses (id) on delete restrict,
    teacher_id uuid not null references public.profiles (user_id) on delete restrict,
    is_owner boolean not null default false,
    assigned_at timestamptz not null default now(),
    primary key (course_id, teacher_id)
);

create table public.course_versions (
    id uuid primary key default gen_random_uuid(),
    course_id uuid not null references public.courses (id) on delete restrict,
    version_number integer not null check (version_number > 0),
    status public.version_status not null default 'draft',
    title text not null check (length(trim(title)) between 1 and 180),
    description text not null default '',
    created_by uuid not null references public.profiles (user_id) on delete restrict,
    created_at timestamptz not null default now(),
    published_at timestamptz,
    unique (course_id, version_number),
    unique (id, course_id),
    check ((status = 'published') = (published_at is not null) or status = 'withdrawn')
);

create table public.class_course_offerings (
    id uuid primary key default gen_random_uuid(),
    class_id uuid not null references public.classes (id) on delete restrict,
    course_version_id uuid not null references public.course_versions (id) on delete restrict,
    name text not null check (length(trim(name)) between 1 and 180),
    timezone text not null,
    status public.offering_status not null default 'active',
    started_at timestamptz not null default now(),
    ended_at timestamptz,
    created_at timestamptz not null default now(),
    check ((status = 'completed') = (ended_at is not null) or status = 'disabled')
);

create table public.lessons (
    id uuid primary key default gen_random_uuid(),
    course_version_id uuid not null references public.course_versions (id) on delete restrict,
    slug text not null check (slug ~ '^[a-z0-9-]{2,100}$'),
    title text not null check (length(trim(title)) between 1 and 180),
    content_markdown text not null default '',
    position integer not null check (position >= 0),
    required boolean not null default true,
    available_from timestamptz,
    created_at timestamptz not null default now(),
    unique (course_version_id, slug),
    unique (course_version_id, position)
);

create table public.lesson_prerequisites (
    lesson_id uuid not null references public.lessons (id) on delete restrict,
    prerequisite_lesson_id uuid not null references public.lessons (id) on delete restrict,
    primary key (lesson_id, prerequisite_lesson_id),
    check (lesson_id <> prerequisite_lesson_id)
);

create table public.offering_lesson_rules (
    offering_id uuid not null references public.class_course_offerings (id) on delete restrict,
    lesson_id uuid not null references public.lessons (id) on delete restrict,
    open_at_override timestamptz,
    prerequisites_waived boolean not null default false,
    updated_at timestamptz not null default now(),
    primary key (offering_id, lesson_id)
);

create table public.lesson_checks (
    id uuid primary key default gen_random_uuid(),
    lesson_id uuid not null unique references public.lessons (id) on delete restrict,
    title text not null check (length(trim(title)) between 1 and 180),
    passing_score numeric(6, 2) not null default 100 check (passing_score between 0 and 100),
    created_at timestamptz not null default now()
);

create table public.assessment_questions (
    id uuid primary key default gen_random_uuid(),
    check_id uuid not null references public.lesson_checks (id) on delete restrict,
    kind text not null check (kind in ('single_choice', 'multiple_choice', 'boolean', 'python')),
    prompt_markdown text not null,
    options jsonb not null default '[]'::jsonb check (jsonb_typeof(options) = 'array'),
    points numeric(6, 2) not null check (points > 0),
    position integer not null check (position >= 0),
    correct_answer jsonb,
    unique (check_id, position),
    check (kind = 'python' or correct_answer is not null),
    check (kind <> 'multiple_choice' or jsonb_typeof(correct_answer) = 'array'),
    check (kind <> 'boolean' or jsonb_typeof(correct_answer) = 'boolean')
);

create table public.tasks (
    id uuid primary key default gen_random_uuid(),
    course_version_id uuid not null references public.course_versions (id) on delete restrict,
    slug text not null check (slug ~ '^[a-z0-9-]{2,100}$'),
    kind public.task_kind not null,
    title text not null check (length(trim(title)) between 1 and 180),
    instructions_markdown text not null default '',
    required boolean not null default true,
    position integer not null check (position >= 0),
    environment_key text,
    notebook_template jsonb,
    available_from timestamptz,
    due_at timestamptz,
    created_at timestamptz not null default now(),
    unique (course_version_id, slug),
    unique (course_version_id, position),
    check ((kind = 'notebook') or notebook_template is null)
);

create table public.offering_task_rules (
    offering_id uuid not null references public.class_course_offerings (id) on delete restrict,
    task_id uuid not null references public.tasks (id) on delete restrict,
    available_from_override timestamptz,
    due_at_override timestamptz,
    updated_at timestamptz not null default now(),
    primary key (offering_id, task_id)
);

create table public.learning_records (
    id uuid primary key default gen_random_uuid(),
    student_id uuid not null references public.profiles (user_id) on delete restrict,
    offering_id uuid not null references public.class_course_offerings (id) on delete restrict,
    lesson_id uuid not null references public.lessons (id) on delete restrict,
    last_accessed_at timestamptz not null default now(),
    completed_at timestamptz,
    unique (student_id, offering_id, lesson_id)
);

create table public.lesson_check_attempts (
    id uuid primary key default gen_random_uuid(),
    student_id uuid not null references public.profiles (user_id) on delete restrict,
    offering_id uuid not null references public.class_course_offerings (id) on delete restrict,
    check_id uuid not null references public.lesson_checks (id) on delete restrict,
    answers jsonb not null check (jsonb_typeof(answers) = 'object'),
    score numeric(6, 2) not null check (score between 0 and 100),
    passed boolean not null,
    created_at timestamptz not null default now()
);

create table public.notebook_workspaces (
    id uuid primary key default gen_random_uuid(),
    student_id uuid not null references public.profiles (user_id) on delete restrict,
    offering_id uuid not null references public.class_course_offerings (id) on delete restrict,
    task_id uuid not null references public.tasks (id) on delete restrict,
    document jsonb not null default '{"cells": []}'::jsonb check (jsonb_typeof(document) = 'object'),
    revision bigint not null default 1 check (revision > 0),
    updated_at timestamptz not null default now(),
    unique (student_id, offering_id, task_id)
);

create table public.submission_snapshots (
    id uuid primary key default gen_random_uuid(),
    student_id uuid not null references public.profiles (user_id) on delete restrict,
    offering_id uuid not null references public.class_course_offerings (id) on delete restrict,
    task_id uuid not null references public.tasks (id) on delete restrict,
    idempotency_key uuid not null,
    document_snapshot jsonb not null check (jsonb_typeof(document_snapshot) = 'object'),
    environment_key text not null,
    status public.submission_status not null default 'queued',
    created_at timestamptz not null default now(),
    unique (student_id, task_id, idempotency_key)
);

create table public.test_runs (
    id uuid primary key default gen_random_uuid(),
    submission_id uuid not null references public.submission_snapshots (id) on delete restrict,
    attempt integer not null default 1 check (attempt > 0),
    status public.test_status not null default 'queued',
    score numeric(6, 2) check (score between 0 and 100),
    public_result jsonb not null default '{}'::jsonb,
    started_at timestamptz,
    completed_at timestamptz,
    created_at timestamptz not null default now(),
    unique (submission_id, attempt)
);

create table public.grade_feedback (
    id uuid primary key default gen_random_uuid(),
    submission_id uuid not null references public.submission_snapshots (id) on delete restrict,
    teacher_id uuid not null references public.profiles (user_id) on delete restrict,
    rubric jsonb not null default '{}'::jsonb,
    score numeric(6, 2) not null check (score between 0 and 100),
    feedback text not null default '',
    decision public.feedback_decision not null,
    reason text,
    created_at timestamptz not null default now()
);

create table public.audit_events (
    id bigint generated always as identity primary key,
    actor_id uuid references public.profiles (user_id) on delete set null,
    action text not null,
    object_type text not null,
    object_id text,
    result text not null,
    reason text,
    details jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now()
);

create index class_memberships_student_active_idx on public.class_memberships (student_id, class_id) where removed_at is null;
create index class_teachers_teacher_idx on public.class_teachers (teacher_id, class_id);
create index course_editors_teacher_idx on public.course_editors (teacher_id, course_id);
create index offerings_class_status_idx on public.class_course_offerings (class_id, status);
create index offerings_version_idx on public.class_course_offerings (course_version_id);
create index lessons_version_position_idx on public.lessons (course_version_id, position);
create index lesson_prerequisites_prerequisite_idx on public.lesson_prerequisites (prerequisite_lesson_id, lesson_id);
create index offering_lesson_rules_lesson_idx on public.offering_lesson_rules (lesson_id, offering_id);
create index tasks_version_position_idx on public.tasks (course_version_id, position);
create index offering_task_rules_task_idx on public.offering_task_rules (task_id, offering_id);
create index learning_records_student_offering_idx on public.learning_records (student_id, offering_id);
create index check_attempts_student_offering_idx on public.lesson_check_attempts (student_id, offering_id, created_at desc);
create index notebook_workspaces_student_idx on public.notebook_workspaces (student_id, offering_id);
create index submissions_student_offering_idx on public.submission_snapshots (student_id, offering_id, created_at desc);
create unique index submission_snapshots_one_pending_per_task
    on public.submission_snapshots (student_id, task_id)
    where status in ('queued'::public.submission_status, 'running'::public.submission_status);
create index test_runs_submission_idx on public.test_runs (submission_id, created_at desc);
create index grade_feedback_submission_idx on public.grade_feedback (submission_id, created_at desc);
create index audit_events_created_idx on public.audit_events (created_at desc);

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create function private.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1 from public.profiles p
        where p.user_id = (select auth.uid())
          and p.status = 'active'::public.account_status
          and not p.must_change_password
    );
$$;

create function private.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1 from public.profiles p
        where p.user_id = (select auth.uid())
          and p.role = 'admin'::public.app_role
          and p.status = 'active'::public.account_status
          and not p.must_change_password
    );
$$;

create function private.has_class_role(p_class_id uuid, p_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.profiles p
        where p.user_id = (select auth.uid())
          and p.role = p_role
          and p.status = 'active'::public.account_status
          and not p.must_change_password
          and (
              (p_role = 'student'::public.app_role and exists (
                  select 1 from public.class_memberships m
                  where m.class_id = p_class_id
                    and m.student_id = p.user_id
                    and m.removed_at is null
              ))
              or (p_role = 'teacher'::public.app_role and exists (
                  select 1 from public.class_teachers t
                  where t.class_id = p_class_id
                    and t.teacher_id = p.user_id
              ))
          )
    );
$$;

create function private.can_access_class(p_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select private.is_active_admin()
        or private.has_class_role(p_class_id, 'student'::public.app_role)
        or private.has_class_role(p_class_id, 'teacher'::public.app_role);
$$;

create function private.can_access_offering(p_offering_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.class_course_offerings o
        join public.classes c on c.id = o.class_id
        join public.course_versions v on v.id = o.course_version_id
        where o.id = p_offering_id
          and (
              private.is_active_admin()
              or (
                  c.status <> 'disabled'
                  and v.status = 'published'::public.version_status
                  and private.has_class_role(o.class_id, 'teacher'::public.app_role)
              )
              or (
                  c.status <> 'disabled'
                  and v.status = 'published'::public.version_status
                  and private.has_class_role(o.class_id, 'student'::public.app_role)
                  and (
                      (o.status = 'active'::public.offering_status and c.status = 'active')
                      or (
                          o.status = 'completed'::public.offering_status
                          and c.status in ('active', 'completed')
                          and o.ended_at > now() - interval '30 days'
                      )
                  )
              )
          )
    );
$$;

create function private.can_run_offering(p_offering_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.class_course_offerings o
        join public.classes c on c.id = o.class_id
        where o.id = p_offering_id
          and private.has_class_role(o.class_id, 'student'::public.app_role)
          and (
              (o.status = 'active'::public.offering_status and c.status = 'active')
              or (
                  o.status = 'completed'::public.offering_status
                  and c.status in ('active', 'completed')
                  and o.ended_at > now() - interval '30 days'
              )
          )
    );
$$;

create function private.can_edit_course(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select private.is_active_admin()
        or exists (
            select 1
            from public.course_editors e
            join public.profiles p on p.user_id = e.teacher_id
            where e.course_id = p_course_id
              and e.teacher_id = (select auth.uid())
              and p.role = 'teacher'::public.app_role
              and p.status = 'active'::public.account_status
              and not p.must_change_password
        );
$$;

create function private.can_access_course_version(p_version_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select private.is_active_admin()
        or exists (
            select 1
            from public.class_course_offerings o
            where o.course_version_id = p_version_id
              and private.can_access_offering(o.id)
        )
        or exists (
            select 1
            from public.course_versions v
            where v.id = p_version_id
              and private.can_edit_course(v.course_id)
        );
$$;

create function private.is_lesson_open(p_offering_id uuid, p_lesson_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.lessons l
        join public.course_versions v on v.id = l.course_version_id
        where l.id = p_lesson_id
          and (
              private.is_active_admin()
              or private.can_edit_course(v.course_id)
              or exists (
                  select 1
                  from public.class_course_offerings o
                  left join public.offering_lesson_rules r
                    on r.offering_id = o.id and r.lesson_id = l.id
                  where o.id = p_offering_id
                    and o.course_version_id = l.course_version_id
                    and private.can_access_offering(o.id)
                    and (
                        private.has_class_role(o.class_id, 'teacher'::public.app_role)
                        or (
                            (coalesce(r.open_at_override, l.available_from) is null
                                or coalesce(r.open_at_override, l.available_from) <= now())
                            and (
                                coalesce(r.prerequisites_waived, false)
                                or not exists (
                                    select 1
                                    from public.lesson_prerequisites prerequisite
                                    where prerequisite.lesson_id = l.id
                                      and not exists (
                                          select 1 from public.learning_records progress
                                          where progress.student_id = (select auth.uid())
                                            and progress.offering_id = o.id
                                            and progress.lesson_id = prerequisite.prerequisite_lesson_id
                                            and progress.completed_at is not null
                                      )
                                )
                            )
                        )
                    )
              )
          )
    );
$$;

create function public.get_my_profile()
returns table (
    user_id uuid,
    username text,
    display_name text,
    role public.app_role,
    status public.account_status,
    must_change_password boolean
)
language sql
stable
security definer
set search_path = ''
as $$
    select p.user_id, p.username, p.display_name, p.role, p.status, p.must_change_password
    from public.profiles p
    where p.user_id = (select auth.uid());
$$;

create function public.get_lesson_content(p_offering_id uuid, p_lesson_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_content text;
begin
    if not private.is_active_user() or not private.is_lesson_open(p_offering_id, p_lesson_id) then
        raise exception 'Lesson is not available' using errcode = '42501';
    end if;
    select l.content_markdown into v_content
    from public.lessons l
    join public.class_course_offerings o on o.course_version_id = l.course_version_id
    where l.id = p_lesson_id and o.id = p_offering_id;
    if not found then
        raise exception 'Lesson is not available' using errcode = '42501';
    end if;
    return v_content;
end;
$$;

create function public.get_offering_lesson_access(p_offering_id uuid)
returns table (
    lesson_id uuid,
    slug text,
    title text,
    position_index integer,
    required boolean,
    is_open boolean,
    opens_at timestamptz,
    prerequisites_remaining integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not private.is_active_user() or not private.can_access_offering(p_offering_id) then
        raise exception 'Offering is not available' using errcode = '42501';
    end if;

    return query
    select l.id,
           l.slug,
           l.title,
           l.position,
           l.required,
           private.is_lesson_open(p_offering_id, l.id),
           coalesce(r.open_at_override, l.available_from),
           case
               when private.has_class_role(o.class_id, 'teacher'::public.app_role)
                    or private.is_active_admin()
                    or private.can_edit_course(v.course_id) then 0
               when coalesce(r.prerequisites_waived, false) then 0
               else (
                   select count(*)::integer
                   from public.lesson_prerequisites prerequisite
                   where prerequisite.lesson_id = l.id
                     and not exists (
                         select 1 from public.learning_records progress
                         where progress.student_id = (select auth.uid())
                           and progress.offering_id = o.id
                           and progress.lesson_id = prerequisite.prerequisite_lesson_id
                           and progress.completed_at is not null
                     )
               )
           end
    from public.class_course_offerings o
    join public.course_versions v on v.id = o.course_version_id
    join public.lessons l on l.course_version_id = v.id
    left join public.offering_lesson_rules r on r.offering_id = o.id and r.lesson_id = l.id
    where o.id = p_offering_id
    order by l.position;
end;
$$;

create function private.is_task_open(p_offering_id uuid, p_task_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.tasks t
        join public.course_versions v on v.id = t.course_version_id
        join public.class_course_offerings o on o.course_version_id = v.id
        left join public.offering_task_rules r on r.offering_id = o.id and r.task_id = t.id
        where t.id = p_task_id
          and o.id = p_offering_id
          and private.can_access_offering(o.id)
          and (
              private.is_active_admin()
              or private.has_class_role(o.class_id, 'teacher'::public.app_role)
              or private.can_edit_course(v.course_id)
              or (
                  private.can_run_offering(o.id)
                  and (coalesce(r.available_from_override, t.available_from) is null
                       or coalesce(r.available_from_override, t.available_from) <= now())
              )
          )
    );
$$;

create function private.can_submit_task(p_offering_id uuid, p_task_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.tasks t
        join public.class_course_offerings o on o.course_version_id = t.course_version_id
        join public.classes c on c.id = o.class_id
        left join public.offering_task_rules r on r.offering_id = o.id and r.task_id = t.id
        where t.id = p_task_id
          and o.id = p_offering_id
          and o.status = 'active'::public.offering_status
          and c.status = 'active'
          and t.kind = 'notebook'::public.task_kind
          and private.has_class_role(o.class_id, 'student'::public.app_role)
          and private.is_task_open(o.id, t.id)
          and (coalesce(r.due_at_override, t.due_at) is null
               or coalesce(r.due_at_override, t.due_at) >= now())
    );
$$;

create function public.get_task_content(p_offering_id uuid, p_task_id uuid)
returns table (instructions_markdown text, notebook_template jsonb, environment_key text)
language plpgsql
security definer
set search_path = ''
as $$
begin
    if not private.is_active_user() or not private.is_task_open(p_offering_id, p_task_id) then
        raise exception 'Task is not available' using errcode = '42501';
    end if;

    return query
    select t.instructions_markdown, t.notebook_template, t.environment_key
    from public.tasks t
    join public.class_course_offerings o on o.course_version_id = t.course_version_id
    where t.id = p_task_id and o.id = p_offering_id;

    if not found then
        raise exception 'Task is not available' using errcode = '42501';
    end if;
end;
$$;

create function public.get_offering_task_access(p_offering_id uuid)
returns table (
    task_id uuid,
    slug text,
    title text,
    kind public.task_kind,
    required boolean,
    position_index integer,
    is_open boolean,
    opens_at timestamptz,
    due_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not private.is_active_user() or not private.can_access_offering(p_offering_id) then
        raise exception 'Offering is not available' using errcode = '42501';
    end if;

    return query
    select t.id, t.slug, t.title, t.kind, t.required, t.position,
           private.is_task_open(p_offering_id, t.id),
           coalesce(r.available_from_override, t.available_from),
           coalesce(r.due_at_override, t.due_at)
    from public.tasks t
    join public.class_course_offerings o on o.course_version_id = t.course_version_id
    left join public.offering_task_rules r on r.offering_id = o.id and r.task_id = t.id
    where o.id = p_offering_id
    order by t.position;
end;
$$;

create function private.can_read_submission(p_submission_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select private.is_active_admin()
        or exists (
            select 1
            from public.submission_snapshots s
            join public.class_course_offerings o on o.id = s.offering_id
            where s.id = p_submission_id
              and (
                  (private.is_active_user() and s.student_id = (select auth.uid()))
                  or private.has_class_role(o.class_id, 'teacher'::public.app_role)
              )
        );
$$;

revoke all on function private.is_active_user() from public, anon, authenticated;
revoke all on function private.is_active_admin() from public, anon, authenticated;
revoke all on function private.has_class_role(uuid, public.app_role) from public, anon, authenticated;
revoke all on function private.can_access_class(uuid) from public, anon, authenticated;
revoke all on function private.can_access_offering(uuid) from public, anon, authenticated;
revoke all on function private.can_run_offering(uuid) from public, anon, authenticated;
revoke all on function private.can_edit_course(uuid) from public, anon, authenticated;
revoke all on function private.can_access_course_version(uuid) from public, anon, authenticated;
revoke all on function private.is_lesson_open(uuid, uuid) from public, anon, authenticated;
revoke all on function private.is_task_open(uuid, uuid) from public, anon, authenticated;
revoke all on function private.can_submit_task(uuid, uuid) from public, anon, authenticated;
revoke all on function private.can_read_submission(uuid) from public, anon, authenticated;
grant execute on function private.is_active_user() to authenticated;
grant execute on function private.is_active_admin() to authenticated;
grant execute on function private.has_class_role(uuid, public.app_role) to authenticated;
grant execute on function private.can_access_class(uuid) to authenticated;
grant execute on function private.can_access_offering(uuid) to authenticated;
grant execute on function private.can_run_offering(uuid) to authenticated;
grant execute on function private.can_edit_course(uuid) to authenticated;
grant execute on function private.can_access_course_version(uuid) to authenticated;
grant execute on function private.is_lesson_open(uuid, uuid) to authenticated;
grant execute on function private.is_task_open(uuid, uuid) to authenticated;
grant execute on function private.can_submit_task(uuid, uuid) to authenticated;
grant execute on function private.can_read_submission(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.classes enable row level security;
alter table public.class_memberships enable row level security;
alter table public.class_teachers enable row level security;
alter table public.courses enable row level security;
alter table public.course_editors enable row level security;
alter table public.course_versions enable row level security;
alter table public.class_course_offerings enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_prerequisites enable row level security;
alter table public.offering_lesson_rules enable row level security;
alter table public.offering_task_rules enable row level security;
alter table public.lesson_checks enable row level security;
alter table public.assessment_questions enable row level security;
alter table public.tasks enable row level security;
alter table public.learning_records enable row level security;
alter table public.lesson_check_attempts enable row level security;
alter table public.notebook_workspaces enable row level security;
alter table public.submission_snapshots enable row level security;
alter table public.test_runs enable row level security;
alter table public.grade_feedback enable row level security;
alter table public.audit_events enable row level security;

grant usage on schema public to authenticated;
revoke all on public.profiles, public.classes, public.class_memberships, public.class_teachers,
    public.courses, public.course_editors, public.course_versions, public.class_course_offerings,
    public.lessons, public.lesson_prerequisites, public.offering_lesson_rules, public.offering_task_rules,
    public.lesson_checks, public.assessment_questions, public.tasks,
    public.learning_records, public.lesson_check_attempts, public.notebook_workspaces,
    public.submission_snapshots, public.test_runs, public.grade_feedback, public.audit_events
    from anon, authenticated;
grant select on public.classes, public.class_memberships, public.class_teachers,
    public.courses, public.course_editors, public.course_versions, public.class_course_offerings,
    public.lesson_checks, public.learning_records,
    public.lesson_check_attempts, public.notebook_workspaces, public.submission_snapshots,
    public.test_runs, public.grade_feedback to authenticated;
grant select (user_id, username, display_name, role, status, created_at, updated_at)
    on public.profiles to authenticated;
grant select (id, course_version_id, slug, title, position, required, available_from)
    on public.lessons to authenticated;
grant select (id, course_version_id, slug, kind, title, required, position, available_from, due_at)
    on public.tasks to authenticated;
grant select (id, check_id, kind, prompt_markdown, options, points, position)
    on public.assessment_questions to authenticated;
grant insert (student_id, offering_id, lesson_id, last_accessed_at)
    on public.learning_records to authenticated;
grant update (last_accessed_at) on public.learning_records to authenticated;
grant insert (student_id, offering_id, task_id, document, revision, updated_at)
    on public.notebook_workspaces to authenticated;
grant update (document, revision, updated_at) on public.notebook_workspaces to authenticated;
grant insert (student_id, offering_id, task_id, idempotency_key, document_snapshot, environment_key)
    on public.submission_snapshots to authenticated;
grant select, insert, update, delete on public.profiles, public.classes, public.class_memberships, public.class_teachers,
    public.courses, public.course_editors, public.course_versions, public.class_course_offerings,
    public.lessons, public.lesson_prerequisites, public.offering_lesson_rules, public.offering_task_rules, public.lesson_checks, public.assessment_questions,
    public.tasks, public.learning_records, public.lesson_check_attempts, public.notebook_workspaces,
    public.submission_snapshots, public.test_runs, public.grade_feedback, public.audit_events
    to service_role;
grant usage, select on sequence public.audit_events_id_seq to service_role;

create policy profiles_read_related on public.profiles
for select to authenticated
using (
    user_id = (select auth.uid())
    or private.is_active_admin()
    or exists (
        select 1
        from public.class_memberships own_membership
        join public.class_memberships related_membership
          on related_membership.class_id = own_membership.class_id
        where own_membership.student_id = (select auth.uid())
          and own_membership.removed_at is null
          and related_membership.student_id = profiles.user_id
          and related_membership.removed_at is null
          and private.has_class_role(own_membership.class_id, 'teacher'::public.app_role)
    )
    or exists (
        select 1
        from public.class_memberships m
        join public.class_teachers t on t.class_id = m.class_id
        where m.student_id = (select auth.uid())
          and m.removed_at is null
          and t.teacher_id = profiles.user_id
          and private.has_class_role(m.class_id, 'student'::public.app_role)
    )
    or exists (
        select 1
        from public.class_teachers own_teacher
        join public.class_teachers related_teacher on related_teacher.class_id = own_teacher.class_id
        where own_teacher.teacher_id = (select auth.uid())
          and related_teacher.teacher_id = profiles.user_id
          and private.has_class_role(own_teacher.class_id, 'teacher'::public.app_role)
    )
);

create policy profiles_update_self_display_name on public.profiles
for update to authenticated
using (user_id = (select auth.uid()) and status = 'active'::public.account_status)
with check (user_id = (select auth.uid()) and status = 'active'::public.account_status);

create policy classes_read_authorized on public.classes
for select to authenticated
using (private.can_access_class(id));

create policy class_memberships_read_authorized on public.class_memberships
for select to authenticated
using (
    private.is_active_user()
    and (
        student_id = (select auth.uid())
        or private.is_active_admin()
        or private.has_class_role(class_id, 'teacher'::public.app_role)
    )
);

create policy class_teachers_read_authorized on public.class_teachers
for select to authenticated
using (private.can_access_class(class_id));

create policy courses_read_available_or_editable on public.courses
for select to authenticated
using (
    private.can_edit_course(id)
    or exists (
        select 1 from public.course_versions v
        where v.course_id = courses.id
          and private.can_access_course_version(v.id)
    )
);

create policy course_editors_read_authorized on public.course_editors
for select to authenticated
using (
    teacher_id = (select auth.uid())
    or private.is_active_admin()
    or private.can_edit_course(course_id)
);

create policy course_versions_read_authorized on public.course_versions
for select to authenticated
using (private.can_access_course_version(id));

create policy offerings_read_authorized on public.class_course_offerings
for select to authenticated
using (private.can_access_offering(id));

create policy lessons_read_authorized on public.lessons
for select to authenticated
using (private.can_access_course_version(course_version_id));

create policy lesson_checks_read_authorized on public.lesson_checks
for select to authenticated
using (
    exists (
        select 1
        from public.lessons l
        where l.id = lesson_checks.lesson_id
          and private.can_edit_course((select v.course_id from public.course_versions v where v.id = l.course_version_id))
    )
    or exists (
        select 1
        from public.class_course_offerings o
        where o.course_version_id = (select l.course_version_id from public.lessons l where l.id = lesson_checks.lesson_id)
          and private.is_lesson_open(o.id, lesson_checks.lesson_id)
    )
);

create policy questions_read_prompt_only_authorized on public.assessment_questions
for select to authenticated
using (
    exists (
        select 1
        from public.lesson_checks c
        join public.lessons l on l.id = c.lesson_id
        where c.id = assessment_questions.check_id
          and private.can_edit_course((select v.course_id from public.course_versions v where v.id = l.course_version_id))
    )
    or exists (
        select 1
        from public.lesson_checks c
        join public.class_course_offerings o on o.course_version_id = (select l.course_version_id from public.lessons l where l.id = c.lesson_id)
        where c.id = assessment_questions.check_id
          and private.is_lesson_open(o.id, c.lesson_id)
    )
);

create policy tasks_read_authorized on public.tasks
for select to authenticated
using (private.can_access_course_version(course_version_id));

create policy learning_records_read_owner_or_teacher on public.learning_records
for select to authenticated
using (
    private.is_active_user()
    and (
        student_id = (select auth.uid())
        or private.is_active_admin()
        or exists (
            select 1 from public.class_course_offerings o
            where o.id = learning_records.offering_id
              and private.has_class_role(o.class_id, 'teacher'::public.app_role)
        )
    )
);

create policy learning_records_write_owner on public.learning_records
for insert to authenticated
with check (
    student_id = (select auth.uid())
    and private.can_run_offering(offering_id)
    and exists (
        select 1 from public.lessons l
        join public.class_course_offerings o on o.course_version_id = l.course_version_id
        where l.id = lesson_id and o.id = offering_id
    )
);

create policy learning_records_update_owner on public.learning_records
for update to authenticated
using (student_id = (select auth.uid()) and private.can_access_offering(offering_id))
with check (student_id = (select auth.uid()) and private.can_access_offering(offering_id));

create policy attempts_read_owner_or_teacher on public.lesson_check_attempts
for select to authenticated
using (
    private.is_active_user()
    and (
        student_id = (select auth.uid())
        or private.is_active_admin()
        or exists (
            select 1 from public.class_course_offerings o
            where o.id = lesson_check_attempts.offering_id
              and private.has_class_role(o.class_id, 'teacher'::public.app_role)
        )
    )
);

create policy notebook_read_owner_or_teacher on public.notebook_workspaces
for select to authenticated
using (
        private.is_active_user()
        and (
            (student_id = (select auth.uid()) and private.can_access_offering(offering_id))
            or private.is_active_admin()
            or exists (
                select 1 from public.class_course_offerings o
                where o.id = notebook_workspaces.offering_id
                  and private.has_class_role(o.class_id, 'teacher'::public.app_role)
            )
        )
);

create policy notebook_insert_owner on public.notebook_workspaces
for insert to authenticated
with check (
    student_id = (select auth.uid())
    and private.can_run_offering(offering_id)
    and private.is_task_open(offering_id, task_id)
    and exists (
        select 1 from public.tasks t
        join public.class_course_offerings o on o.course_version_id = t.course_version_id
        where t.id = task_id and o.id = offering_id and t.kind = 'notebook'::public.task_kind
    )
);

create policy notebook_update_owner on public.notebook_workspaces
for update to authenticated
using (
    student_id = (select auth.uid())
    and private.can_run_offering(offering_id)
    and private.is_task_open(offering_id, task_id)
)
with check (
    student_id = (select auth.uid())
    and private.can_run_offering(offering_id)
    and private.is_task_open(offering_id, task_id)
);

create policy submissions_read_authorized on public.submission_snapshots
for select to authenticated
using (private.can_read_submission(id));

create policy submissions_insert_owner on public.submission_snapshots
for insert to authenticated
with check (
    student_id = (select auth.uid())
    and private.can_submit_task(offering_id, task_id)
    and exists (
        select 1 from public.tasks t
        join public.class_course_offerings o on o.course_version_id = t.course_version_id
        where t.id = task_id and o.id = offering_id and t.kind = 'notebook'::public.task_kind
    )
);

create policy test_runs_read_authorized on public.test_runs
for select to authenticated
using (private.can_read_submission(submission_id));

create policy feedback_read_authorized on public.grade_feedback
for select to authenticated
using (
    private.is_active_user()
    and (
        private.is_active_admin()
        or exists (
            select 1
            from public.submission_snapshots s
            join public.class_course_offerings o on o.id = s.offering_id
            where s.id = grade_feedback.submission_id
              and (s.student_id = (select auth.uid()) or private.has_class_role(o.class_id, 'teacher'::public.app_role))
        )
    )
);

create policy audit_events_admin_read on public.audit_events
for select to authenticated
using (private.is_active_admin());

create function public.submit_lesson_check(p_check_id uuid, p_offering_id uuid, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_lesson_id uuid;
    v_total numeric(10, 2);
    v_earned numeric(10, 2) := 0;
    v_score numeric(6, 2);
    v_pass_score numeric(6, 2);
    v_passed boolean;
    v_attempt_id uuid;
    v_question record;
    v_answer jsonb;
begin
    if (select auth.uid()) is null or not private.is_active_user() then
        raise exception 'Authentication required' using errcode = '28000';
    end if;
    if jsonb_typeof(p_answers) <> 'object' then
        raise exception 'Invalid answer payload' using errcode = '22023';
    end if;
    if (select count(*) from jsonb_object_keys(p_answers)) > 100 then
        raise exception 'Invalid answer payload' using errcode = '22023';
    end if;
    if not private.can_run_offering(p_offering_id) then
        raise exception 'Check is not available' using errcode = '42501';
    end if;

    select l.id, c.passing_score
      into v_lesson_id, v_pass_score
    from public.class_course_offerings o
    join public.classes cl on cl.id = o.class_id and cl.status = 'active'
    join public.course_versions ver on ver.id = o.course_version_id and ver.status = 'published'::public.version_status
    join public.lessons l on l.course_version_id = ver.id
    join public.lesson_checks c on c.lesson_id = l.id
    where o.id = p_offering_id
      and o.status = 'active'::public.offering_status
      and c.id = p_check_id
      and (l.available_from is null or l.available_from <= now())
      and private.is_lesson_open(p_offering_id, l.id);

    if not found then
        raise exception 'Check is not available' using errcode = '42501';
    end if;

    if exists (
        select 1 from public.assessment_questions q
        where q.check_id = p_check_id and q.kind = 'python'
    ) then
        raise exception 'Programming checks require the isolated runner' using errcode = '0A000';
    end if;
    if exists (
        select 1
        from jsonb_object_keys(p_answers) as submitted(key)
        where not exists (
            select 1 from public.assessment_questions q
            where q.check_id = p_check_id and q.id::text = submitted.key
        )
    ) then
        raise exception 'Answer contains an unknown question' using errcode = '22023';
    end if;

    select coalesce(sum(q.points), 0)
      into v_total
    from public.assessment_questions q
    where q.check_id = p_check_id;
    if v_total <= 0 then
        raise exception 'Check has no scorable questions' using errcode = '22023';
    end if;

    for v_question in
        select id, kind, correct_answer, points
        from public.assessment_questions
        where check_id = p_check_id
        order by position
    loop
        v_answer := p_answers -> v_question.id::text;
        if v_question.kind = 'multiple_choice' then
            if jsonb_typeof(v_answer) = 'array'
               and (
                   select array_agg(value order by value)
                   from jsonb_array_elements_text(v_answer) as submitted(value)
               ) is not distinct from (
                   select array_agg(value order by value)
                   from jsonb_array_elements_text(v_question.correct_answer) as expected(value)
               ) then
                v_earned := v_earned + v_question.points;
            end if;
        elsif v_answer = v_question.correct_answer then
            v_earned := v_earned + v_question.points;
        end if;
    end loop;

    v_score := round((v_earned / v_total) * 100, 2);
    v_passed := v_score >= v_pass_score;
    insert into public.lesson_check_attempts (student_id, offering_id, check_id, answers, score, passed)
    values ((select auth.uid()), p_offering_id, p_check_id, p_answers, v_score, v_passed)
    returning id into v_attempt_id;

    if v_passed then
        insert into public.learning_records (student_id, offering_id, lesson_id, completed_at)
        values ((select auth.uid()), p_offering_id, v_lesson_id, now())
        on conflict (student_id, offering_id, lesson_id)
        do update set completed_at = coalesce(public.learning_records.completed_at, excluded.completed_at);
    end if;

    return jsonb_build_object('attemptId', v_attempt_id, 'score', v_score, 'passed', v_passed);
end;
$$;

revoke all on function public.submit_lesson_check(uuid, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.get_my_profile() from public, anon, authenticated;
revoke all on function public.get_lesson_content(uuid, uuid) from public, anon, authenticated;
revoke all on function public.get_offering_lesson_access(uuid) from public, anon, authenticated;
revoke all on function public.get_task_content(uuid, uuid) from public, anon, authenticated;
grant execute on function public.submit_lesson_check(uuid, uuid, jsonb) to authenticated;
grant execute on function public.get_my_profile() to authenticated;
grant execute on function public.get_lesson_content(uuid, uuid) to authenticated;
grant execute on function public.get_offering_lesson_access(uuid) to authenticated;
grant execute on function public.get_task_content(uuid, uuid) to authenticated;
revoke all on function public.get_offering_task_access(uuid) from public, anon, authenticated;
grant execute on function public.get_offering_task_access(uuid) to authenticated;

comment on table public.assessment_questions is 'Browser access is column-limited; correct_answer is never granted to anon or authenticated.';
comment on table public.submission_snapshots is 'Immutable submission records: authenticated users receive INSERT and SELECT only.';
comment on table public.audit_events is 'Append-only operational audit history; client roles receive no write privileges.';
