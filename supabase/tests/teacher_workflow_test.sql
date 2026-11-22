begin;
select plan(30);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
    ('00000000-0000-0000-0000-000000000201', 'authenticated', 'authenticated', 'teacher-a@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb),
    ('00000000-0000-0000-0000-000000000202', 'authenticated', 'authenticated', 'teacher-b@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb),
    ('00000000-0000-0000-0000-000000000203', 'authenticated', 'authenticated', 'student@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb);

insert into public.profiles (user_id, username, display_name, role, must_change_password)
values
    ('00000000-0000-0000-0000-000000000201', 'teacher-a', 'Teacher A', 'teacher', false),
    ('00000000-0000-0000-0000-000000000202', 'teacher-b', 'Teacher B', 'teacher', false),
    ('00000000-0000-0000-0000-000000000203', 'student', 'Student', 'student', false);

insert into public.classes (id, name, timezone)
values ('10000000-0000-0000-0000-000000000201', 'Teacher Class', 'Asia/Shanghai');
insert into public.class_teachers (class_id, teacher_id)
values ('10000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000201');
insert into public.class_memberships (class_id, student_id)
values ('10000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000203');

insert into public.courses (id, slug, title, status, owner_id)
values ('20000000-0000-0000-0000-000000000201', 'published-course', 'Published course', 'published', '00000000-0000-0000-0000-000000000201');
insert into public.course_editors (course_id, teacher_id, is_owner)
values ('20000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000201', true);
insert into public.course_versions (id, course_id, version_number, status, title, created_by, published_at)
values ('30000000-0000-0000-0000-000000000201', '20000000-0000-0000-0000-000000000201', 1, 'published', 'Published v1', '00000000-0000-0000-0000-000000000201', now());
insert into public.lessons (id, course_version_id, slug, title, content_markdown, position, required)
values ('35000000-0000-0000-0000-000000000201', '30000000-0000-0000-0000-000000000201', 'published-lesson', 'Published lesson', '# Published lesson', 1, true);
insert into public.lesson_checks (id, lesson_id, title, passing_score)
values ('36000000-0000-0000-0000-000000000201', '35000000-0000-0000-0000-000000000201', 'Published check', 100);
insert into public.assessment_questions (check_id, kind, prompt_markdown, options, points, position, correct_answer, test_config)
values ('36000000-0000-0000-0000-000000000201', 'python', 'Test a function', '[]'::jsonb, 100, 1, null,
    '{"mode":"pytest","tests":[{"visibility":"hidden","points":100,"code":"assert f(1)==1"}]}'::jsonb);
insert into public.tasks (id, course_version_id, slug, kind, title, position, environment_key, notebook_template)
values ('40000000-0000-0000-0000-000000000201', '30000000-0000-0000-0000-000000000201', 'grade-task', 'notebook', 'Grade task', 1, 'python-basic-pytest-v1', '{"cells": []}'::jsonb);
insert into public.class_course_offerings (id, class_id, course_version_id, name, timezone)
values ('50000000-0000-0000-0000-000000000201', '10000000-0000-0000-0000-000000000201', '30000000-0000-0000-0000-000000000201', 'Published offering', 'Asia/Shanghai');
insert into public.submission_snapshots (id, student_id, offering_id, task_id, idempotency_key, document_snapshot, environment_key, status)
values ('60000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000203', '50000000-0000-0000-0000-000000000201', '40000000-0000-0000-0000-000000000201', '70000000-0000-0000-0000-000000000201', '{"cells": []}'::jsonb, 'python-basic-pytest-v1', 'completed');
insert into public.test_runs (submission_id, attempt, status, score, completed_at)
values ('60000000-0000-0000-0000-000000000201', 1, 'passed', 80, now());

create temporary table created_course (course_id uuid);
create temporary table created_lesson (lesson_id uuid);
create temporary table python_lesson (lesson_id uuid);
create temporary table created_task (task_id uuid);
create temporary table cloned_version (version_id uuid);
grant select, insert on pg_temp.created_course, pg_temp.created_lesson, pg_temp.python_lesson, pg_temp.created_task, pg_temp.cloned_version to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000201', true);

select lives_ok(
    $$insert into pg_temp.created_course select public.teacher_create_course('draft-course', 'Draft course', 'Summary')$$,
    'assigned teacher can create an editable draft course'
);
select lives_ok(
    $$select public.teacher_save_course((select course_id from pg_temp.created_course), 'Draft course', 'draft-course', 'Summary', 'Draft v1', 'Description')$$,
    'course editor can save draft course information'
);
select lives_ok(
    $$insert into pg_temp.created_lesson select public.teacher_save_lesson((select id from public.course_versions where course_id = (select course_id from pg_temp.created_course)), null, 'intro', 'Introduction', '# Intro', 1, true, null)$$,
    'course editor can save lesson content in a draft version'
);
select lives_ok(
    $$select public.teacher_save_lesson_check((select id from public.course_versions where course_id = (select course_id from pg_temp.created_course)), (select lesson_id from pg_temp.created_lesson), 'Introduction check', 100, '[{"kind":"single_choice","prompt":"Choose A","options":[{"id":"a","label":"A"},{"id":"b","label":"B"}],"points":1,"correctAnswer":"a"}]'::jsonb)$$,
    'course editor can configure a scored objective check'
);
select lives_ok(
    $$insert into pg_temp.python_lesson select public.teacher_save_lesson((select id from public.course_versions where course_id = (select course_id from pg_temp.created_course)), null, 'python-check', 'Python check', '# Python check', 2, false, null)$$,
    'course editor can add an optional programming-check lesson'
);
select lives_ok(
    $$select public.teacher_save_lesson_check((select id from public.course_versions where course_id = (select course_id from pg_temp.created_course)), (select lesson_id from pg_temp.python_lesson), 'Python check', 100, '[{"kind":"python","prompt":"Implement add(a,b).","options":[],"points":100,"testConfig":{"mode":"pytest","tests":[{"visibility":"hidden","points":100,"code":"assert add(1, 2) == 3"}]}}]'::jsonb)$$,
    'course editor can configure hidden Python tests for a programming check'
);
select lives_ok(
    $$insert into pg_temp.created_task select public.teacher_save_task((select id from public.course_versions where course_id = (select course_id from pg_temp.created_course)), null, 'practice-one', 'Practice one', 'Write a function.', true, 1, 'python-basic-pytest-v1', '{"cells":[{"id":"answer","cell_type":"code","metadata":{"zentrix":{"editable":true}},"source":"","outputs":[]}]}'::jsonb, '{"mode":"io","tests":[{"visibility":"public","points":50,"input":"0","expectedOutput":"32"},{"visibility":"hidden","points":50,"input":"100","expectedOutput":"212"}]}'::jsonb, '{"criteria":[{"id":"correctness","label":"Correctness","max_score":70},{"id":"quality","label":"Code quality","max_score":30}]}'::jsonb, null, null, 50, 50, 60)$$,
    'course editor can configure a notebook practice with public and hidden tests'
);
select throws_ok(
    $$select test_config from public.tasks where id = (select task_id from pg_temp.created_task)$$,
    '42501', null, 'test configurations are not directly exposed through the Data API'
);
select throws_ok(
    $$select grading_rubric from public.tasks where id = (select task_id from pg_temp.created_task)$$,
    '42501', null, 'rubrics are not directly exposed through the Data API'
);
select is(
    (public.teacher_get_course_detail((select course_id from pg_temp.created_course)) #> '{tasks,0,test_config}') ? 'tests',
    true, 'authorized course editors can review their test configuration'
);
select lives_ok(
    $$select public.teacher_submit_course_for_review((select course_id from pg_temp.created_course))$$,
    'valid draft can be submitted for administrator review'
);
select is(
    (select status::text from public.courses where id = (select course_id from pg_temp.created_course)),
    'in_review', 'review submission transitions the course to in_review'
);
select throws_ok(
    $$select public.teacher_save_course((select course_id from pg_temp.created_course), 'Changed', 'draft-course', '', 'v1', '')$$,
    '55000', null, 'submitted course version is locked for edits'
);
select is(
    (select count(*)::int from public.course_review_events where course_id = (select course_id from pg_temp.created_course) and action = 'submitted'),
    1, 'course review submission is recorded'
);
select is(
    public.teacher_create_offering('10000000-0000-0000-0000-000000000201', '30000000-0000-0000-0000-000000000201', 'Class offering', 'Asia/Shanghai') is not null,
    true, 'assigned teacher can arrange a published course version for their class'
);
select lives_ok(
    $$insert into pg_temp.cloned_version select public.teacher_create_course_version('20000000-0000-0000-0000-000000000201', 'Published v2', 'Updated draft')$$,
    'course editor can create a new draft from a published course version'
);
select is(
    (public.teacher_get_course_detail('20000000-0000-0000-0000-000000000201') #>> '{version,version_number}')::integer,
    2, 'teacher detail opens the new draft version'
);
select is(
    (jsonb_array_length(public.teacher_get_course_detail('20000000-0000-0000-0000-000000000201') -> 'lessons') = 1
     and jsonb_array_length(public.teacher_get_course_detail('20000000-0000-0000-0000-000000000201') -> 'tasks') = 1
     and public.teacher_get_course_detail('20000000-0000-0000-0000-000000000201') #> '{lessons,0,check,questions,0,test_config}' is not null
     and public.teacher_get_course_detail('20000000-0000-0000-0000-000000000201') #> '{tasks,0,grading_rubric}' is not null),
    true, 'new version copies lessons, hidden tests, practice tasks, and grading rubric'
);
select lives_ok(
    $$select public.teacher_save_course_version((select version_id from pg_temp.cloned_version), 'Published v2', 'Edited revision')$$,
    'course editor can edit the new version independently'
);
select is(
    (select course_version_id from public.class_course_offerings where id = '50000000-0000-0000-0000-000000000201'),
    '30000000-0000-0000-0000-000000000201'::uuid, 'existing class offering remains pinned to its original version'
);
select is(
    (select total_score::numeric from public.teacher_grade_submission('60000000-0000-0000-0000-000000000201', '{"correctness":{"score":60,"comment":"Correct"},"quality":{"score":30,"comment":"Clean"}}'::jsonb, 90, 'Good work.', 'passed'::public.feedback_decision, 'Reviewed against rubric')),
    85.00::numeric, 'grade combines automated and teacher score using configured weights'
);
select is(
    (select count(*)::int from public.grade_feedback where submission_id = '60000000-0000-0000-0000-000000000201'),
    1, 'grading action appends feedback history'
);
select is(
    (select grading_rubric -> 'criteria' -> 0 ->> 'id' from public.teacher_get_submission_task('60000000-0000-0000-0000-000000000201')),
    'correctness', 'assigned teacher can read the rubric for the submitted task'
);
set local role postgres;
insert into public.tasks (id, course_version_id, slug, kind, title, position, environment_key, notebook_template, grading_rubric)
values (
    '40000000-0000-0000-0000-000000000202', '30000000-0000-0000-0000-000000000201', 'timeout-grade-task', 'notebook', 'Timeout grade task', 2,
    'python-basic-pytest-v1', '{"cells":[]}'::jsonb,
    '{"criteria":[{"id":"correctness","label":"Correctness","max_score":100}]}'::jsonb
);
insert into public.submission_snapshots (id, student_id, offering_id, task_id, idempotency_key, document_snapshot, environment_key, status)
values ('60000000-0000-0000-0000-000000000202', '00000000-0000-0000-0000-000000000203', '50000000-0000-0000-0000-000000000201', '40000000-0000-0000-0000-000000000202', '70000000-0000-0000-0000-000000000202', '{"cells":[]}'::jsonb, 'python-basic-pytest-v1', 'completed');
insert into public.test_runs (submission_id, attempt, status, score, completed_at)
values ('60000000-0000-0000-0000-000000000202', 1, 'timeout', 0, now());
set local role authenticated;
select lives_ok(
    $$select public.teacher_grade_submission('60000000-0000-0000-0000-000000000202', '{"correctness":{"score":50,"comment":"Rework after timeout"}}'::jsonb, 50, 'The run exceeded its time limit.', 'needs_revision'::public.feedback_decision, 'Execution timed out')$$,
    'teacher can grade an execution timeout as a learner result'
);
select is(
    (select score::numeric from public.grade_feedback where submission_id = '60000000-0000-0000-0000-000000000202'),
    25.00::numeric, 'timeout grading uses the zero automatic score'
);
set local role service_role;
select is(
    (select count(*)::int from public.audit_events where action in ('course_created', 'lesson_saved', 'lesson_check_saved', 'task_saved', 'course_submitted_for_review', 'course_assigned_to_class', 'submission_graded')) >= 8,
    true, 'teaching mutations create audit records'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000202', true);
select throws_ok(
    $$select public.teacher_save_course('20000000-0000-0000-0000-000000000201', 'Hacked', 'published-course', '', 'Published v1', '')$$,
    '42501', null, 'unassigned teacher cannot edit another course'
);
select throws_ok(
    $$select * from public.teacher_grade_submission('60000000-0000-0000-0000-000000000201', '{}'::jsonb, 80, 'Unauthorized', 'needs_revision'::public.feedback_decision, 'test')$$,
    '42501', null, 'teacher cannot grade a submission outside assigned classes'
);

select is(
    (select count(*)::int from public.teacher_get_submission_task('60000000-0000-0000-0000-000000000201')),
    0, 'unassigned teacher cannot read submission task metadata'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000203', true);
select is(
    (select count(*)::int from public.teacher_get_submission_task('60000000-0000-0000-0000-000000000201')),
    0, 'student cannot read teacher metadata even for their own submission'
);

select * from finish();
rollback;
