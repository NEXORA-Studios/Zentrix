begin;
select plan(11);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values ('00000000-0000-0000-0000-000000000701', 'authenticated', 'authenticated', 'pytest-student@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb);

insert into public.profiles (user_id, username, display_name, role, must_change_password)
values ('00000000-0000-0000-0000-000000000701', 'pytest-student', 'Pytest Student', 'student', false);

insert into public.subscriptions(owner_type, owner_id, plan_code)
values ('account', '00000000-0000-0000-0000-000000000701', 'standard');

insert into public.classes (id, name, timezone) values ('10000000-0000-0000-0000-000000000701', 'Pytest Class', 'Asia/Shanghai');
insert into public.class_memberships (class_id, student_id) values ('10000000-0000-0000-0000-000000000701', '00000000-0000-0000-0000-000000000701');
insert into public.courses (id, slug, title, status, owner_id) values ('20000000-0000-0000-0000-000000000701', 'pytest-course', 'Pytest Course', 'published', '00000000-0000-0000-0000-000000000701');
insert into public.course_versions (id, course_id, version_number, status, title, created_by, published_at)
values ('30000000-0000-0000-0000-000000000701', '20000000-0000-0000-0000-000000000701', 1, 'published', 'Pytest v1', '00000000-0000-0000-0000-000000000701', now());
insert into public.class_course_offerings (id, class_id, course_version_id, name, timezone)
values ('40000000-0000-0000-0000-000000000701', '10000000-0000-0000-0000-000000000701', '30000000-0000-0000-0000-000000000701', 'Pytest Offering', 'Asia/Shanghai');

insert into public.tasks (id, course_version_id, slug, kind, title, required, position, environment_key, notebook_template, test_config)
values (
    '50000000-0000-0000-0000-000000000701', '30000000-0000-0000-0000-000000000701', 'pytest-task', 'notebook', 'Pytest Task', true, 1,
    'python-pytest-v1', '{"cells":[]}'::jsonb,
    '{"mode":"pytest","tests":[{"visibility":"public","points":100,"code":"def test_x(): assert True"}]}'::jsonb
), (
    '50000000-0000-0000-0000-000000000702', '30000000-0000-0000-0000-000000000701', 'hidden-pytest-task', 'notebook', 'Hidden Pytest Task', true, 2,
    'python-pytest-v1', '{"cells":[]}'::jsonb,
    '{"mode":"pytest","tests":[{"visibility":"hidden","points":100,"code":"def test_x(): assert True"}]}'::jsonb
);

insert into public.managed_environments (environment_key, display_name, category, python_version, image_digest, dependency_lock, status, created_by)
values ('python-pytest-v1', 'Pytest Python', 'python_basic', '3.12.1', 'sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', '', 'active', '00000000-0000-0000-0000-000000000701');

insert into public.execution_nodes (
    node_key, display_name, status, cpu_capacity, memory_capacity_mib, disk_capacity_mib, last_heartbeat_at,
    security_attested, seccomp_profile_digest, rootless_runtime, network_isolation_verified,
    read_only_root_verified, no_host_mounts_verified, resource_limits_verified, last_security_check_at
) values (
    'gate-node', 'Gate node', 'healthy', 8, 16384, 49152, now(), true,
    'sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    true, true, true, true, true, now()
);

set local role postgres;
select is(
    private.task_requires_hidden_isolation('{"mode":"pytest","tests":[{"visibility":"public","points":1,"code":"def test_x(): pass"}]}'::jsonb),
    false, 'public-only pytest does not need hidden isolation'
);

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);

update public.execution_nodes set last_security_check_at = now() - interval '25 hours' where node_key = 'gate-node';

select throws_ok(
    $$select public.server_submit_notebook_snapshot('00000000-0000-0000-0000-000000000701', '40000000-0000-0000-0000-000000000701', '50000000-0000-0000-0000-000000000701', '70000000-0000-0000-0000-000000000701', '{"cells":[]}'::jsonb)$$,
    '55000', 'Execution service is not verified', 'public pytest still requires baseline node attestation'
);

update public.execution_nodes set last_security_check_at = now() where node_key = 'gate-node';
select throws_ok(
    $$select public.server_submit_notebook_snapshot('00000000-0000-0000-0000-000000000701', '40000000-0000-0000-0000-000000000701', '50000000-0000-0000-0000-000000000702', '70000000-0000-0000-0000-000000000702', '{"cells":[]}'::jsonb)$$,
    '55000', 'Hidden pytest isolation is not verified on any execution node', 'hidden pytest requires an isolation-verified node'
);

-- Work can already be queued when a node loses its isolation verification.
insert into public.submission_snapshots (student_id, offering_id, task_id, idempotency_key, document_snapshot, environment_key)
values ('00000000-0000-0000-0000-000000000701', '40000000-0000-0000-0000-000000000701', '50000000-0000-0000-0000-000000000702', '70000000-0000-0000-0000-000000000703', '{"cells":[]}'::jsonb, 'python-pytest-v1');

select is((select count(*)::int from public.executor_claim_next_test('gate-node')), 0, 'node without verified isolation cannot claim hidden pytest');
select is((select status::text from public.submission_snapshots where idempotency_key = '70000000-0000-0000-0000-000000000703'), 'queued', 'hidden pytest stays queued for a capable node');
select lives_ok(
    $$select public.server_submit_notebook_snapshot('00000000-0000-0000-0000-000000000701', '40000000-0000-0000-0000-000000000701', '50000000-0000-0000-0000-000000000701', '70000000-0000-0000-0000-000000000701', '{"cells":[]}'::jsonb)$$,
    'public-only pytest is accepted with baseline attestation'
);
select is((select count(*)::int from public.executor_claim_next_test('gate-node')), 1, 'baseline-attested node can claim public-only pytest');
select is((select status::text from public.submission_snapshots where idempotency_key = '70000000-0000-0000-0000-000000000701'), 'running', 'the claimed job is public-only pytest');

-- Remove the synthetic queue row before exercising the normal submission path.
delete from public.submission_snapshots where idempotency_key = '70000000-0000-0000-0000-000000000703';
update public.execution_nodes set hidden_test_isolation_verified = true where node_key = 'gate-node';
select lives_ok(
    $$select public.server_submit_notebook_snapshot('00000000-0000-0000-0000-000000000701', '40000000-0000-0000-0000-000000000701', '50000000-0000-0000-0000-000000000702', '70000000-0000-0000-0000-000000000704', '{"cells":[]}'::jsonb)$$,
    'hidden pytest is accepted when a verified node is available'
);
select is((select count(*)::int from public.executor_claim_next_test('gate-node')), 1, 'isolation-verified node can claim hidden pytest');
select is((select status::text from public.submission_snapshots where idempotency_key = '70000000-0000-0000-0000-000000000704'), 'running', 'the claimed job is hidden pytest');

select * from finish();
rollback;
