begin;
select plan(16);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
    ('00000000-0000-0000-0000-000000000801', 'authenticated', 'authenticated', 'overwrite-student@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb),
    ('00000000-0000-0000-0000-000000000802', 'authenticated', 'authenticated', 'overwrite-teacher@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb);

insert into public.profiles (user_id, username, display_name, role, must_change_password)
values
    ('00000000-0000-0000-0000-000000000801', 'overwrite-student', 'Overwrite Student', 'student', false),
    ('00000000-0000-0000-0000-000000000802', 'overwrite-teacher', 'Overwrite Teacher', 'teacher', false);

insert into public.subscriptions(owner_type, owner_id, plan_code)
values ('account', '00000000-0000-0000-0000-000000000801', 'standard');

insert into public.classes (id, name, timezone) values ('10000000-0000-0000-0000-000000000801', 'Overwrite Class', 'Asia/Shanghai');
insert into public.class_memberships (class_id, student_id) values ('10000000-0000-0000-0000-000000000801', '00000000-0000-0000-0000-000000000801');
insert into public.class_teachers (class_id, teacher_id) values ('10000000-0000-0000-0000-000000000801', '00000000-0000-0000-0000-000000000802');
insert into public.courses (id, slug, title, status, owner_id) values ('20000000-0000-0000-0000-000000000801', 'overwrite-course', 'Overwrite Course', 'published', '00000000-0000-0000-0000-000000000802');
insert into public.course_versions (id, course_id, version_number, status, title, created_by, published_at)
values ('30000000-0000-0000-0000-000000000801', '20000000-0000-0000-0000-000000000801', 1, 'published', 'Overwrite v1', '00000000-0000-0000-0000-000000000802', now());
insert into public.class_course_offerings (id, class_id, course_version_id, name, timezone)
values ('40000000-0000-0000-0000-000000000801', '10000000-0000-0000-0000-000000000801', '30000000-0000-0000-0000-000000000801', 'Overwrite Offering', 'Asia/Shanghai');
insert into public.tasks (id, course_version_id, slug, kind, title, required, position, environment_key, notebook_template, test_config)
values (
    '50000000-0000-0000-0000-000000000801', '30000000-0000-0000-0000-000000000801', 'overwrite-task', 'notebook', 'Overwrite Task', true, 1,
    'python-overwrite-v1', '{"cells":[]}'::jsonb,
    '{"mode":"io","tests":[{"visibility":"public","points":100,"input":"","expectedOutput":"ok"}]}'::jsonb
);
insert into public.managed_environments (environment_key, display_name, category, python_version, image_digest, dependency_lock, status, created_by)
values ('python-overwrite-v1', 'Overwrite Python', 'python_basic', '3.12.1', 'sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', '', 'active', '00000000-0000-0000-0000-000000000802');
insert into public.execution_nodes (
    node_key, display_name, status, cpu_capacity, memory_capacity_mib, disk_capacity_mib, last_heartbeat_at,
    security_attested, seccomp_profile_digest, rootless_runtime, network_isolation_verified,
    read_only_root_verified, no_host_mounts_verified, resource_limits_verified, last_security_check_at
) values (
    'overwrite-node', 'Overwrite node', 'healthy', 4, 8192, 24576, now(), true,
    'sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    true, true, true, true, true, now()
);

create temporary table overwrite_state (submission_id uuid);
grant select, insert on pg_temp.overwrite_state to service_role;

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);

select lives_ok(
    $$insert into pg_temp.overwrite_state
      select public.server_submit_notebook_snapshot('00000000-0000-0000-0000-000000000801', '40000000-0000-0000-0000-000000000801', '50000000-0000-0000-0000-000000000801', '80000000-0000-0000-0000-000000000801', '{"cells":[1]}'::jsonb)$$,
    'first submission is accepted'
);
select is(
    (select count(*)::int from public.submission_snapshots where student_id = '00000000-0000-0000-0000-000000000801' and task_id = '50000000-0000-0000-0000-000000000801'),
    1, 'first submission creates exactly one snapshot'
);

-- The first snapshot finished its automated tests but no teacher graded it yet.
update public.submission_snapshots
set status = 'completed'::public.submission_status
where id = (select submission_id from pg_temp.overwrite_state);
insert into public.test_runs (submission_id, attempt, status, score, public_result, started_at, completed_at)
select submission_id, 1, 'passed'::public.test_status, 100, '{"public_tests":[]}'::jsonb, now(), now()
from pg_temp.overwrite_state;

select lives_ok(
    $$select public.server_submit_notebook_snapshot('00000000-0000-0000-0000-000000000801', '40000000-0000-0000-0000-000000000801', '50000000-0000-0000-0000-000000000801', '80000000-0000-0000-0000-000000000802', '{"cells":[2]}'::jsonb)$$,
    'resubmitting before grading is accepted'
);
select is(
    (select count(*)::int from public.submission_snapshots where student_id = '00000000-0000-0000-0000-000000000801' and task_id = '50000000-0000-0000-0000-000000000801'),
    1, 'an ungraded resubmission overwrites instead of adding another snapshot'
);
select is(
    (select document_snapshot from public.submission_snapshots where id = (select submission_id from pg_temp.overwrite_state)),
    '{"cells":[2]}'::jsonb, 'the overwritten snapshot holds the latest document'
);
select is(
    (select status::text from public.submission_snapshots where id = (select submission_id from pg_temp.overwrite_state)),
    'queued', 'the overwritten snapshot is queued for a fresh test run'
);
select is(
    (select count(*)::int from public.test_runs where submission_id = (select submission_id from pg_temp.overwrite_state)),
    0, 'test runs of the replaced draft are discarded'
);
select is(
    (select id from public.submission_snapshots where student_id = '00000000-0000-0000-0000-000000000801' and task_id = '50000000-0000-0000-0000-000000000801'),
    (select submission_id from pg_temp.overwrite_state),
    'overwriting keeps the same submission id so grading links stay valid'
);
select throws_ok(
    $$select public.server_submit_notebook_snapshot('00000000-0000-0000-0000-000000000801', '40000000-0000-0000-0000-000000000801', '50000000-0000-0000-0000-000000000801', '80000000-0000-0000-0000-000000000803', '{"cells":[3]}'::jsonb)$$,
    '23505', null, 'a second submit is rejected while one is still queued'
);

-- The teacher grades the latest submission.
set local role postgres;
update public.submission_snapshots
set status = 'completed'::public.submission_status
where id = (select submission_id from pg_temp.overwrite_state);
insert into public.test_runs (submission_id, attempt, status, score, public_result, started_at, completed_at)
select submission_id, 1, 'passed'::public.test_status, 100, '{"public_tests":[]}'::jsonb, now(), now()
from pg_temp.overwrite_state;
insert into public.grade_feedback (submission_id, teacher_id, rubric, score, feedback, decision, reason)
select submission_id, '00000000-0000-0000-0000-000000000802', '{}'::jsonb, 100, 'Good work', 'needs_revision'::public.feedback_decision, 'Polish the last cell'
from pg_temp.overwrite_state;

set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select lives_ok(
    $$select public.server_submit_notebook_snapshot('00000000-0000-0000-0000-000000000801', '40000000-0000-0000-0000-000000000801', '50000000-0000-0000-0000-000000000801', '80000000-0000-0000-0000-000000000804', '{"cells":[4]}'::jsonb)$$,
    'revising after teacher feedback is accepted'
);
select is(
    (select count(*)::int from public.submission_snapshots where student_id = '00000000-0000-0000-0000-000000000801' and task_id = '50000000-0000-0000-0000-000000000801'),
    2, 'a graded submission is kept and the revision starts a new snapshot'
);
select is(
    (select document_snapshot from public.submission_snapshots where id = (select submission_id from pg_temp.overwrite_state)),
    '{"cells":[2]}'::jsonb, 'the graded snapshot document stays untouched'
);
select is(
    (select count(*)::int from public.test_runs where submission_id = (select submission_id from pg_temp.overwrite_state)),
    1, 'the graded snapshot keeps its test run history'
);
select is(
    (select document_snapshot from public.submission_snapshots where idempotency_key = '80000000-0000-0000-0000-000000000804' and student_id = '00000000-0000-0000-0000-000000000801'),
    '{"cells":[4]}'::jsonb,
    'the revision is recorded under the new idempotency key'
);
select is(
    public.server_submit_notebook_snapshot('00000000-0000-0000-0000-000000000801', '40000000-0000-0000-0000-000000000801', '50000000-0000-0000-0000-000000000801', '80000000-0000-0000-0000-000000000804', '{"cells":[4]}'::jsonb),
    (select id from public.submission_snapshots where idempotency_key = '80000000-0000-0000-0000-000000000804' and student_id = '00000000-0000-0000-0000-000000000801'),
    'replaying the same idempotency key returns the existing submission'
);
select is(
    (select count(*)::int from public.submission_snapshots where student_id = '00000000-0000-0000-0000-000000000801' and task_id = '50000000-0000-0000-0000-000000000801'),
    2, 'an idempotent replay does not create another snapshot'
);

select * from finish();
rollback;
