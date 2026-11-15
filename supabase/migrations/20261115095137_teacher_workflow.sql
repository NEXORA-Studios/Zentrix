alter table public.tasks
    add column auto_test_weight numeric(5, 2) not null default 50 check (auto_test_weight between 0 and 100),
    add column manual_weight numeric(5, 2) not null default 50 check (manual_weight between 0 and 100),
    add column passing_score numeric(5, 2) not null default 60 check (passing_score between 0 and 100),
    add column minimum_auto_score numeric(5, 2) check (minimum_auto_score between 0 and 100),
    add column minimum_manual_score numeric(5, 2) check (minimum_manual_score between 0 and 100),
    add constraint tasks_score_weights_sum_check check (auto_test_weight + manual_weight = 100);

alter table public.tasks
    add column grading_rubric jsonb not null default '{"criteria":[{"id":"correctness","label":"Correctness","max_score":70},{"id":"quality","label":"Code quality","max_score":30}]}'::jsonb check (jsonb_typeof(grading_rubric) = 'object'),
    add column test_config jsonb not null default '{"mode":"pytest","tests":[]}'::jsonb check (jsonb_typeof(test_config) = 'object');
alter table public.assessment_questions
    add column test_config jsonb check (test_config is null or jsonb_typeof(test_config) = 'object');

create table public.course_review_events (
    id bigint generated always as identity primary key,
    course_id uuid not null references public.courses (id) on delete restrict,
    version_id uuid not null references public.course_versions (id) on delete restrict,
    actor_id uuid not null references public.profiles (user_id) on delete restrict,
    action text not null check (action in ('submitted', 'approved', 'returned')),
    reason text,
    created_at timestamptz not null default now()
);

create index course_review_events_course_idx on public.course_review_events (course_id, created_at desc);
alter table public.course_review_events enable row level security;
revoke all on public.course_review_events from anon, authenticated;
grant select on public.course_review_events to authenticated;
grant select, insert on public.course_review_events to service_role;
create policy course_review_events_read_authorized on public.course_review_events
for select to authenticated
using (private.is_active_admin() or private.can_edit_course(course_id));

grant usage, select on sequence public.course_review_events_id_seq to service_role;

create function private.is_active_teacher()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1 from public.profiles p
        where p.user_id = (select auth.uid())
          and p.role = 'teacher'::public.app_role
          and p.status = 'active'::public.account_status
          and not p.must_change_password
    );
$$;

create function private.can_edit_draft_version(p_version_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.course_versions v
        where v.id = p_version_id
          and v.status = 'draft'::public.version_status
          and private.can_edit_course(v.course_id)
    );
$$;

revoke all on function private.is_active_teacher() from public, anon, authenticated;
revoke all on function private.can_edit_draft_version(uuid) from public, anon, authenticated;
grant execute on function private.is_active_teacher() to authenticated;
grant execute on function private.can_edit_draft_version(uuid) to authenticated;

create function public.teacher_create_course(p_slug text, p_title text, p_summary text default '')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_course_id uuid;
    v_version_id uuid;
begin
    if (select auth.uid()) is null or not private.is_active_teacher() then
        raise exception 'Active teacher account required' using errcode = '42501';
    end if;
    if length(trim(p_title)) not between 1 and 180 or length(trim(p_summary)) > 4000
       or p_slug !~ '^[a-z0-9-]{2,100}$' then
        raise exception 'Invalid course information' using errcode = '22023';
    end if;

    insert into public.courses (slug, title, summary, status, owner_id)
    values (p_slug, trim(p_title), trim(p_summary), 'draft'::public.course_status, (select auth.uid()))
    returning id into v_course_id;

    insert into public.course_editors (course_id, teacher_id, is_owner)
    values (v_course_id, (select auth.uid()), true);

    insert into public.course_versions (course_id, version_number, status, title, description, created_by)
    values (v_course_id, 1, 'draft'::public.version_status, trim(p_title), trim(p_summary), (select auth.uid()))
    returning id into v_version_id;

    insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
    values ((select auth.uid()), 'course_created', 'course', v_course_id::text, 'success', jsonb_build_object('version_id', v_version_id));
    return v_course_id;
end;
$$;

create function public.teacher_save_course(
    p_course_id uuid,
    p_title text,
    p_slug text,
    p_summary text,
    p_version_title text,
    p_description text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_version_id uuid;
begin
    if (select auth.uid()) is null or not private.is_active_teacher() or not private.can_edit_course(p_course_id) then
        raise exception 'Course editor permission required' using errcode = '42501';
    end if;
    if length(trim(p_title)) not between 1 and 180 or length(trim(p_summary)) > 4000
       or p_slug !~ '^[a-z0-9-]{2,100}$'
       or length(trim(p_version_title)) not between 1 and 180
       or length(p_description) > 10000 then
        raise exception 'Invalid course information' using errcode = '22023';
    end if;
    if not exists (select 1 from public.courses c where c.id = p_course_id and c.status = 'draft'::public.course_status) then
        raise exception 'Only a draft course can be edited' using errcode = '55000';
    end if;

    select v.id into v_version_id
    from public.course_versions v
    where v.course_id = p_course_id and v.status = 'draft'::public.version_status
    order by v.version_number desc
    limit 1;
    if v_version_id is null then
        raise exception 'No editable draft version exists' using errcode = '55000';
    end if;

    update public.courses
    set slug = p_slug, title = trim(p_title), summary = trim(p_summary), updated_at = now()
    where id = p_course_id;
    update public.course_versions
    set title = trim(p_version_title), description = p_description
    where id = v_version_id;
end;
$$;

create function public.teacher_save_lesson(
    p_version_id uuid,
    p_lesson_id uuid,
    p_slug text,
    p_title text,
    p_content_markdown text,
    p_position integer,
    p_required boolean,
    p_available_from timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_lesson_id uuid;
begin
    if (select auth.uid()) is null or not private.is_active_teacher() or not private.can_edit_draft_version(p_version_id) then
        raise exception 'Course editor permission required' using errcode = '42501';
    end if;
    if p_slug !~ '^[a-z0-9-]{2,100}$' or length(trim(p_title)) not between 1 and 180
       or length(p_content_markdown) > 250000 or p_position < 0 then
        raise exception 'Invalid lesson content' using errcode = '22023';
    end if;

    if p_lesson_id is null then
        insert into public.lessons (course_version_id, slug, title, content_markdown, position, required, available_from)
        values (p_version_id, p_slug, trim(p_title), p_content_markdown, p_position, p_required, p_available_from)
        returning id into v_lesson_id;
    else
        update public.lessons
        set slug = p_slug, title = trim(p_title), content_markdown = p_content_markdown,
            position = p_position, required = p_required, available_from = p_available_from
        where id = p_lesson_id and course_version_id = p_version_id
        returning id into v_lesson_id;
        if v_lesson_id is null then
            raise exception 'Lesson does not belong to this draft version' using errcode = '42501';
        end if;
    end if;

    insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
    values ((select auth.uid()), 'lesson_saved', 'lesson', v_lesson_id::text, 'success', jsonb_build_object('version_id', p_version_id));
    return v_lesson_id;
end;
$$;

create function public.teacher_save_lesson_check(
    p_version_id uuid,
    p_lesson_id uuid,
    p_check_title text,
    p_passing_score numeric,
    p_questions jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_check_id uuid;
    v_question jsonb;
    v_position integer := 0;
    v_kind text;
    v_options jsonb;
    v_correct jsonb;
    v_test_config jsonb;
    v_points numeric;
    v_prompt text;
begin
    if (select auth.uid()) is null or not private.is_active_teacher() or not private.can_edit_draft_version(p_version_id) then
        raise exception 'Course editor permission required' using errcode = '42501';
    end if;
    if not exists (select 1 from public.lessons l where l.id = p_lesson_id and l.course_version_id = p_version_id) then
        raise exception 'Lesson does not belong to this draft version' using errcode = '42501';
    end if;
    if length(trim(p_check_title)) not between 1 and 180 or p_passing_score not between 0 and 100
       or jsonb_typeof(p_questions) <> 'array' or jsonb_array_length(p_questions) not between 1 and 100 then
        raise exception 'Invalid lesson check configuration' using errcode = '22023';
    end if;

    insert into public.lesson_checks (lesson_id, title, passing_score)
    values (p_lesson_id, trim(p_check_title), p_passing_score)
    on conflict (lesson_id) do update set title = excluded.title, passing_score = excluded.passing_score
    returning id into v_check_id;
    delete from public.assessment_questions where check_id = v_check_id;

    for v_question in select value from jsonb_array_elements(p_questions) loop
        v_position := v_position + 1;
        v_kind := v_question ->> 'kind';
        v_prompt := v_question ->> 'prompt';
        v_options := v_question -> 'options';
        v_correct := v_question -> 'correctAnswer';
        v_test_config := v_question -> 'testConfig';
        v_points := (v_question ->> 'points')::numeric;
        if v_kind not in ('single_choice', 'multiple_choice', 'boolean', 'python')
           or v_prompt is null or length(v_prompt) > 10000 or v_points <= 0 then
            raise exception 'Invalid question at position %', v_position using errcode = '22023';
        end if;
        if v_kind = 'python' then
            if jsonb_typeof(v_options) <> 'array' or jsonb_array_length(v_options) <> 0
               or jsonb_typeof(v_test_config) <> 'object'
               or v_test_config ->> 'mode' is null
               or v_test_config ->> 'mode' not in ('io', 'pytest')
               or jsonb_typeof(v_test_config -> 'tests') <> 'array'
               or jsonb_array_length(v_test_config -> 'tests') not between 1 and 100 then
                raise exception 'Python question needs validated test configuration' using errcode = '22023';
            end if;
            if exists (
                select 1 from jsonb_array_elements(v_test_config -> 'tests') as test_cases(value)
                where jsonb_typeof(test_cases.value) <> 'object'
                   or coalesce(test_cases.value ->> 'visibility', '') not in ('public', 'hidden')
                   or coalesce((test_cases.value ->> 'points')::numeric, 0) <= 0
                   or (v_test_config ->> 'mode' = 'io' and (jsonb_typeof(test_cases.value -> 'input') is distinct from 'string' or jsonb_typeof(test_cases.value -> 'expectedOutput') is distinct from 'string'))
                   or (v_test_config ->> 'mode' = 'pytest' and (jsonb_typeof(test_cases.value -> 'code') is distinct from 'string' or length(test_cases.value ->> 'code') > 100000))
            ) then
                raise exception 'Invalid Python test case' using errcode = '22023';
            end if;
        else
            if jsonb_typeof(v_options) <> 'array' or jsonb_array_length(v_options) not between 2 and 12 then
                raise exception 'Invalid objective question options' using errcode = '22023';
            end if;
            if v_kind = 'multiple_choice' and jsonb_typeof(v_correct) <> 'array' then
                raise exception 'Multiple choice answer must be an array' using errcode = '22023';
            elsif v_kind in ('single_choice', 'boolean') and v_correct is null then
                raise exception 'Correct answer is required' using errcode = '22023';
            end if;
        end if;
        if octet_length(coalesce(v_test_config, '{}'::jsonb)::text) > 262144 then
            raise exception 'Question test configuration exceeds 256 KiB' using errcode = '22023';
        end if;
        insert into public.assessment_questions (check_id, kind, prompt_markdown, options, points, position, correct_answer, test_config)
        values (v_check_id, v_kind, v_prompt, v_options, v_points, v_position, v_correct, v_test_config);
    end loop;

    insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
    values ((select auth.uid()), 'lesson_check_saved', 'lesson_check', v_check_id::text, 'success', jsonb_build_object('question_count', v_position));
    return v_check_id;
end;
$$;

create function public.teacher_save_task(
    p_version_id uuid,
    p_task_id uuid,
    p_slug text,
    p_title text,
    p_instructions_markdown text,
    p_required boolean,
    p_position integer,
    p_environment_key text,
    p_notebook_template jsonb,
    p_test_config jsonb,
    p_grading_rubric jsonb,
    p_available_from timestamptz,
    p_due_at timestamptz,
    p_auto_test_weight numeric,
    p_manual_weight numeric,
    p_passing_score numeric,
    p_minimum_auto_score numeric default null,
    p_minimum_manual_score numeric default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_task_id uuid;
begin
    if (select auth.uid()) is null or not private.is_active_teacher() or not private.can_edit_draft_version(p_version_id) then
        raise exception 'Course editor permission required' using errcode = '42501';
    end if;
    if p_slug !~ '^[a-z0-9-]{2,100}$' or length(trim(p_title)) not between 1 and 180
       or length(p_instructions_markdown) > 100000 or p_position < 0
       or p_environment_key is null or p_environment_key !~ '^[a-z0-9._-]{2,100}$'
       or jsonb_typeof(p_notebook_template) <> 'object'
       or jsonb_typeof(p_test_config) <> 'object'
       or p_test_config ->> 'mode' is null
       or p_test_config ->> 'mode' not in ('io', 'pytest')
       or jsonb_typeof(p_test_config -> 'tests') <> 'array'
       or jsonb_array_length(p_test_config -> 'tests') not between 1 and 100
       or jsonb_typeof(p_grading_rubric) <> 'object'
       or jsonb_typeof(p_grading_rubric -> 'criteria') <> 'array'
       or jsonb_array_length(p_grading_rubric -> 'criteria') not between 1 and 20
       or p_auto_test_weight not between 0 and 100 or p_manual_weight not between 0 and 100
       or p_auto_test_weight + p_manual_weight <> 100 or p_passing_score not between 0 and 100
       or (p_minimum_auto_score is not null and p_minimum_auto_score not between 0 and 100)
       or (p_minimum_manual_score is not null and p_minimum_manual_score not between 0 and 100)
       or (p_available_from is not null and p_due_at is not null and p_due_at < p_available_from) then
        raise exception 'Invalid task configuration' using errcode = '22023';
    end if;
    if exists (
        select 1 from jsonb_array_elements(p_grading_rubric -> 'criteria') as criterion(value)
        where jsonb_typeof(criterion.value) <> 'object'
           or coalesce(criterion.value ->> 'id', '') !~ '^[a-z0-9_-]{2,60}$'
           or length(trim(coalesce(criterion.value ->> 'label', ''))) not between 1 and 120
           or coalesce((criterion.value ->> 'max_score')::numeric, 0) <= 0
    ) then
        raise exception 'Invalid grading rubric criteria' using errcode = '22023';
    end if;
    if (select sum((criterion.value ->> 'max_score')::numeric) from jsonb_array_elements(p_grading_rubric -> 'criteria') as criterion(value)) <> 100
       or (select count(distinct criterion.value ->> 'id') from jsonb_array_elements(p_grading_rubric -> 'criteria') as criterion(value)) <> jsonb_array_length(p_grading_rubric -> 'criteria') then
        raise exception 'Rubric criteria must have unique ids totaling 100 points' using errcode = '22023';
    end if;
    if octet_length(p_notebook_template::text) > 10485760 or octet_length(p_test_config::text) > 1048576 or octet_length(p_grading_rubric::text) > 32768 then
        raise exception 'Notebook template, tests, or rubric exceeds its size limit' using errcode = '22023';
    end if;
    if exists (
        select 1 from jsonb_array_elements(p_test_config -> 'tests') as test_case(value)
        where jsonb_typeof(test_case.value) <> 'object'
           or coalesce(test_case.value ->> 'visibility', '') not in ('public', 'hidden')
           or coalesce((test_case.value ->> 'points')::numeric, 0) <= 0
           or (p_test_config ->> 'mode' = 'io' and (jsonb_typeof(test_case.value -> 'input') is distinct from 'string' or jsonb_typeof(test_case.value -> 'expectedOutput') is distinct from 'string'))
           or (p_test_config ->> 'mode' = 'pytest' and (jsonb_typeof(test_case.value -> 'code') is distinct from 'string' or length(test_case.value ->> 'code') > 100000))
    ) then
        raise exception 'Invalid automated test configuration' using errcode = '22023';
    end if;

    if p_task_id is null then
        insert into public.tasks (course_version_id, slug, kind, title, instructions_markdown, required, position,
            environment_key, notebook_template, test_config, grading_rubric, available_from, due_at, auto_test_weight, manual_weight, passing_score,
            minimum_auto_score, minimum_manual_score)
        values (p_version_id, p_slug, 'notebook'::public.task_kind, trim(p_title), p_instructions_markdown, p_required,
            p_position, p_environment_key, p_notebook_template, p_test_config, p_grading_rubric, p_available_from, p_due_at,
            p_auto_test_weight, p_manual_weight, p_passing_score, p_minimum_auto_score, p_minimum_manual_score)
        returning id into v_task_id;
    else
        update public.tasks
        set slug = p_slug, title = trim(p_title), instructions_markdown = p_instructions_markdown,
            required = p_required, position = p_position, environment_key = p_environment_key,
            notebook_template = p_notebook_template, test_config = p_test_config, grading_rubric = p_grading_rubric,
            available_from = p_available_from, due_at = p_due_at,
            auto_test_weight = p_auto_test_weight, manual_weight = p_manual_weight, passing_score = p_passing_score,
            minimum_auto_score = p_minimum_auto_score, minimum_manual_score = p_minimum_manual_score
        where id = p_task_id and course_version_id = p_version_id and kind = 'notebook'::public.task_kind
        returning id into v_task_id;
        if v_task_id is null then
            raise exception 'Task does not belong to this draft version' using errcode = '42501';
        end if;
    end if;

    insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
    values ((select auth.uid()), 'task_saved', 'task', v_task_id::text, 'success', jsonb_build_object('version_id', p_version_id));
    return v_task_id;
end;
$$;

create function public.teacher_submit_course_for_review(p_course_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_version_id uuid;
begin
    if (select auth.uid()) is null or not private.is_active_teacher() or not private.can_edit_course(p_course_id) then
        raise exception 'Course editor permission required' using errcode = '42501';
    end if;
    select v.id into v_version_id
    from public.course_versions v
    where v.course_id = p_course_id and v.status = 'draft'::public.version_status
    order by v.version_number desc limit 1;
    if v_version_id is null then
        raise exception 'No draft version is available for review' using errcode = '55000';
    end if;
    if not exists (select 1 from public.lessons l where l.course_version_id = v_version_id and l.required) then
        raise exception 'A course must contain a required lesson' using errcode = '22023';
    end if;
    if exists (
        select 1 from public.lessons l
        where l.course_version_id = v_version_id and l.required
          and not exists (select 1 from public.lesson_checks c where c.lesson_id = l.id)
    ) then
        raise exception 'Every required lesson needs a chapter check' using errcode = '22023';
    end if;
    if not exists (select 1 from public.tasks t where t.course_version_id = v_version_id and t.required) then
        raise exception 'A course must contain a required practice task' using errcode = '22023';
    end if;

    update public.course_versions set status = 'in_review'::public.version_status where id = v_version_id;
    update public.courses set status = 'in_review'::public.course_status, updated_at = now() where id = p_course_id;
    insert into public.course_review_events (course_id, version_id, actor_id, action)
    values (p_course_id, v_version_id, (select auth.uid()), 'submitted');
    insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
    values ((select auth.uid()), 'course_submitted_for_review', 'course', p_course_id::text, 'success', jsonb_build_object('version_id', v_version_id));
end;
$$;

create function public.teacher_list_assignable_versions()
returns table (id uuid, course_id uuid, title text, version_number integer, course_title text)
language sql
stable
security definer
set search_path = ''
as $$
    select v.id, c.id, v.title, v.version_number, c.title
    from public.course_versions v
    join public.courses c on c.id = v.course_id
    where private.is_active_teacher()
      and v.status = 'published'::public.version_status
      and c.status = 'published'::public.course_status
    order by c.title, v.version_number desc;
$$;

create function public.teacher_create_offering(p_class_id uuid, p_version_id uuid, p_name text, p_timezone text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_offering_id uuid;
begin
    if (select auth.uid()) is null or not private.has_class_role(p_class_id, 'teacher'::public.app_role) then
        raise exception 'Assigned class teacher required' using errcode = '42501';
    end if;
    if length(trim(p_name)) not between 1 and 180 or not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = p_timezone) then
        raise exception 'Invalid course offering name or time zone' using errcode = '22023';
    end if;
    if not exists (
        select 1 from public.course_versions v
        join public.courses c on c.id = v.course_id
        where v.id = p_version_id and v.status = 'published'::public.version_status
          and c.status = 'published'::public.course_status
    ) then
        raise exception 'Only a published course version may be assigned' using errcode = '55000';
    end if;

    insert into public.class_course_offerings (class_id, course_version_id, name, timezone)
    values (p_class_id, p_version_id, trim(p_name), p_timezone)
    returning id into v_offering_id;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
    values ((select auth.uid()), 'course_assigned_to_class', 'class_course_offering', v_offering_id::text, 'success',
        jsonb_build_object('class_id', p_class_id, 'version_id', p_version_id));
    return v_offering_id;
end;
$$;

create function public.teacher_save_offering_rules(p_offering_id uuid, p_lesson_rules jsonb, p_task_rules jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_class_id uuid;
    v_version_id uuid;
    v_rule jsonb;
    v_lesson_id uuid;
    v_task_id uuid;
    v_open_at timestamptz;
    v_due_at timestamptz;
begin
    if (select auth.uid()) is null then
        raise exception 'Authentication required' using errcode = '28000';
    end if;
    select o.class_id, o.course_version_id into v_class_id, v_version_id
    from public.class_course_offerings o
    where o.id = p_offering_id and o.status = 'active'::public.offering_status;
    if v_class_id is null or not private.has_class_role(v_class_id, 'teacher'::public.app_role) then
        raise exception 'Assigned class teacher required' using errcode = '42501';
    end if;
    if jsonb_typeof(p_lesson_rules) <> 'array' or jsonb_array_length(p_lesson_rules) > 500
       or jsonb_typeof(p_task_rules) <> 'array' or jsonb_array_length(p_task_rules) > 500 then
        raise exception 'Invalid arrangement rules' using errcode = '22023';
    end if;

    for v_rule in select value from jsonb_array_elements(p_lesson_rules) loop
        v_lesson_id := (v_rule ->> 'lessonId')::uuid;
        v_open_at := nullif(v_rule ->> 'openAt', '')::timestamptz;
        if not exists (select 1 from public.lessons l where l.id = v_lesson_id and l.course_version_id = v_version_id) then
            raise exception 'Lesson does not belong to this course arrangement' using errcode = '22023';
        end if;
        insert into public.offering_lesson_rules (offering_id, lesson_id, open_at_override, updated_at)
        values (p_offering_id, v_lesson_id, v_open_at, now())
        on conflict (offering_id, lesson_id) do update set open_at_override = excluded.open_at_override, updated_at = now();
    end loop;

    for v_rule in select value from jsonb_array_elements(p_task_rules) loop
        v_task_id := (v_rule ->> 'taskId')::uuid;
        v_open_at := nullif(v_rule ->> 'availableFrom', '')::timestamptz;
        v_due_at := nullif(v_rule ->> 'dueAt', '')::timestamptz;
        if not exists (select 1 from public.tasks t where t.id = v_task_id and t.course_version_id = v_version_id) then
            raise exception 'Task does not belong to this course arrangement' using errcode = '22023';
        end if;
        if v_open_at is not null and v_due_at is not null and v_due_at < v_open_at then
            raise exception 'Task deadline precedes opening time' using errcode = '22023';
        end if;
        insert into public.offering_task_rules (offering_id, task_id, available_from_override, due_at_override, updated_at)
        values (p_offering_id, v_task_id, v_open_at, v_due_at, now())
        on conflict (offering_id, task_id) do update set
            available_from_override = excluded.available_from_override,
            due_at_override = excluded.due_at_override,
            updated_at = now();
    end loop;

    insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
    values ((select auth.uid()), 'offering_rules_saved', 'class_course_offering', p_offering_id::text, 'success',
        jsonb_build_object('lesson_rules', jsonb_array_length(p_lesson_rules), 'task_rules', jsonb_array_length(p_task_rules)));
end;
$$;

create function public.teacher_grade_submission(
    p_submission_id uuid,
    p_rubric jsonb,
    p_manual_score numeric,
    p_feedback text,
    p_decision public.feedback_decision,
    p_reason text default null
)
returns table (feedback_id uuid, total_score numeric, final_decision public.feedback_decision)
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_student_id uuid;
    v_task_id uuid;
    v_task_rubric jsonb;
    v_auto_score numeric;
    v_total numeric;
    v_final_decision public.feedback_decision;
    v_feedback_id uuid;
begin
    if (select auth.uid()) is null or not private.is_active_teacher() then
        raise exception 'Active teacher account required' using errcode = '42501';
    end if;
    if jsonb_typeof(p_rubric) <> 'object' or octet_length(p_rubric::text) > 32768
       or p_manual_score not between 0 and 100 or length(p_feedback) > 10000
       or p_decision not in ('needs_revision'::public.feedback_decision, 'passed'::public.feedback_decision) then
        raise exception 'Invalid grading data' using errcode = '22023';
    end if;

    if p_decision = 'needs_revision'::public.feedback_decision and length(trim(coalesce(p_reason, ''))) = 0 then
        raise exception 'A reason is required when requesting revisions' using errcode = '22023';
    end if;
    if exists (select 1 from public.grade_feedback g where g.submission_id = p_submission_id)
       and length(trim(coalesce(p_reason, ''))) = 0 then
        raise exception 'A reason is required when changing a grade' using errcode = '22023';
    end if;

    select s.student_id, s.task_id, tr.score
      into v_student_id, v_task_id, v_auto_score
    from public.submission_snapshots s
    join public.class_course_offerings o on o.id = s.offering_id
    join public.test_runs tr on tr.submission_id = s.id
    where s.id = p_submission_id
      and s.status = 'completed'::public.submission_status
      and tr.status in ('passed'::public.test_status, 'failed'::public.test_status, 'timeout'::public.test_status, 'resource_limit'::public.test_status)
      and tr.score is not null
      and private.has_class_role(o.class_id, 'teacher'::public.app_role)
      and not exists (
          select 1 from public.submission_snapshots newer
          where newer.student_id = s.student_id and newer.offering_id = s.offering_id and newer.task_id = s.task_id
            and newer.created_at > s.created_at and newer.status = 'completed'::public.submission_status
      )
    order by tr.created_at desc
    limit 1;
    if v_student_id is null then
        raise exception 'Submission is unavailable or is not the latest valid submission for your class' using errcode = '42501';
    end if;

    select t.grading_rubric into v_task_rubric from public.tasks t where t.id = v_task_id;
    if v_task_rubric is null then
        raise exception 'Task rubric is unavailable' using errcode = '55000';
    end if;
    if (select count(*) from jsonb_object_keys(p_rubric)) <> jsonb_array_length(v_task_rubric -> 'criteria') then
        raise exception 'Rubric criteria do not match the task configuration' using errcode = '22023';
    end if;
    if exists (
        select 1
        from jsonb_array_elements(v_task_rubric -> 'criteria') as criterion(value)
        left join lateral (select p_rubric -> (criterion.value ->> 'id') as value) submitted on true
        where submitted.value is null
           or jsonb_typeof(submitted.value) <> 'object'
           or coalesce((submitted.value ->> 'score')::numeric, -1) < 0
           or (submitted.value ->> 'score')::numeric > (criterion.value ->> 'max_score')::numeric
           or length(coalesce(submitted.value ->> 'comment', '')) > 2000
    ) then
        raise exception 'Rubric scores do not match configured criteria' using errcode = '22023';
    end if;
    if (select sum((entry.value ->> 'score')::numeric) from jsonb_each(p_rubric) as entry(key, value)) <> p_manual_score then
        raise exception 'Manual score must equal the sum of rubric scores' using errcode = '22023';
    end if;

    select round((coalesce(v_auto_score, 0) * t.auto_test_weight + p_manual_score * t.manual_weight) / 100, 2)
      into v_total
    from public.tasks t where t.id = v_task_id;
    if v_total is null then
        raise exception 'Task grading rules are unavailable' using errcode = '55000';
    end if;

    if p_decision = 'passed'::public.feedback_decision and (
        v_total < (select t.passing_score from public.tasks t where t.id = v_task_id)
        or exists (
            select 1 from public.tasks t
            where t.id = v_task_id
              and ((t.minimum_auto_score is not null and coalesce(v_auto_score, 0) < t.minimum_auto_score)
                   or (t.minimum_manual_score is not null and p_manual_score < t.minimum_manual_score))
        )
    ) then
        raise exception 'Passing decision requires reaching the task pass score and minimum scores' using errcode = '22023';
    end if;
    v_final_decision := p_decision;

    insert into public.grade_feedback (submission_id, teacher_id, rubric, score, feedback, decision, reason)
    values (p_submission_id, (select auth.uid()), p_rubric || jsonb_build_object('auto_test_score', v_auto_score, 'manual_score', p_manual_score), v_total, p_feedback, v_final_decision, p_reason)
    returning id into v_feedback_id;

    insert into public.audit_events (actor_id, action, object_type, object_id, result, reason, details)
    values ((select auth.uid()), 'submission_graded', 'submission_snapshot', p_submission_id::text, 'success', p_reason,
        jsonb_build_object('feedback_id', v_feedback_id, 'score', v_total, 'decision', v_final_decision));
    return query select v_feedback_id, v_total, v_final_decision;
end;
$$;

create function public.teacher_get_course_detail(p_course_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_course public.courses%rowtype;
    v_version public.course_versions%rowtype;
    v_lessons jsonb;
    v_tasks jsonb;
begin
    if not private.is_active_teacher() or not private.can_edit_course(p_course_id) then
        raise exception 'Course editor permission required' using errcode = '42501';
    end if;

    select * into v_course from public.courses c where c.id = p_course_id;
    if not found then
        raise exception 'Course not found' using errcode = 'P0002';
    end if;
    select * into v_version
    from public.course_versions v
    where v.course_id = p_course_id
    order by v.version_number desc
    limit 1;
    if not found then
        raise exception 'Course version not found' using errcode = 'P0002';
    end if;

    select coalesce(jsonb_agg(
        jsonb_build_object(
            'id', l.id,
            'slug', l.slug,
            'title', l.title,
            'content_markdown', l.content_markdown,
            'position', l.position,
            'required', l.required,
            'available_from', l.available_from,
            'check', case when c.id is null then null else jsonb_build_object(
                'id', c.id,
                'title', c.title,
                'passing_score', c.passing_score,
                'questions', coalesce((
                    select jsonb_agg(jsonb_build_object(
                        'id', q.id,
                        'kind', q.kind,
                        'prompt_markdown', q.prompt_markdown,
                        'options', q.options,
                        'points', q.points,
                        'position', q.position,
                        'correct_answer', q.correct_answer,
                        'test_config', q.test_config
                    ) order by q.position)
                    from public.assessment_questions q where q.check_id = c.id
                ), '[]'::jsonb)
            ) end
        ) order by l.position
    ), '[]'::jsonb)
    into v_lessons
    from public.lessons l
    left join public.lesson_checks c on c.lesson_id = l.id
    where l.course_version_id = v_version.id;

    select coalesce(jsonb_agg(jsonb_build_object(
        'id', t.id,
        'slug', t.slug,
        'title', t.title,
        'instructions_markdown', t.instructions_markdown,
        'required', t.required,
        'position', t.position,
        'environment_key', t.environment_key,
        'notebook_template', t.notebook_template,
        'test_config', t.test_config,
        'grading_rubric', t.grading_rubric,
        'available_from', t.available_from,
        'due_at', t.due_at,
        'auto_test_weight', t.auto_test_weight,
        'manual_weight', t.manual_weight,
        'passing_score', t.passing_score,
        'minimum_auto_score', t.minimum_auto_score,
        'minimum_manual_score', t.minimum_manual_score
    ) order by t.position), '[]'::jsonb)
    into v_tasks
    from public.tasks t
    where t.course_version_id = v_version.id;

    return jsonb_build_object(
        'course', jsonb_build_object('id', v_course.id, 'slug', v_course.slug, 'title', v_course.title, 'summary', v_course.summary, 'status', v_course.status),
        'version', jsonb_build_object('id', v_version.id, 'version_number', v_version.version_number, 'status', v_version.status, 'title', v_version.title, 'description', v_version.description),
        'lessons', v_lessons,
        'tasks', v_tasks
    );
end;
$$;

revoke all on function public.teacher_get_course_detail(uuid) from public, anon, authenticated;
revoke all on function public.teacher_create_course(text, text, text) from public, anon, authenticated;
revoke all on function public.teacher_save_course(uuid, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.teacher_save_lesson(uuid, uuid, text, text, text, integer, boolean, timestamptz) from public, anon, authenticated;
revoke all on function public.teacher_save_lesson_check(uuid, uuid, text, numeric, jsonb) from public, anon, authenticated;
revoke all on function public.teacher_save_task(uuid, uuid, text, text, text, boolean, integer, text, jsonb, jsonb, jsonb, timestamptz, timestamptz, numeric, numeric, numeric, numeric, numeric) from public, anon, authenticated;
revoke all on function public.teacher_submit_course_for_review(uuid) from public, anon, authenticated;
revoke all on function public.teacher_list_assignable_versions() from public, anon, authenticated;
revoke all on function public.teacher_create_offering(uuid, uuid, text, text) from public, anon, authenticated;
revoke all on function public.teacher_save_offering_rules(uuid, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.teacher_grade_submission(uuid, jsonb, numeric, text, public.feedback_decision, text) from public, anon, authenticated;
grant execute on function public.teacher_get_course_detail(uuid) to authenticated;
grant execute on function public.teacher_create_course(text, text, text) to authenticated;
grant execute on function public.teacher_save_course(uuid, text, text, text, text, text) to authenticated;
grant execute on function public.teacher_save_lesson(uuid, uuid, text, text, text, integer, boolean, timestamptz) to authenticated;
grant execute on function public.teacher_save_lesson_check(uuid, uuid, text, numeric, jsonb) to authenticated;
grant execute on function public.teacher_save_task(uuid, uuid, text, text, text, boolean, integer, text, jsonb, jsonb, jsonb, timestamptz, timestamptz, numeric, numeric, numeric, numeric, numeric) to authenticated;
grant execute on function public.teacher_submit_course_for_review(uuid) to authenticated;
grant execute on function public.teacher_list_assignable_versions() to authenticated;
grant execute on function public.teacher_create_offering(uuid, uuid, text, text) to authenticated;
grant execute on function public.teacher_save_offering_rules(uuid, jsonb, jsonb) to authenticated;
grant execute on function public.teacher_grade_submission(uuid, jsonb, numeric, text, public.feedback_decision, text) to authenticated;
