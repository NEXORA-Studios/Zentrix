begin;
select plan(62);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
    ('00000000-0000-0000-0000-000000000501', 'authenticated', 'authenticated', 'queue-admin@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb),
    ('00000000-0000-0000-0000-000000000502', 'authenticated', 'authenticated', 'queue-student-a@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb),
    ('00000000-0000-0000-0000-000000000503', 'authenticated', 'authenticated', 'queue-student-b@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb),
    ('00000000-0000-0000-0000-000000000504', 'authenticated', 'authenticated', 'queue-student-c@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb),
    ('00000000-0000-0000-0000-000000000505', 'authenticated', 'authenticated', 'queue-student-d@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb),
    ('00000000-0000-0000-0000-000000000506', 'authenticated', 'authenticated', 'queue-student-e@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb),
    ('00000000-0000-0000-0000-000000000507', 'authenticated', 'authenticated', 'queue-student-f@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb),
    ('00000000-0000-0000-0000-000000000508', 'authenticated', 'authenticated', 'queue-student-g@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb);
insert into public.profiles (user_id, username, display_name, role, must_change_password)
values
    ('00000000-0000-0000-0000-000000000501', 'queue-admin', 'Queue Admin', 'console', false),
    ('00000000-0000-0000-0000-000000000502', 'queue-student-a', 'Queue Student A', 'student', false),
    ('00000000-0000-0000-0000-000000000503', 'queue-student-b', 'Queue Student B', 'student', false),
    ('00000000-0000-0000-0000-000000000504', 'queue-student-c', 'Queue Student C', 'student', false),
    ('00000000-0000-0000-0000-000000000505', 'queue-student-d', 'Queue Student D', 'student', false),
    ('00000000-0000-0000-0000-000000000506', 'queue-student-e', 'Queue Student E', 'student', false),
    ('00000000-0000-0000-0000-000000000507', 'queue-student-f', 'Queue Student F', 'student', false),
    ('00000000-0000-0000-0000-000000000508', 'queue-student-g', 'Queue Student G', 'student', false);
insert into public.subscriptions(owner_type, owner_id, plan_code)
values ('account', '00000000-0000-0000-0000-000000000508', 'standard');

insert into public.classes (id, name, timezone)
values ('10000000-0000-0000-0000-000000000501', 'Queue Class', 'Asia/Shanghai');
insert into public.class_memberships (class_id, student_id)
values
    ('10000000-0000-0000-0000-000000000501', '00000000-0000-0000-0000-000000000502'),
    ('10000000-0000-0000-0000-000000000501', '00000000-0000-0000-0000-000000000503'),
    ('10000000-0000-0000-0000-000000000501', '00000000-0000-0000-0000-000000000504'),
    ('10000000-0000-0000-0000-000000000501', '00000000-0000-0000-0000-000000000505'),
    ('10000000-0000-0000-0000-000000000501', '00000000-0000-0000-0000-000000000506'),
    ('10000000-0000-0000-0000-000000000501', '00000000-0000-0000-0000-000000000507'),
    ('10000000-0000-0000-0000-000000000501', '00000000-0000-0000-0000-000000000508');
insert into public.courses (id, slug, title, status, owner_id)
values ('20000000-0000-0000-0000-000000000501', 'queue-course', 'Queue Course', 'published', '00000000-0000-0000-0000-000000000501');
insert into public.course_versions (id, course_id, version_number, status, title, created_by, published_at)
values ('30000000-0000-0000-0000-000000000501', '20000000-0000-0000-0000-000000000501', 1, 'published', 'Queue Course v1', '00000000-0000-0000-0000-000000000501', now());
insert into public.class_course_offerings (id, class_id, course_version_id, name, timezone)
values ('40000000-0000-0000-0000-000000000501', '10000000-0000-0000-0000-000000000501', '30000000-0000-0000-0000-000000000501', 'Queue Offering', 'Asia/Shanghai');
insert into public.tasks (id, course_version_id, slug, kind, title, required, position, environment_key, notebook_template, test_config)
values (
    '50000000-0000-0000-0000-000000000501', '30000000-0000-0000-0000-000000000501', 'queue-task', 'notebook', 'Queue Task', true, 1,
    'python-queue-v1', '{"cells":[]}'::jsonb,
    '{"mode":"io","tests":[{"visibility":"public","points":50,"input":"","expectedOutput":"ok"},{"visibility":"hidden","points":50,"input":"secret","expectedOutput":"hidden"}]}'::jsonb
);
insert into public.managed_environments (environment_key, display_name, category, python_version, image_digest, dependency_lock, status, created_by)
values ('python-queue-v1', 'Queue Python', 'python_basic', '3.12.1', 'sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', '', 'active', '00000000-0000-0000-0000-000000000501');
insert into public.submission_snapshots (id, student_id, offering_id, task_id, idempotency_key, document_snapshot, environment_key)
values
    ('60000000-0000-0000-0000-000000000501', '00000000-0000-0000-0000-000000000502', '40000000-0000-0000-0000-000000000501', '50000000-0000-0000-0000-000000000501', '70000000-0000-0000-0000-000000000501', '{"cells":[]}'::jsonb, 'python-queue-v1'),
    ('60000000-0000-0000-0000-000000000502', '00000000-0000-0000-0000-000000000503', '40000000-0000-0000-0000-000000000501', '50000000-0000-0000-0000-000000000501', '70000000-0000-0000-0000-000000000502', '{"cells":[]}'::jsonb, 'python-queue-v1'),
    ('60000000-0000-0000-0000-000000000503', '00000000-0000-0000-0000-000000000504', '40000000-0000-0000-0000-000000000501', '50000000-0000-0000-0000-000000000501', '70000000-0000-0000-0000-000000000503', '{"cells":[]}'::jsonb, 'python-queue-v1'),
    ('60000000-0000-0000-0000-000000000504', '00000000-0000-0000-0000-000000000505', '40000000-0000-0000-0000-000000000501', '50000000-0000-0000-0000-000000000501', '70000000-0000-0000-0000-000000000504', '{"cells":[]}'::jsonb, 'python-queue-v1'),
    ('60000000-0000-0000-0000-000000000505', '00000000-0000-0000-0000-000000000506', '40000000-0000-0000-0000-000000000501', '50000000-0000-0000-0000-000000000501', '70000000-0000-0000-0000-000000000505', '{"cells":[]}'::jsonb, 'python-queue-v1'),
    ('60000000-0000-0000-0000-000000000506', '00000000-0000-0000-0000-000000000507', '40000000-0000-0000-0000-000000000501', '50000000-0000-0000-0000-000000000501', '70000000-0000-0000-0000-000000000506', '{"cells":[]}'::jsonb, 'python-queue-v1');
insert into public.submission_snapshots (id, student_id, offering_id, task_id, idempotency_key, document_snapshot, environment_key, created_at)
values ('60000000-0000-0000-0000-000000000499', '00000000-0000-0000-0000-000000000508', '40000000-0000-0000-0000-000000000501', '50000000-0000-0000-0000-000000000501', '70000000-0000-0000-0000-000000000499', '{"cells":[]}'::jsonb, 'wrong-environment', now() - interval '1 day');

select ok(not has_function_privilege('authenticated', 'public.executor_claim_next_test(text)', 'EXECUTE'), 'authenticated users cannot claim hidden tests');
select ok(not has_function_privilege('authenticated', 'public.executor_heartbeat_node(text,text,numeric,integer,integer)', 'EXECUTE'), 'authenticated users cannot register execution nodes');
select ok(not has_function_privilege('authenticated', 'public.executor_test_lease_active(text,uuid)', 'EXECUTE'), 'authenticated users cannot inspect worker leases');
select ok(not has_function_privilege('authenticated', 'public.executor_finish_test(text,uuid,public.test_status,numeric,jsonb)', 'EXECUTE'), 'authenticated users cannot forge test results');
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select throws_ok(
    $$select * from public.executor_claim_next_test('missing-node')$$,
    '55000', null, 'claim fails closed without a verified execution node'
);
select lives_ok(
    $$select public.executor_heartbeat_node('worker-a', 'Worker A', 4, 8192, 24576)$$,
    'worker may register capacity and heartbeat through service-only RPC'
);
select is((select security_attested from public.execution_nodes where node_key = 'worker-a'), false, 'heartbeat registration never sets the security attestation');
update public.execution_nodes set status = 'offline' where node_key = 'worker-a';
select lives_ok(
    $$select public.executor_heartbeat_node('worker-a', 'Worker A', 4, 8192, 24576)$$,
    'heartbeat refresh is accepted while an operator has disabled the node'
);
select is((select status from public.execution_nodes where node_key = 'worker-a'), 'offline', 'heartbeat does not override an operator offline state');
update public.execution_nodes set status = 'healthy' where node_key = 'worker-a';
select throws_ok(
    $$select * from public.executor_claim_next_test('worker-a')$$,
    '55000', null, 'healthy status is insufficient without a security attestation'
);
update public.execution_nodes
set security_attested = true,
    seccomp_profile_digest = 'sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    apparmor_profile_digest = 'sha256:cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',
    apparmor_profile_name = 'zentrix-executor',
    rootless_runtime = true,
    network_isolation_verified = true,
    read_only_root_verified = true,
    no_host_mounts_verified = true,
    resource_limits_verified = true,
    last_security_check_at = now()
where node_key = 'worker-a';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000508', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select throws_ok(
    $$insert into public.submission_snapshots (student_id, offering_id, task_id, idempotency_key, document_snapshot, environment_key)
      values ('00000000-0000-0000-0000-000000000508', '40000000-0000-0000-0000-000000000501', '50000000-0000-0000-0000-000000000501', '70000000-0000-0000-0000-000000000507', '{"cells":[]}'::jsonb, 'python-queue-v1')$$,
    '42501', null, 'RLS blocks direct student submissions until hidden test isolation is attested'
);
set local role postgres;
select is(
    private.task_requires_hidden_isolation(
        '{"mode":"io","tests":[{"visibility":"hidden","points":10,"input":"","expectedOutput":""}]}'::jsonb
    ),
    false, 'hidden io cases do not need hidden pytest isolation'
);
select is(
    private.task_requires_hidden_isolation(
        '{"mode":"pytest","tests":[{"visibility":"hidden","points":10,"code":"def test_x(): pass"}]}'::jsonb
    ),
    true, 'hidden pytest cases still require isolation attestation'
);
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
update public.execution_nodes set hidden_test_isolation_verified = true where node_key = 'worker-a';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000508', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select throws_ok(
    $$insert into public.submission_snapshots (student_id, offering_id, task_id, idempotency_key, document_snapshot, environment_key)
      values ('00000000-0000-0000-0000-000000000508', '40000000-0000-0000-0000-000000000501', '50000000-0000-0000-0000-000000000501', '70000000-0000-0000-0000-000000000510', '{"cells":[]}'::jsonb, 'python-queue-v1')$$,
    '42501', null, 'direct snapshot INSERT remains unavailable even after node attestation'
);
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
update public.execution_nodes set last_security_check_at = now() + interval '1 hour' where node_key = 'worker-a';
select throws_ok(
    $$select * from public.executor_claim_next_test('worker-a')$$,
    '55000', null, 'future-dated security attestations are rejected'
);
update public.execution_nodes set last_security_check_at = now() where node_key = 'worker-a';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000508', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select throws_ok(
    $$insert into public.submission_snapshots (student_id, offering_id, task_id, idempotency_key, document_snapshot, environment_key)
      values ('00000000-0000-0000-0000-000000000508', '40000000-0000-0000-0000-000000000501', '50000000-0000-0000-0000-000000000501', '70000000-0000-0000-0000-000000000508', '{"cells":[]}'::jsonb, 'unapproved-environment')$$,
    '42501', null, 'RLS rejects environment keys not assigned to the task'
);
select throws_ok(
    $$insert into public.submission_snapshots (student_id, offering_id, task_id, idempotency_key, document_snapshot, environment_key)
      values ('00000000-0000-0000-0000-000000000508', '40000000-0000-0000-0000-000000000501', '50000000-0000-0000-0000-000000000501', '70000000-0000-0000-0000-000000000509', jsonb_build_object('blob', repeat('x', 10485760)), 'python-queue-v1')$$,
    '42501', null, 'RLS rejects oversized snapshots from direct Data API writes'
);
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select lives_ok(
    $$update public.class_course_offerings set status = 'disabled' where id = '40000000-0000-0000-0000-000000000501'$$,
    'administrator emergency disable stops new queue claims'
);
select is((select count(*)::int from public.executor_claim_next_test('worker-a')), 0, 'disabled class arrangement is not executed');
update public.class_course_offerings set status = 'active' where id = '40000000-0000-0000-0000-000000000501';
create temporary table claimed (test_run_id uuid, submission_id uuid, attempt integer, test_config jsonb, environment_category text, environment_image_digest text);
grant select, insert on pg_temp.claimed to service_role;
select lives_ok(
    $$insert into pg_temp.claimed select test_run_id, submission_id, attempt, test_config, environment_category, environment_image_digest from public.executor_claim_next_test('worker-a')$$,
    'service worker claims the oldest eligible submission'
);
select is((select submission_id from pg_temp.claimed limit 1), '60000000-0000-0000-0000-000000000501'::uuid, 'equal-timestamp submissions use stable FIFO tie-breaking');
delete from public.submission_snapshots where id = '60000000-0000-0000-0000-000000000499';
select is((select attempt from pg_temp.claimed limit 1), 1, 'first test attempt is numbered one');
select is((select environment_category from pg_temp.claimed limit 1), 'python_basic', 'claim uses the reviewed environment category');
select is((select environment_image_digest from pg_temp.claimed limit 1), 'sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'claim uses the pinned managed environment digest');
select ok((select test_config::text like '%hidden%' from pg_temp.claimed limit 1), 'hidden test configuration is available only to the worker channel');
select throws_ok(
    $$select public.executor_finish_test('worker-a', (select test_run_id from pg_temp.claimed limit 1), 'failed', 50, '{"hidden_test":"leak"}'::jsonb)$$,
    '22023', null, 'public result rejects hidden test fields'
);
select throws_ok(
    $$select public.executor_finish_test('worker-a', (select test_run_id from pg_temp.claimed limit 1), 'failed', 50, '{"public_tests":[{"name":"visible","passed":true,"output":"hidden source leak"}]}'::jsonb)$$,
    '22023', null, 'public result rejects arbitrary output fields'
);
select throws_ok(
    $$select public.executor_finish_test('worker-a', (select test_run_id from pg_temp.claimed limit 1), 'system_failure', null, '{"reason":"worker_restart"}'::jsonb)$$,
    '22023', null, 'platform results accept only fixed reason codes'
);
select is(
    public.executor_finish_test('worker-a', (select test_run_id from pg_temp.claimed limit 1), 'system_failure', null, '{"reason":"runner_process_failed"}'::jsonb)::text,
    'queued', 'platform failure requeues the same snapshot'
);
select is((select status::text from public.submission_snapshots where id = '60000000-0000-0000-0000-000000000501'), 'queued', 'retry does not create a second submission snapshot');
select lives_ok(
    $$insert into pg_temp.claimed select test_run_id, submission_id, attempt, test_config, environment_category, environment_image_digest from public.executor_claim_next_test('worker-a')$$,
    'worker can reclaim a platform-failed snapshot'
);
select is((select max(attempt) from pg_temp.claimed), 2, 'retry increments the test attempt');
select is(
    public.executor_finish_test('worker-a', (select test_run_id from pg_temp.claimed order by attempt desc limit 1), 'failed', 50, '{"public_tests":[{"name":"example","passed":true}]}'::jsonb)::text,
    'completed', 'learner test failures complete normally and remain scoreable'
);
select is((select status::text from public.submission_snapshots where id = '60000000-0000-0000-0000-000000000501'), 'completed', 'normal test results finalize the immutable snapshot');
select is((select active_tests from public.execution_nodes where node_key = 'worker-a'), 0, 'finished jobs release node concurrency slots');
select lives_ok(
    $$insert into pg_temp.claimed select test_run_id, submission_id, attempt, test_config, environment_category, environment_image_digest from public.executor_claim_next_test('worker-a')$$,
    'worker leases the next immutable submission after the first one completes'
);
select is(
    public.executor_finish_test('worker-a', (select test_run_id from pg_temp.claimed where submission_id = '60000000-0000-0000-0000-000000000502'), 'timeout', 0, '{"reason":"test_time_limit"}'::jsonb)::text,
    'completed', 'student timeout finalizes as a scoreable test result'
);
select is((select score::numeric from public.test_runs where submission_id = '60000000-0000-0000-0000-000000000502' and status = 'timeout'), 0.00::numeric, 'timeout records a zero auto-test score');
select is((select active_tests from public.execution_nodes where node_key = 'worker-a'), 0, 'timed-out jobs release node concurrency slots');
select lives_ok(
    $$insert into pg_temp.claimed select test_run_id, submission_id, attempt, test_config, environment_category, environment_image_digest from public.executor_claim_next_test('worker-a')$$,
    'worker leases a third in-flight submission for cancellation testing'
);
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000501', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select lives_ok(
    $$select public.admin_set_offering_status('40000000-0000-0000-0000-000000000501', 'disabled', 'Safety incident')$$,
    'admin emergency disable revokes active test leases'
);
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select is((select status::text from public.submission_snapshots where id = '60000000-0000-0000-0000-000000000503'), 'queued', 'emergency-disabled snapshot is requeued for a post-restore attempt');
select is((select status::text from public.test_runs where submission_id = '60000000-0000-0000-0000-000000000503'), 'system_failure', 'emergency disable revokes the running test lease');
select is((select active_tests from public.execution_nodes where node_key = 'worker-a'), 0, 'emergency disable releases reserved test capacity');
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select is(
    public.executor_test_lease_active('worker-a', (select test_run_id from pg_temp.claimed where submission_id = '60000000-0000-0000-0000-000000000503')),
    false, 'worker lease check detects emergency revocation'
);
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000501', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select lives_ok(
    $$select public.admin_set_offering_status('40000000-0000-0000-0000-000000000501', 'active', 'Safety review completed')$$,
    'admin can restore arrangement after the safety review'
);
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select lives_ok(
    $test$do $claims$
    begin
        for i in 1..3 loop
            insert into pg_temp.claimed select test_run_id, submission_id, attempt, test_config, environment_category, environment_image_digest from public.executor_claim_next_test('worker-a');
        end loop;
    end;
    $claims$$test$,
    'the queue leases three additional jobs'
);
select is((select active_tests from public.execution_nodes where node_key = 'worker-a'), 3, 'node usage reserves all three test slots');
select is((select count(*)::int from public.executor_claim_next_test('worker-a')), 0, 'a fourth concurrent test is not leased');
select lives_ok(
    $$select public.server_submit_notebook_snapshot('00000000-0000-0000-0000-000000000508', '40000000-0000-0000-0000-000000000501', '50000000-0000-0000-0000-000000000501', '70000000-0000-0000-0000-000000000511', '{"cells":[]}'::jsonb)$$,
    'service-side submission RPC accepts an authorized safe snapshot when the node is attested'
);
select is((select environment_key from public.submission_snapshots where student_id = '00000000-0000-0000-0000-000000000508'), 'python-queue-v1', 'service RPC pins the environment from the task record');
select throws_ok(
    $$select public.server_submit_notebook_snapshot('00000000-0000-0000-0000-000000000508', '40000000-0000-0000-0000-000000000501', '50000000-0000-0000-0000-000000000501', '70000000-0000-0000-0000-000000000512', jsonb_build_object('payload', repeat('x', 10485760)))$$,
    '22023', null, 'service submission RPC rejects oversized notebook snapshots'
);


-- Attestation RPC: only complete, measured check sets are accepted.
select throws_ok(
    $$select public.executor_attest_node('worker-a', 'sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
        '{"rootless_runtime":true,"network_isolation":true,"read_only_root":true,"no_host_mounts":true}'::jsonb)$$,
    '22023', null, 'attestation requires every isolation check'
);
select throws_ok(
    $$select public.executor_attest_node('worker-a', 'sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
        '{"rootless_runtime":true,"network_isolation":true,"read_only_root":true,"no_host_mounts":true,"resource_limits":true,"seccomp_enforced":true,"cpu_quota_enforced":true,"extra":true}'::jsonb)$$,
    '22023', null, 'attestation rejects unknown checks'
);
update public.execution_nodes set hidden_test_isolation_verified = false where node_key = 'worker-a';
select lives_ok(
    $$select public.executor_attest_node('worker-a', 'sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
        '{"rootless_runtime":true,"network_isolation":true,"read_only_root":true,"no_host_mounts":true,"resource_limits":true,"seccomp_enforced":true,"cpu_quota_enforced":false}'::jsonb)$$,
    'attestation accepts a complete measured check set'
);
select ok(
    (select security_attested and rootless_runtime and network_isolation_verified
        from public.execution_nodes where node_key = 'worker-a'),
    'attestation records the verified isolation flags'
);
select is(
    (select hidden_test_isolation_verified from public.execution_nodes where node_key = 'worker-a'),
    false, 'attestation never grants hidden-test isolation by itself'
);

select is(
    (select cpu_quota_enforced from public.execution_nodes where node_key = 'worker-a'),
    false, 'attestation records a host without working CPU quotas'
);
select throws_ok(
    $$select public.executor_attest_node('worker-a', 'sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
        '{"rootless_runtime":true,"network_isolation":true,"read_only_root":true,"no_host_mounts":true,"resource_limits":true,"seccomp_enforced":true}'::jsonb)$$,
    '22023', null, 'attestation must report CPU quota support explicitly'
);

-- Shared admission: the configured ceiling bounds running jobs.
select lives_ok(
    $test$do $release$
    declare v_id uuid;
    begin
        for v_id in select id from public.test_runs where status = 'running'::public.test_status loop
            perform public.executor_finish_test('worker-a', v_id, 'system_failure', null, '{"reason":"worker_shutdown"}'::jsonb);
        end loop;
    end;
    $release$$test$,
    'running jobs are released before the admission test'
);
update public.runtime_settings set setting_value = '{"value":1}'::jsonb where setting_key = 'execution.concurrent_job_limit';
select is(
    (select count(*)::int from public.executor_claim_next_test('worker-a')),
    1, 'the configured job ceiling admits one job'
);
select is(
    (select count(*)::int from public.executor_claim_next_test('worker-a')),
    0, 'the configured job ceiling blocks a second concurrent job'
);
update public.runtime_settings set setting_value = '{"value":8}'::jsonb where setting_key = 'execution.concurrent_job_limit';

select * from finish();
rollback;
