begin;
select plan(21);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
    ('00000000-0000-0000-0000-000000000101', 'authenticated', 'authenticated', 'student-a@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb),
    ('00000000-0000-0000-0000-000000000102', 'authenticated', 'authenticated', 'student-b@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb),
    ('00000000-0000-0000-0000-000000000103', 'authenticated', 'authenticated', 'teacher@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb);

insert into public.profiles (user_id, username, display_name, role, must_change_password)
values
    ('00000000-0000-0000-0000-000000000101', 'student-a', 'Student A', 'student', false),
    ('00000000-0000-0000-0000-000000000102', 'student-b', 'Student B', 'student', false),
    ('00000000-0000-0000-0000-000000000103', 'teacher', 'Teacher', 'teacher', false);

insert into public.subscriptions(owner_type, owner_id, plan_code)
values ('account', '00000000-0000-0000-0000-000000000101', 'standard');

insert into public.classes (id, name, timezone)
values
    ('10000000-0000-0000-0000-000000000101', 'Class A', 'Asia/Shanghai'),
    ('10000000-0000-0000-0000-000000000102', 'Class B', 'Asia/Shanghai');

insert into public.class_memberships (class_id, student_id)
values
    ('10000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000101'),
    ('10000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-000000000102');

insert into public.class_teachers (class_id, teacher_id)
values ('10000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000103');

insert into public.courses (id, slug, title, status, owner_id)
values
    ('20000000-0000-0000-0000-000000000101', 'course-a', 'Course A', 'published', '00000000-0000-0000-0000-000000000103'),
    ('20000000-0000-0000-0000-000000000102', 'course-b', 'Course B', 'published', '00000000-0000-0000-0000-000000000103');

insert into public.course_versions (id, course_id, version_number, status, title, created_by, published_at)
values
    ('30000000-0000-0000-0000-000000000101', '20000000-0000-0000-0000-000000000101', 1, 'published', 'Course A v1', '00000000-0000-0000-0000-000000000103', now()),
    ('30000000-0000-0000-0000-000000000102', '20000000-0000-0000-0000-000000000102', 1, 'published', 'Course B v1', '00000000-0000-0000-0000-000000000103', now());

insert into public.class_course_offerings (id, class_id, course_version_id, name, timezone)
values
    ('40000000-0000-0000-0000-000000000101', '10000000-0000-0000-0000-000000000101', '30000000-0000-0000-0000-000000000101', 'Offering A', 'Asia/Shanghai'),
    ('40000000-0000-0000-0000-000000000102', '10000000-0000-0000-0000-000000000102', '30000000-0000-0000-0000-000000000102', 'Offering B', 'Asia/Shanghai');

insert into public.lessons (id, course_version_id, slug, title, content_markdown, position)
values
    ('50000000-0000-0000-0000-000000000101', '30000000-0000-0000-0000-000000000101', 'lesson-a', 'Lesson A', '# A', 1),
    ('50000000-0000-0000-0000-000000000103', '30000000-0000-0000-0000-000000000101', 'lesson-c', 'Lesson C', '# C', 2),
    ('50000000-0000-0000-0000-000000000102', '30000000-0000-0000-0000-000000000102', 'lesson-b', 'Lesson B', '# B', 1);

insert into public.lesson_prerequisites (lesson_id, prerequisite_lesson_id)
values ('50000000-0000-0000-0000-000000000103', '50000000-0000-0000-0000-000000000101');

insert into public.lesson_checks (id, lesson_id, title, passing_score)
values ('60000000-0000-0000-0000-000000000101', '50000000-0000-0000-0000-000000000101', 'Check A', 100);

insert into public.assessment_questions (id, check_id, kind, prompt_markdown, options, points, position, correct_answer)
values ('70000000-0000-0000-0000-000000000101', '60000000-0000-0000-0000-000000000101', 'single_choice', 'Choose the correct answer', '[{"id":"a","label":"A"},{"id":"b","label":"B"}]'::jsonb, 1, 1, '"b"'::jsonb);

insert into public.tasks (id, course_version_id, slug, kind, title, required, position, environment_key, notebook_template)
values ('90000000-0000-0000-0000-000000000101', '30000000-0000-0000-0000-000000000101', 'project-a', 'notebook', 'Project A', true, 1, 'python-basic-pytest-v1', '{"cells": []}'::jsonb);
insert into public.managed_environments (environment_key, display_name, category, python_version, image_digest, dependency_lock, status, created_by)
values ('python-basic-pytest-v1', 'Python basic', 'python_basic', '3.12.1', 'sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', '', 'active', '00000000-0000-0000-0000-000000000103');
insert into public.execution_nodes (
    node_key, display_name, status, cpu_capacity, memory_capacity_mib, disk_capacity_mib,
    last_heartbeat_at, security_attested, seccomp_profile_digest, apparmor_profile_digest,
    apparmor_profile_name, rootless_runtime, network_isolation_verified, read_only_root_verified,
    no_host_mounts_verified, resource_limits_verified, hidden_test_isolation_verified, last_security_check_at
) values (
    'rls-test-node', 'RLS test node', 'healthy', 4, 8192, 24576, now(), true,
    'sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    'sha256:cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',
    'zentrix-executor', true, true, true, true, true, true, now()
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000101', true);

select is((select count(*)::int from public.classes), 1, 'student sees only their assigned class');
select throws_ok(
    $$select must_change_password from public.profiles where user_id = '00000000-0000-0000-0000-000000000101'$$,
    '42501', null, 'internal password state is not exposed by the profile table'
);
select is((select display_name from public.get_my_profile()), 'Student A', 'profile rpc returns the authenticated users own profile');
select is((select count(*)::int from public.lessons), 2, 'student sees lesson metadata in their offering');
select is((select count(*)::int from public.lessons where id = '50000000-0000-0000-0000-000000000102'), 0, 'student cannot read another class course');
select throws_ok(
    $$select correct_answer from public.assessment_questions where id = '70000000-0000-0000-0000-000000000101'$$,
    '42501', null, 'student cannot read answer keys'
);
select throws_ok(
    $$select content_markdown from public.lessons where id = '50000000-0000-0000-0000-000000000101'$$,
    '42501', null, 'student cannot read lesson content through the table API'
);
select throws_ok(
    $$select public.get_lesson_content('40000000-0000-0000-0000-000000000101', '50000000-0000-0000-0000-000000000103')$$,
    '42501', null, 'student cannot read a lesson before prerequisites are met'
);
select is(
    (public.submit_lesson_check(
        '60000000-0000-0000-0000-000000000101',
        '40000000-0000-0000-0000-000000000101',
        '{"70000000-0000-0000-0000-000000000101":"b"}'::jsonb
    ) ->> 'passed'),
    'true', 'correct answers are scored by the database function'
);
select is(public.get_lesson_content('40000000-0000-0000-0000-000000000101', '50000000-0000-0000-0000-000000000101'), '# A', 'student can read an open lesson through the guarded function');
select is(public.get_lesson_content('40000000-0000-0000-0000-000000000101', '50000000-0000-0000-0000-000000000103'), '# C', 'passed prerequisite unlocks lesson content');
select is((select count(*)::int from public.lesson_check_attempts), 1, 'student can read their own check attempt');
select lives_ok(
    $$insert into public.notebook_workspaces (student_id, offering_id, task_id, document, revision)
      values ('00000000-0000-0000-0000-000000000101', '40000000-0000-0000-0000-000000000101', '90000000-0000-0000-0000-000000000101', '{"cells": []}'::jsonb, 1)$$,
    'student can create a workspace for an open notebook task'
);
select is((select count(*)::int from public.notebook_workspaces), 1, 'student can read their own workspace');
select throws_ok(
    $$update public.notebook_workspaces set document = jsonb_build_object('payload', repeat('x', 10485760)) where student_id = '00000000-0000-0000-0000-000000000101'$$,
    '23514', null, 'database rejects notebook drafts over the storage limit'
);
select throws_ok(
    $$insert into public.submission_snapshots (student_id, offering_id, task_id, idempotency_key, document_snapshot, environment_key)
      values ('00000000-0000-0000-0000-000000000101', '40000000-0000-0000-0000-000000000101', '90000000-0000-0000-0000-000000000101', 'a0000000-0000-0000-0000-000000000101', '{"cells": []}'::jsonb, 'python-basic-pytest-v1')$$,
    '42501', null, 'student cannot insert submission snapshots through the Data API'
);
select is((select count(*)::int from public.submission_snapshots), 0, 'browser direct submission was rejected');
select throws_ok(
    $$select public.server_submit_notebook_snapshot('00000000-0000-0000-0000-000000000101', '40000000-0000-0000-0000-000000000101', '90000000-0000-0000-0000-000000000101', 'a0000000-0000-0000-0000-000000000102', '{"cells":[]}'::jsonb)$$,
    '42501', null, 'authenticated students cannot call the service-only submission RPC'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000102', true);
select is((select count(*)::int from public.lessons), 1, 'second student sees only their assigned lesson');
select is((select count(*)::int from public.lesson_check_attempts), 0, 'second student cannot read another student attempt');
select throws_ok(
    $$insert into public.lesson_check_attempts (student_id, offering_id, check_id, answers, score, passed)
      values ('00000000-0000-0000-0000-000000000102', '40000000-0000-0000-0000-000000000102', '60000000-0000-0000-0000-000000000101', '{}'::jsonb, 100, true)$$,
    '42501', null, 'student cannot forge check results'
);

select * from finish();
rollback;
