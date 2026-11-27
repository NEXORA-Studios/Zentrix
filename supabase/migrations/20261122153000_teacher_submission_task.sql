create function public.teacher_get_submission_task(p_submission_id uuid)
returns table (
    title text,
    instructions_markdown text,
    grading_rubric jsonb,
    auto_test_weight numeric,
    manual_weight numeric,
    passing_score numeric
)
language sql
stable
security definer
set search_path = ''
as $$
    select t.title, t.instructions_markdown, t.grading_rubric,
           t.auto_test_weight, t.manual_weight, t.passing_score
    from public.submission_snapshots s
    join public.class_course_offerings o on o.id = s.offering_id
    join public.tasks t on t.id = s.task_id and t.course_version_id = o.course_version_id
    where s.id = p_submission_id
      and private.is_active_teacher()
      and private.has_class_role(o.class_id, 'teacher'::public.app_role);
$$;

revoke all on function public.teacher_get_submission_task(uuid) from public, anon, authenticated;
grant execute on function public.teacher_get_submission_task(uuid) to authenticated;
