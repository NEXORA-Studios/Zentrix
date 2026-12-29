begin;
select plan(30);

-- Fixtures: one offering with a programming check and an objective-only check.
insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
    ('00000000-0000-0000-0000-000000000701', 'authenticated', 'authenticated', 'check-student-a@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb),
    ('00000000-0000-0000-0000-000000000702', 'authenticated', 'authenticated', 'check-student-b@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb);

insert into public.profiles (user_id, username, display_name, role, must_change_password)
values
    ('00000000-0000-0000-0000-000000000701', 'check-student-a', 'Check Student A', 'student', false),
    ('00000000-0000-0000-0000-000000000702', 'check-student-b', 'Check Student B', 'student', false);

insert into public.subscriptions(owner_type, owner_id, plan_code)
values ('account', '00000000-0000-0000-0000-000000000701', 'standard');

insert into public.classes (id, name, timezone)
values ('10000000-0000-0000-0000-000000000701', 'Check Class', 'Asia/Shanghai');

insert into public.class_memberships (class_id, student_id)
values
    ('10000000-0000-0000-0000-000000000701', '00000000-0000-0000-0000-000000000701'),
    ('10000000-0000-0000-0000-000000000701', '00000000-0000-0000-0000-000000000702');

insert into public.courses (id, slug, title, status, owner_id)
values ('20000000-0000-0000-0000-000000000701', 'check-course', 'Check Course', 'published', '00000000-0000-0000-0000-000000000701');

insert into public.course_versions (id, course_id, version_number, status, title, created_by, published_at)
values ('30000000-0000-0000-0000-000000000701', '20000000-0000-0000-0000-000000000701', 1, 'published', 'Check Course v1', '00000000-0000-0000-0000-000000000701', now());

insert into public.class_course_offerings (id, class_id, course_version_id, name, timezone)
values ('40000000-0000-0000-0000-000000000701', '10000000-0000-0000-0000-000000000701', '30000000-0000-0000-0000-000000000701', 'Check Offering', 'Asia/Shanghai');

insert into public.lessons (id, course_version_id, slug, title, content_markdown, position, required)
values
    ('50000000-0000-0000-0000-000000000701', '30000000-0000-0000-0000-000000000701', 'python-lesson', 'Python Lesson', '', 1, true),
    ('50000000-0000-0000-0000-000000000702', '30000000-0000-0000-0000-000000000701', 'objective-lesson', 'Objective Lesson', '', 2, true);

insert into public.lesson_checks (id, lesson_id, title, passing_score)
values
    ('60000000-0000-0000-0000-000000000701', '50000000-0000-0000-0000-000000000701', 'Python Check', 60),
    ('60000000-0000-0000-0000-000000000702', '50000000-0000-0000-0000-000000000702', 'Objective Check', 60);

insert into public.assessment_questions (id, check_id, kind, prompt_markdown, options, points, position, correct_answer, test_config)
values
    (
        '80000000-0000-0000-0000-000000000701', '60000000-0000-0000-0000-000000000701', 'single_choice',
        'Pick A', '[{"id":"a","label":"A"},{"id":"b","label":"B"}]'::jsonb, 10, 1, '"a"'::jsonb, null
    ),
    (
        '80000000-0000-0000-0000-000000000702', '60000000-0000-0000-0000-000000000701', 'python',
        'Print one', '[]'::jsonb, 10, 2, null,
        '{"mode":"io","tests":[{"visibility":"public","points":1,"input":"","expectedOutput":"1"}]}'::jsonb
    ),
    (
        '80000000-0000-0000-0000-000000000703', '60000000-0000-0000-0000-000000000702', 'single_choice',
        'Yes?', '[{"id":"yes","label":"Yes"},{"id":"no","label":"No"}]'::jsonb, 10, 1, '"yes"'::jsonb, null
    );

insert into public.tasks (id, course_version_id, slug, kind, title, required, position, environment_key, notebook_template, test_config)
values (
    '90000000-0000-0000-0000-000000000701', '30000000-0000-0000-0000-000000000701', 'check-task', 'notebook', 'Check Task', false, 1,
    'python-check-v1', '{"cells":[]}'::jsonb, '{"mode":"io","tests":[]}'::jsonb
);

insert into public.managed_environments (environment_key, display_name, category, python_version, image_digest, dependency_lock, status, created_by)
values ('python-check-v1', 'Check Python', 'python_basic', '3.12.1', 'sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', '', 'active', '00000000-0000-0000-0000-000000000701');

insert into public.execution_nodes (
    node_key, display_name, status, cpu_capacity, memory_capacity_mib, disk_capacity_mib, last_heartbeat_at,
    security_attested, seccomp_profile_digest, rootless_runtime, network_isolation_verified,
    read_only_root_verified, no_host_mounts_verified, resource_limits_verified, last_security_check_at
) values (
    'check-node', 'Check node', 'healthy', 4, 8192, 24576, now(), true,
    'sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    true, true, true, true, true, now()
);

-- Only the service role may enqueue, claim or finish programming checks.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000701', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select ok(
    not has_function_privilege('authenticated', 'public.server_request_lesson_check_run(uuid,uuid,uuid,uuid,jsonb)', 'EXECUTE'),
    'learners cannot enqueue check runs directly'
);
select ok(
    not has_function_privilege('authenticated', 'public.executor_claim_next_check(text)', 'EXECUTE'),
    'learners cannot claim check runs'
);
select ok(
    not has_function_privilege('authenticated', 'public.executor_finish_check(text,uuid,public.run_status,jsonb)', 'EXECUTE'),
    'learners cannot finish check runs'
);
select ok(
    has_function_privilege('authenticated', 'public.submit_lesson_check(uuid,uuid,jsonb,uuid)', 'EXECUTE'),
    'learners may submit answered checks'
);

-- Enqueue through the service role.
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select throws_ok(
    $$select public.server_request_lesson_check_run('00000000-0000-0000-0000-000000000701', '40000000-0000-0000-0000-000000000701', '60000000-0000-0000-0000-000000000701', '70000000-0000-0000-0000-000000000701', '{"80000000-0000-0000-0000-000000000701":"a"}'::jsonb)$$,
    '22023', null, 'programming answers must match the python questions'
);
select lives_ok(
    $$select public.server_request_lesson_check_run('00000000-0000-0000-0000-000000000701', '40000000-0000-0000-0000-000000000701', '60000000-0000-0000-0000-000000000701', '70000000-0000-0000-0000-000000000702', '{"80000000-0000-0000-0000-000000000702":"print(1)"}'::jsonb)$$,
    'server role can request a programming check run'
);
select lives_ok(
    $$select public.server_request_lesson_check_run('00000000-0000-0000-0000-000000000701', '40000000-0000-0000-0000-000000000701', '60000000-0000-0000-0000-000000000701', '70000000-0000-0000-0000-000000000702', '{"80000000-0000-0000-0000-000000000702":"print(1)"}'::jsonb)$$,
    'the same idempotency key is accepted'
);
set local role postgres;
select is(
    (select count(*)::int from public.lesson_check_runs where student_id = '00000000-0000-0000-0000-000000000701'),
    1, 'idempotency key does not create a second check run'
);
set local role service_role;
select lives_ok(
    $$select public.server_request_lesson_check_run('00000000-0000-0000-0000-000000000701', '40000000-0000-0000-0000-000000000701', '60000000-0000-0000-0000-000000000701', '70000000-0000-0000-0000-000000000703', '{"80000000-0000-0000-0000-000000000702":"print(1)"}'::jsonb)$$,
    'a second in-flight check run is allowed'
);
select throws_ok(
    $$select public.server_request_lesson_check_run('00000000-0000-0000-0000-000000000701', '40000000-0000-0000-0000-000000000701', '60000000-0000-0000-0000-000000000701', '70000000-0000-0000-0000-000000000704', '{"80000000-0000-0000-0000-000000000702":"print(1)"}'::jsonb)$$,
    '55000', null, 'a third in-flight check run is refused'
);

-- Learners only see their own check runs.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000701', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select is((select count(*)::int from public.lesson_check_runs), 2, 'learner sees only their own check runs');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000702', true);
select is((select count(*)::int from public.lesson_check_runs), 0, 'other learners see no check runs');

-- Claiming requires an attested node.
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
update public.execution_nodes set security_attested = false where node_key = 'check-node';
select throws_ok(
    $$select * from public.executor_claim_next_check('check-node')$$,
    '55000', null, 'claim fails closed without an attested node'
);
update public.execution_nodes set security_attested = true where node_key = 'check-node';
create temporary table claimed_checks (check_run_id uuid, answers jsonb, questions jsonb, environment_image_digest text);
grant select, insert on pg_temp.claimed_checks to service_role;
grant select on pg_temp.claimed_checks to authenticated;
select lives_ok(
    $$insert into pg_temp.claimed_checks select check_run_id, answers, questions, environment_image_digest from public.executor_claim_next_check('check-node')$$,
    'worker leases the queued check run'
);
set local role postgres;
select is(
    (select status::text from public.lesson_check_runs where id = (select check_run_id from pg_temp.claimed_checks limit 1)),
    'running', 'leased check run is marked running'
);
set local role service_role;
select is(
    (select active_tests from public.execution_nodes where node_key = 'check-node'),
    1, 'node reserves one test slot for the check'
);

-- Result validation and completion.
select throws_ok(
    $$select public.executor_finish_check('check-node', (select check_run_id from pg_temp.claimed_checks limit 1), 'completed', '{"questions":{}}'::jsonb)$$,
    '22023', null, 'completion must score every python question'
);
select lives_ok(
    $$select public.executor_finish_check('check-node', (select check_run_id from pg_temp.claimed_checks limit 1), 'completed', '{"questions":{"80000000-0000-0000-0000-000000000702":{"score":100,"public_tests":[{"name":"Test 1","passed":true}]}}}'::jsonb)$$,
    'worker records a completed check run'
);
set local role postgres;
select is(
    (select status::text from public.lesson_check_runs where id = (select check_run_id from pg_temp.claimed_checks limit 1)),
    'completed', 'completed check run keeps its result'
);
set local role service_role;
select is(
    (select active_tests from public.execution_nodes where node_key = 'check-node'),
    0, 'finishing a check releases the node slot'
);

-- Submission must reuse the graded code and then scores both question types.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000701', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select throws_ok(
    format(
        $$select public.submit_lesson_check('60000000-0000-0000-0000-000000000701', '40000000-0000-0000-0000-000000000701', %L::jsonb, %L::uuid)$$,
        '{"80000000-0000-0000-0000-000000000701":"a","80000000-0000-0000-0000-000000000702":"print(2)"}',
        (select check_run_id from pg_temp.claimed_checks limit 1)
    ),
    '22023', null, 'submitted code must match the graded run'
);
select lives_ok(
    format(
        $$select public.submit_lesson_check('60000000-0000-0000-0000-000000000701', '40000000-0000-0000-0000-000000000701', %L::jsonb, %L::uuid)$$,
        '{"80000000-0000-0000-0000-000000000701":"a","80000000-0000-0000-0000-000000000702":"print(1)"}',
        (select check_run_id from pg_temp.claimed_checks limit 1)
    ),
    'learner submits objective and graded programming answers'
);
select is(
    (select (public.submit_lesson_check(
        '60000000-0000-0000-0000-000000000701', '40000000-0000-0000-0000-000000000701',
        '{"80000000-0000-0000-0000-000000000701":"a","80000000-0000-0000-0000-000000000702":"print(1)"}'::jsonb,
        (select check_run_id from pg_temp.claimed_checks limit 1)
    ) ->> 'score')::numeric),
    100::numeric, 'programming and objective scores combine to 100'
);
select is(
    (select (public.submit_lesson_check(
        '60000000-0000-0000-0000-000000000701', '40000000-0000-0000-0000-000000000701',
        '{"80000000-0000-0000-0000-000000000701":"a","80000000-0000-0000-0000-000000000702":"print(1)"}'::jsonb,
        (select check_run_id from pg_temp.claimed_checks limit 1)
    ) ->> 'passed')::boolean),
    true, 'passing score marks the check as passed'
);
select isnt(
    (select completed_at from public.learning_records
     where student_id = '00000000-0000-0000-0000-000000000701'
       and offering_id = '40000000-0000-0000-0000-000000000701'
       and lesson_id = '50000000-0000-0000-0000-000000000701'),
    null::timestamptz, 'passing a check completes the lesson'
);

-- Objective-only checks still submit without a run.
select lives_ok(
    $$select public.submit_lesson_check('60000000-0000-0000-0000-000000000702', '40000000-0000-0000-0000-000000000701', '{"80000000-0000-0000-0000-000000000703":"yes"}'::jsonb, null)$$,
    'objective-only checks do not require a check run'
);
select is(
    (select (public.submit_lesson_check(
        '60000000-0000-0000-0000-000000000702', '40000000-0000-0000-0000-000000000701',
        '{"80000000-0000-0000-0000-000000000703":"yes"}'::jsonb, null
    ) ->> 'score')::numeric),
    100::numeric, 'objective-only check scores normally'
);
select is(
    (select (public.submit_lesson_check(
        '60000000-0000-0000-0000-000000000702', '40000000-0000-0000-0000-000000000701',
        '{"80000000-0000-0000-0000-000000000703":"yes"}'::jsonb, null
    ) ->> 'passed')::boolean),
    true, 'objective-only check can pass'
);

-- Check both execution RPCs against the same organization class while an
-- unrelated personal trial exists. Keep the legacy fixture for the original flows.
reset role;
insert into public.organizations(id,name) values ('a0000000-0000-0000-0000-000000000701','Check organization');
insert into public.organization_members(organization_id,user_id) values
    ('a0000000-0000-0000-0000-000000000701','00000000-0000-0000-0000-000000000701');
insert into public.subscriptions(owner_type,owner_id,plan_code) values
    ('organization','a0000000-0000-0000-0000-000000000701','org_standard');
update public.subscriptions set status = 'trial', source = 'trial'
where owner_type = 'account' and owner_id = '00000000-0000-0000-0000-000000000701';
insert into public.subscription_members(subscription_id,user_id)
select id,owner_id from public.subscriptions where owner_type = 'account' and owner_id = '00000000-0000-0000-0000-000000000701';
insert into public.classes(id,name,timezone,workspace_type,organization_id) values
    ('10000000-0000-0000-0000-000000000703','Check organization class','UTC','organization','a0000000-0000-0000-0000-000000000701');
insert into public.class_memberships(class_id,student_id) values
    ('10000000-0000-0000-0000-000000000703','00000000-0000-0000-0000-000000000701');
insert into public.class_course_offerings(id,class_id,course_version_id,name,timezone) values
    ('40000000-0000-0000-0000-000000000703','10000000-0000-0000-0000-000000000703','30000000-0000-0000-0000-000000000701','Check organization course','UTC');
select set_config('request.jwt.claim.role','service_role',true);
select public.server_request_notebook_run(
    '00000000-0000-0000-0000-000000000701','40000000-0000-0000-0000-000000000703','90000000-0000-0000-0000-000000000701',
    'a0000000-0000-0000-0000-000000000702','{"cells":[]}',null);
select is((select r.max_runtime_seconds from public.execution_runs r
    where r.idempotency_key = 'a0000000-0000-0000-0000-000000000702'), 60,
    'organization Notebook run has the organization runtime limit');
select lives_ok($$select public.server_request_lesson_check_run(
    '00000000-0000-0000-0000-000000000701','40000000-0000-0000-0000-000000000703','60000000-0000-0000-0000-000000000701',
    'a0000000-0000-0000-0000-000000000703','{"80000000-0000-0000-0000-000000000702":"print(1)"}')$$,
    'organization check run is not restricted by an unrelated trial or Notebook');

select * from finish();
rollback;
