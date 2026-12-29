begin;
select plan(25);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
    ('00000000-0000-0000-0000-000000000601', 'authenticated', 'authenticated', 'run-student-a@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb),
    ('00000000-0000-0000-0000-000000000602', 'authenticated', 'authenticated', 'run-student-b@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb);

insert into public.profiles (user_id, username, display_name, role, must_change_password)
values
    ('00000000-0000-0000-0000-000000000601', 'run-student-a', 'Run Student A', 'student', false),
    ('00000000-0000-0000-0000-000000000602', 'run-student-b', 'Run Student B', 'student', false);

insert into public.subscriptions(owner_type, owner_id, plan_code) values
    ('account', '00000000-0000-0000-0000-000000000601', 'standard'),
    ('account', '00000000-0000-0000-0000-000000000602', 'standard');

insert into public.classes (id, name, timezone)
values ('10000000-0000-0000-0000-000000000601', 'Run Class', 'Asia/Shanghai');

insert into public.class_memberships (class_id, student_id)
values
    ('10000000-0000-0000-0000-000000000601', '00000000-0000-0000-0000-000000000601'),
    ('10000000-0000-0000-0000-000000000601', '00000000-0000-0000-0000-000000000602');

insert into public.courses (id, slug, title, status, owner_id)
values ('20000000-0000-0000-0000-000000000601', 'run-course', 'Run Course', 'published', '00000000-0000-0000-0000-000000000601');

insert into public.course_versions (id, course_id, version_number, status, title, created_by, published_at)
values ('30000000-0000-0000-0000-000000000601', '20000000-0000-0000-0000-000000000601', 1, 'published', 'Run Course v1', '00000000-0000-0000-0000-000000000601', now());

insert into public.class_course_offerings (id, class_id, course_version_id, name, timezone)
values ('40000000-0000-0000-0000-000000000601', '10000000-0000-0000-0000-000000000601', '30000000-0000-0000-0000-000000000601', 'Run Offering', 'Asia/Shanghai');

insert into public.tasks (id, course_version_id, slug, kind, title, required, position, environment_key, notebook_template, test_config)
values (
    '50000000-0000-0000-0000-000000000601', '30000000-0000-0000-0000-000000000601', 'run-task', 'notebook', 'Run Task', true, 1,
    'python-run-v1', '{"cells":[]}'::jsonb, '{"mode":"io","tests":[{"visibility":"public","points":100,"input":"","expectedOutput":"ok"}]}'::jsonb
);

insert into public.managed_environments (environment_key, display_name, category, python_version, image_digest, dependency_lock, status, created_by)
values ('python-run-v1', 'Run Python', 'python_basic', '3.12.1', 'sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', '', 'active', '00000000-0000-0000-0000-000000000601');

insert into public.execution_nodes (
    node_key, display_name, status, cpu_capacity, memory_capacity_mib, disk_capacity_mib, last_heartbeat_at,
    security_attested, seccomp_profile_digest, rootless_runtime, network_isolation_verified,
    read_only_root_verified, no_host_mounts_verified, resource_limits_verified, last_security_check_at
) values (
    'run-node', 'Run node', 'healthy', 4, 8192, 24576, now(), true,
    'sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    true, true, true, true, true, now()
);

-- Only the service role may touch the run queue.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000601', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select ok(not has_function_privilege('authenticated', 'public.server_request_notebook_run(uuid,uuid,uuid,uuid,jsonb,integer)', 'EXECUTE'), 'learners cannot enqueue runs directly');
select ok(not has_function_privilege('authenticated', 'public.executor_claim_next_run(text)', 'EXECUTE'), 'learners cannot claim runs');
select ok(not has_function_privilege('authenticated', 'public.executor_finish_run(text,uuid,public.run_status,jsonb)', 'EXECUTE'), 'learners cannot finish runs');

-- Enqueue through the service role.
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select lives_ok(
    $$select public.server_request_notebook_run('00000000-0000-0000-0000-000000000601', '40000000-0000-0000-0000-000000000601', '50000000-0000-0000-0000-000000000601', '70000000-0000-0000-0000-000000000601', '{"cells":[]}'::jsonb, null)$$,
    'server role can request a run'
);
select lives_ok(
    $$select public.server_request_notebook_run('00000000-0000-0000-0000-000000000601', '40000000-0000-0000-0000-000000000601', '50000000-0000-0000-0000-000000000601', '70000000-0000-0000-0000-000000000601', '{"cells":[]}'::jsonb, null)$$,
    'requesting the same idempotency key again is accepted'
);
select is(
    (select count(*)::int from public.execution_runs where student_id = '00000000-0000-0000-0000-000000000601'),
    1, 'idempotency key does not create a second run'
);
select lives_ok(
    $$select public.server_request_notebook_run('00000000-0000-0000-0000-000000000601', '40000000-0000-0000-0000-000000000601', '50000000-0000-0000-0000-000000000601', '70000000-0000-0000-0000-000000000602', '{"cells":[]}'::jsonb, 0)$$,
    'a second in-flight run is allowed'
);
select throws_ok(
    $$select public.server_request_notebook_run('00000000-0000-0000-0000-000000000601', '40000000-0000-0000-0000-000000000601', '50000000-0000-0000-0000-000000000601', '70000000-0000-0000-0000-000000000603', '{"cells":[]}'::jsonb, null)$$,
    '55000', null, 'a third in-flight run is refused'
);
select throws_ok(
    $$select public.server_request_notebook_run('00000000-0000-0000-0000-000000000601', '40000000-0000-0000-0000-000000000601', '50000000-0000-0000-0000-000000000601', '70000000-0000-0000-0000-000000000604', jsonb_build_object('blob', repeat('x', 10485760)), null)$$,
    '22023', null, 'oversized run documents are rejected'
);
select lives_ok(
    $$select public.server_request_notebook_run('00000000-0000-0000-0000-000000000602', '40000000-0000-0000-0000-000000000601', '50000000-0000-0000-0000-000000000601', '70000000-0000-0000-0000-000000000605', '{"cells":[]}'::jsonb, null)$$,
    'another enrolled student can request a run'
);

-- Learners only see their own runs.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000601', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select is((select count(*)::int from public.execution_runs), 2, 'learner sees only their own runs');
select throws_ok(
    $$insert into public.execution_runs (student_id, offering_id, task_id, environment_key, idempotency_key, document)
      values ('00000000-0000-0000-0000-000000000601', '40000000-0000-0000-0000-000000000601', '50000000-0000-0000-0000-000000000601', 'python-run-v1', '70000000-0000-0000-0000-000000000699', '{"cells":[]}'::jsonb)$$,
    '42501', null, 'learners cannot insert runs through the Data API'
);

-- Claiming requires an attested node and respects the shared ceiling.
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
update public.execution_nodes set security_attested = false where node_key = 'run-node';
select throws_ok(
    $$select * from public.executor_claim_next_run('run-node')$$,
    '55000', null, 'claim fails closed without an attested node'
);
update public.execution_nodes set security_attested = true where node_key = 'run-node';
update public.runtime_settings set setting_value = '{"value":1}'::jsonb where setting_key = 'execution.concurrent_job_limit';
create temporary table claimed_runs (run_id uuid, student_id uuid, document jsonb, cell_index integer, environment_image_digest text);
grant select, insert on pg_temp.claimed_runs to service_role;
select lives_ok(
    $$insert into pg_temp.claimed_runs select run_id, student_id, document, cell_index, environment_image_digest from public.executor_claim_next_run('run-node')$$,
    'worker leases the oldest queued run'
);
select is((select status::text from public.execution_runs where id = (select run_id from pg_temp.claimed_runs limit 1)), 'running', 'leased run is marked running');
select is((select active_runs from public.execution_nodes where node_key = 'run-node'), 1, 'node reserves one run slot');
select is((select count(*)::int from public.executor_claim_next_run('run-node')), 0, 'the shared ceiling blocks a second concurrent job');

-- Result validation and completion.
select throws_ok(
    $$select public.executor_finish_run('run-node', (select run_id from pg_temp.claimed_runs limit 1), 'completed', '{"outputs":[{"index":0,"stdout":"x","stderr":"y","failed":false,"extra":1}]}'::jsonb)$$,
    '22023', null, 'run results reject unexpected fields'
);
select throws_ok(
    $$select public.executor_finish_run('run-node', (select run_id from pg_temp.claimed_runs limit 1), 'timeout', '{"reason":"anything"}'::jsonb)$$,
    '22023', null, 'run failures accept only fixed reason codes'
);
select throws_ok(
    $$select public.executor_finish_run('run-node', (select run_id from pg_temp.claimed_runs limit 1), 'completed', jsonb_build_object('outputs', jsonb_build_array(jsonb_build_object('index', 0, 'stdout', repeat('x', 40000), 'stderr', '', 'failed', false))))$$,
    '22023', null, 'run output above the public limit is rejected'
);
select lives_ok(
    $$select public.executor_finish_run('run-node', (select run_id from pg_temp.claimed_runs limit 1), 'completed', '{"outputs":[{"index":0,"stdout":"ok","stderr":"","failed":false}]}'::jsonb)$$,
    'worker records a completed run'
);
select is((select status::text from public.execution_runs where id = (select run_id from pg_temp.claimed_runs limit 1)), 'completed', 'completed run keeps its result');
select is((select active_runs from public.execution_nodes where node_key = 'run-node'), 0, 'finishing a run releases the node slot');

-- Expired leases are reclaimed by the next claim.
insert into public.execution_runs (student_id, offering_id, task_id, environment_key, idempotency_key, document, status, worker_node_key, started_at, lease_expires_at)
values ('00000000-0000-0000-0000-000000000602', '40000000-0000-0000-0000-000000000601', '50000000-0000-0000-0000-000000000601', 'python-run-v1', '70000000-0000-0000-0000-000000000606', '{"cells":[]}'::jsonb, 'running', 'run-node', now(), now() - interval '1 minute');
update public.execution_nodes set active_runs = 1, cpu_used = 0.25, memory_used_mib = 256 where node_key = 'run-node';
select is((select count(*)::int from public.executor_claim_next_run('run-node')), 1, 'expired leases free their slot for the next run');
select is(
    (select status::text from public.execution_runs where idempotency_key = '70000000-0000-0000-0000-000000000606'),
    'system_failure', 'expired lease becomes a platform failure'
);
update public.runtime_settings set setting_value = '{"value":8}'::jsonb where setting_key = 'execution.concurrent_job_limit';

select * from finish();
rollback;
