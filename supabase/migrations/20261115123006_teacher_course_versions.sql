create function public.teacher_create_course_version(p_course_id uuid, p_title text, p_description text default '')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_source_version public.course_versions%rowtype;
    v_new_version_id uuid;
    v_old_lesson record;
    v_old_task record;
    v_old_check public.lesson_checks%rowtype;
    v_new_lesson_id uuid;
    v_new_check_id uuid;
    v_new_version_number integer;
begin
    if (select auth.uid()) is null or not private.is_active_teacher() or not private.can_edit_course(p_course_id) then
        raise exception 'Course editor permission required' using errcode = '42501';
    end if;
    if length(trim(p_title)) not between 1 and 180 or length(p_description) > 10000 then
        raise exception 'Invalid course version information' using errcode = '22023';
    end if;
    if not exists (select 1 from public.courses c where c.id = p_course_id and c.status = 'published'::public.course_status) then
        raise exception 'Only a published course can be revised' using errcode = '55000';
    end if;
    if exists (select 1 from public.course_versions v where v.course_id = p_course_id and v.status in ('draft'::public.version_status, 'in_review'::public.version_status)) then
        raise exception 'Resolve the existing draft or review before creating another version' using errcode = '55000';
    end if;

    select * into v_source_version
    from public.course_versions v
    where v.course_id = p_course_id and v.status = 'published'::public.version_status
    order by v.version_number desc
    limit 1;
    if not found then
        raise exception 'No published course version exists' using errcode = '55000';
    end if;

    insert into public.course_versions (course_id, version_number, status, title, description, created_by)
    select p_course_id, coalesce(max(v.version_number), 0) + 1, 'draft'::public.version_status, trim(p_title), p_description, (select auth.uid())
    from public.course_versions v where v.course_id = p_course_id
    returning id, version_number into v_new_version_id, v_new_version_number;

    for v_old_lesson in
        select * from public.lessons l where l.course_version_id = v_source_version.id order by l.position
    loop
        insert into public.lessons (course_version_id, slug, title, content_markdown, position, required, available_from)
        values (v_new_version_id, v_old_lesson.slug, v_old_lesson.title, v_old_lesson.content_markdown, v_old_lesson.position, v_old_lesson.required, v_old_lesson.available_from)
        returning id into v_new_lesson_id;

        select * into v_old_check
        from public.lesson_checks c
        where c.lesson_id = v_old_lesson.id;
        if found then
            insert into public.lesson_checks (lesson_id, title, passing_score)
            values (v_new_lesson_id, v_old_check.title, v_old_check.passing_score)
            returning id into v_new_check_id;

            insert into public.assessment_questions (check_id, kind, prompt_markdown, options, points, position, correct_answer, test_config)
            select v_new_check_id, q.kind, q.prompt_markdown, q.options, q.points, q.position, q.correct_answer, q.test_config
            from public.assessment_questions q
            where q.check_id = v_old_check.id
            order by q.position;
        end if;
    end loop;

    insert into public.lesson_prerequisites (lesson_id, prerequisite_lesson_id)
    select new_lesson.id, new_prerequisite.id
    from public.lesson_prerequisites p
    join public.lessons old_lesson on old_lesson.id = p.lesson_id
    join public.lessons old_prerequisite on old_prerequisite.id = p.prerequisite_lesson_id
    join public.lessons new_lesson on new_lesson.course_version_id = v_new_version_id and new_lesson.slug = old_lesson.slug
    join public.lessons new_prerequisite on new_prerequisite.course_version_id = v_new_version_id and new_prerequisite.slug = old_prerequisite.slug
    where old_lesson.course_version_id = v_source_version.id
      and old_prerequisite.course_version_id = v_source_version.id;

    for v_old_task in
        select * from public.tasks t where t.course_version_id = v_source_version.id order by t.position
    loop
        insert into public.tasks (
            course_version_id, slug, kind, title, instructions_markdown, required, position,
            environment_key, notebook_template, available_from, due_at,
            auto_test_weight, manual_weight, passing_score, minimum_auto_score, minimum_manual_score,
            test_config, grading_rubric
        )
        values (
            v_new_version_id, v_old_task.slug, v_old_task.kind, v_old_task.title, v_old_task.instructions_markdown,
            v_old_task.required, v_old_task.position, v_old_task.environment_key, v_old_task.notebook_template,
            v_old_task.available_from, v_old_task.due_at, v_old_task.auto_test_weight, v_old_task.manual_weight,
            v_old_task.passing_score, v_old_task.minimum_auto_score, v_old_task.minimum_manual_score,
            v_old_task.test_config, v_old_task.grading_rubric
        );
    end loop;

    insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
    values ((select auth.uid()), 'course_version_created', 'course_version', v_new_version_id::text, 'success',
        jsonb_build_object('course_id', p_course_id, 'source_version_id', v_source_version.id, 'version_number', v_new_version_number));
    return v_new_version_id;
end;
$$;

create function public.teacher_save_course_version(p_version_id uuid, p_title text, p_description text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_course_id uuid;
begin
    if (select auth.uid()) is null or not private.is_active_teacher() or not private.can_edit_draft_version(p_version_id) then
        raise exception 'Course editor permission required' using errcode = '42501';
    end if;
    if length(trim(p_title)) not between 1 and 180 or length(p_description) > 10000 then
        raise exception 'Invalid course version information' using errcode = '22023';
    end if;
    update public.course_versions
    set title = trim(p_title), description = p_description
    where id = p_version_id and status = 'draft'::public.version_status
    returning course_id into v_course_id;
    if v_course_id is null then
        raise exception 'Course version is not editable' using errcode = '55000';
    end if;
    insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
    values ((select auth.uid()), 'course_version_saved', 'course_version', p_version_id::text, 'success', jsonb_build_object('course_id', v_course_id));
end;
$$;

revoke all on function public.teacher_create_course_version(uuid, text, text) from public, anon, authenticated;
revoke all on function public.teacher_save_course_version(uuid, text, text) from public, anon, authenticated;
grant execute on function public.teacher_create_course_version(uuid, text, text) to authenticated;
grant execute on function public.teacher_save_course_version(uuid, text, text) to authenticated;
