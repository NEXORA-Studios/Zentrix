create function public.teacher_list_course_versions(p_course_id uuid)
returns table (
    id uuid,
    version_number integer,
    status public.version_status,
    title text,
    description text,
    created_at timestamptz,
    published_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not private.is_active_teacher() or not private.can_edit_course(p_course_id) then
        raise exception 'Course editor permission required' using errcode = '42501';
    end if;

    return query
    select v.id, v.version_number, v.status, v.title, v.description, v.created_at, v.published_at
    from public.course_versions v
    where v.course_id = p_course_id
    order by v.version_number desc;
end;
$$;

create function public.teacher_get_course_version_detail(p_course_id uuid, p_version_id uuid)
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
    where v.course_id = p_course_id and v.id = p_version_id;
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

revoke all on function public.teacher_list_course_versions(uuid) from public, anon, authenticated;
revoke all on function public.teacher_get_course_version_detail(uuid, uuid) from public, anon, authenticated;
grant execute on function public.teacher_list_course_versions(uuid) to authenticated;
grant execute on function public.teacher_get_course_version_detail(uuid, uuid) to authenticated;
