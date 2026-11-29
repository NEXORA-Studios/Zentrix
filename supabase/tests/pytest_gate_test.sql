begin;
select plan(6);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values ('00000000-0000-0000-0000-000000000701', 'authenticated', 'authenticated', 'pytest-student@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb);

insert into public.profiles (user_id, username, display_name, role, must_change_password)
values ('00000000-0000-0000-0000-000000000701', 'pytest-student', 'Pytest Student', 'student', false);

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
);

insert into public.managed_environments (environment_key, display_name, category, python_version, image_digest, dependency_lock, status, created_by)
values ('python-pytest-v1', 'Pytest Python', 'python_basic', '3.12.1', 'sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', '', 'active', '00000000-0000-0000-0000-000000000701');

insert into public.execution_nodes (
    node_key, display_name, status, cpu_capacity, memory_capacity_mib, disk_capacity_mib, last_heartbeat_at,
    security_attested, seccomp_profile_digest, rootless_runtime, network_isolation_verified,
    read_only_root_verified, no_host_mounts_verified, resource_limits_verified, last_security_check_at
) values (
    'gate-node', 'Gate node', 'healthy', 4, 8192, 24576, now(), true,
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

select throws_ok(
    $$select public.server_submit_notebook_snapshot('00000000-0000-0000-0000-000000000701', '40000000-0000-0000-0000-000000000701', '50000000-0000-0000-0000-000000000701', '70000000-0000-0000-0000-000000000701', '{"cells":[]}'::jsonb)$$,
    '55000', null, 'pytest tasks are refused while the mode is paused'
);

-- Even a queued pytest submission is skipped by the claim.
insert into public.submission_snapshots (student_id, offering_id, task_id, idempotency_key, document_snapshot, environment_key)
values ('00000000-0000-0000-0000-000000000701', '40000000-0000-0000-0000-000000000701', '50000000-0000-0000-0000-000000000701', '70000000-0000-0000-0000-000000000702', '{"cells":[]}'::jsonb, 'python-pytest-v1');

select is((select count(*)::int from public.executor_claim_next_test('gate-node')), 0, 'the queue skips paused pytest submissions');
select is((select status::text from public.submission_snapshots where idempotency_key = '70000000-0000-0000-0000-000000000702'), 'queued', 'the paused submission stays queued instead of failing');

-- Switching the task to io makes it eligible again.
delete from public.submission_snapshots where idempotency_key = '70000000-0000-0000-0000-000000000702';
update public.tasks set test_config = '{"mode":"io","tests":[{"visibility":"public","points":100,"input":"","expectedOutput":"ok"}]}'::jsonb
where id = '50000000-0000-0000-0000-000000000701';
select lives_ok(
    $$select public.server_submit_notebook_snapshot('00000000-0000-0000-0000-000000000701', '40000000-0000-0000-0000-000000000701', '50000000-0000-0000-0000-000000000701', '70000000-0000-0000-0000-000000000703', '{"cells":[]}'::jsonb)$$,
    'io-mode submissions are still accepted'
);
select is((select count(*)::int from public.executor_claim_next_test('gate-node')), 1, 'io submissions are dispatched');

select * from finish();
rollback;
