begin;
select plan(44);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
    ('00000000-0000-0000-0000-000000000301', 'authenticated', 'authenticated', 'admin@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb),
    ('00000000-0000-0000-0000-000000000302', 'authenticated', 'authenticated', 'teacher-admin-test@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb),
    ('00000000-0000-0000-0000-000000000303', 'authenticated', 'authenticated', 'student-admin-test@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb),
    ('00000000-0000-0000-0000-000000000304', 'authenticated', 'authenticated', 'new-student@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb),
    ('00000000-0000-0000-0000-000000000305', 'authenticated', 'authenticated', 'second-admin@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb);
insert into public.profiles (user_id, username, display_name, role, must_change_password)
values
    ('00000000-0000-0000-0000-000000000301', 'admin-test', 'Console Operator', 'console', false),
    ('00000000-0000-0000-0000-000000000302', 'teacher-admin-test', 'Teacher', 'teacher', false),
    ('00000000-0000-0000-0000-000000000303', 'student-admin-test', 'Student', 'student', false),
    ('00000000-0000-0000-0000-000000000305', 'second-admin', 'Second Console Operator', 'console', false);
insert into auth.sessions (id, user_id, created_at, updated_at)
values ('90000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-000000000304', now(), now());
insert into public.classes (id, name, timezone) values ('10000000-0000-0000-0000-000000000301', 'Admin Class', 'Asia/Shanghai');
insert into public.class_teachers (class_id, teacher_id) values ('10000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-000000000302');
insert into public.class_memberships (class_id, student_id) values ('10000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-000000000303');
insert into public.courses (id, slug, title, status, owner_id) values ('20000000-0000-0000-0000-000000000301', 'admin-course', 'Review course', 'in_review', '00000000-0000-0000-0000-000000000302');
insert into public.course_versions (id, course_id, version_number, status, title, created_by)
values ('30000000-0000-0000-0000-000000000301', '20000000-0000-0000-0000-000000000301', 1, 'in_review', 'Review version', '00000000-0000-0000-0000-000000000302');
insert into public.class_course_offerings (id, class_id, course_version_id, name, timezone)
values ('40000000-0000-0000-0000-000000000301', '10000000-0000-0000-0000-000000000301', '30000000-0000-0000-0000-000000000301', 'Admin offering', 'Asia/Shanghai');
insert into public.lessons (id, course_version_id, slug, title, content_markdown, position)
values
    ('50000000-0000-0000-0000-000000000301', '30000000-0000-0000-0000-000000000301', 'storage-open', 'Open lesson', '# Open', 1),
    ('50000000-0000-0000-0000-000000000302', '30000000-0000-0000-0000-000000000301', 'storage-locked', 'Locked lesson', '# Locked', 2);
insert into public.lesson_prerequisites (lesson_id, prerequisite_lesson_id)
values ('50000000-0000-0000-0000-000000000302', '50000000-0000-0000-0000-000000000301');
insert into storage.objects (id, bucket_id, name)
values
    ('a0000000-0000-0000-0000-000000000301', 'course-content', 'course/30000000-0000-0000-0000-000000000301/lesson/50000000-0000-0000-0000-000000000301/open.md'),
    ('a0000000-0000-0000-0000-000000000302', 'course-content', 'course/30000000-0000-0000-0000-000000000301/lesson/50000000-0000-0000-0000-000000000302/locked.md');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000302', true);
select throws_ok(
    $$select public.admin_review_course('30000000-0000-0000-0000-000000000301', 'approve', null)$$,
    '42501', null, 'teacher cannot approve a course version'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000301', true);
select lives_ok(
    $$select public.admin_create_class('Second Class', 'Asia/Taipei')$$,
    'admin can create a time-zoned class'
);
select lives_ok(
    $$select public.admin_set_class_teacher('10000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-000000000302', false, 'Teacher rotation')$$,
    'admin can remove a class teacher with a reason'
);
select lives_ok(
    $$select public.admin_set_class_teacher('10000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-000000000302', true, 'Teacher reassigned')$$,
    'admin can assign a class teacher with a reason'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000302', true);
select ok(private.has_class_role('10000000-0000-0000-0000-000000000301', 'teacher'::public.app_role), 'teacher assignment remains effective');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000301', true);
select lives_ok(
    $$select public.admin_set_class_member('10000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-000000000303', true, 'Returning to class')$$,
    'admin can assign a student with a reason'
);
select lives_ok(
    $$select public.admin_set_class_member('10000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-000000000303', false, 'Class completed')$$,
    'admin can remove a student with a reason'
);
select lives_ok(
    $$select public.admin_set_class_member('10000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-000000000303', true, 'Restore class access for attachment test')$$,
    'admin can restore student class access after removal'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000303', true);
select ok(private.has_class_role('10000000-0000-0000-0000-000000000301', 'student'::public.app_role), 'student membership is restored');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000301', true);
select lives_ok(
    $$select public.admin_update_runtime_setting('execution.concurrent_job_limit', '{"value":8}'::jsonb, 'Set reviewed job cap')$$,
    'admin may set the total one-shot job cap at eight'
);
set local role postgres;
select is(
    (select setting_value ->> 'value' from public.runtime_settings where setting_key = 'execution.concurrent_job_limit'),
    '8',
    'total one-shot job cap is set to eight'
);
set local role authenticated;
select throws_ok(
    $$select public.admin_update_runtime_setting('execution.concurrent_job_limit', '{"value":9}'::jsonb, 'Try to exceed node cap')$$,
    '22023', null, 'total one-shot job cap cannot be raised above eight'
);
select throws_ok(
    $$select public.admin_update_runtime_setting('interactive.session_limit', '{"value":8}'::jsonb, 'Use retired session key')$$,
    '22023', null, 'retired persistent-session setting cannot be reconfigured'
);
select lives_ok(
    $$select public.admin_update_runtime_setting('execution.concurrent_job_limit', '{"value":4}'::jsonb, 'Reduce job cap for maintenance')$$,
    'admin may lower the one-shot job cap'
);
set local role postgres;
select is(
    (select setting_value ->> 'value' from public.runtime_settings where setting_key = 'execution.concurrent_job_limit'),
    '4',
    'lower one-shot job cap is stored'
);
set local role authenticated;
select throws_ok(
    $$select public.admin_update_runtime_setting('runtime.service_role_key', '"do-not-store"'::jsonb, 'test secret rejection')$$,
    '22023', null, 'runtime settings reject secret-like configuration keys'
);
select throws_ok(
    $$select public.admin_update_runtime_setting('worker.headers', '{"headers":{"x-api-key":"do-not-store"}}'::jsonb, 'test nested secret rejection')$$,
    '22023', null, 'runtime settings reject nested secret-like properties'
);
select lives_ok(
    $$select public.admin_create_profile('00000000-0000-0000-0000-000000000304', 'new-student', 'New Student', 'student'::public.app_role)$$,
    'admin can create a pre-provisioned student profile'
);
set local role postgres;
update public.profiles set must_change_password = false where user_id = '00000000-0000-0000-0000-000000000304';
select is((select role::text from public.profiles where user_id = '00000000-0000-0000-0000-000000000304'), 'student', 'created account role is persisted');
set local role authenticated;
select lives_ok(
    $$select public.admin_review_course('30000000-0000-0000-0000-000000000301', 'approve', null)$$,
    'admin can approve a course version'
);
select is((select status::text from public.courses where id = '20000000-0000-0000-0000-000000000301'), 'published', 'approval publishes the course');
select is((select status::text from public.course_versions where id = '30000000-0000-0000-0000-000000000301'), 'published', 'approval publishes the fixed course version');
select lives_ok(
    $$select public.admin_set_course_status('20000000-0000-0000-0000-000000000301', 'withdrawn', 'Course maintenance')$$,
    'admin can withdraw a course with an audit reason'
);
select lives_ok(
    $$select public.admin_set_offering_status('40000000-0000-0000-0000-000000000301', 'disabled', 'Safety review')$$,
    'admin can emergency-disable a class offering with a reason'
);
select throws_ok(
    $$select public.admin_set_offering_status('40000000-0000-0000-0000-000000000301', 'active', '')$$,
    '22023', null, 'restore requires a reason'
);
select lives_ok(
    $$select public.admin_set_offering_status('40000000-0000-0000-0000-000000000301', 'active', 'Issue resolved')$$,
    'admin can restore a disabled offering with a reason'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000302', true);
select ok(private.is_lesson_open('40000000-0000-0000-0000-000000000301', '50000000-0000-0000-0000-000000000302'), 'assigned teacher can access locked lesson metadata');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000303', true);
select ok(private.is_lesson_open('40000000-0000-0000-0000-000000000301', '50000000-0000-0000-0000-000000000301'), 'active student can access open lesson metadata');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000303', true);
select is((select count(*)::int from storage.objects where bucket_id = 'course-content' and name like '%/50000000-0000-0000-0000-000000000301/%'), 1, 'student can read an open lesson attachment');
select is((select count(*)::int from storage.objects where bucket_id = 'course-content' and name like '%/50000000-0000-0000-0000-000000000302/%'), 0, 'student cannot read an attachment for a locked lesson');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000304', true);
select is((select count(*)::int from storage.objects where bucket_id = 'course-content'), 0, 'student without class access cannot read course attachments');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000302', true);
select is((select count(*)::int from storage.objects where bucket_id = 'course-content'), 2, 'assigned teacher can inspect all course attachments');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000301', true);
select lives_ok(
    $$select public.admin_set_user_status('00000000-0000-0000-0000-000000000303', 'disabled'::public.account_status, 'Account requested suspension')$$,
    'admin can disable an account and revoke its sessions'
);
set local role postgres;
select is((select status::text from public.profiles where user_id = '00000000-0000-0000-0000-000000000303'), 'disabled', 'disabled account status is persisted');
set local role authenticated;
select throws_ok(
    $$select public.admin_set_user_status('00000000-0000-0000-0000-000000000305', 'disabled'::public.account_status, 'Peer administrator suspension')$$,
    '42501', null, 'administrators can only reset each other passwords'
);
select lives_ok(
    $$select public.admin_mark_password_reset('00000000-0000-0000-0000-000000000305', 'Peer administrator password rotation')$$,
    'administrators can reset another administrator password'
);

create temporary table revoked_count(value integer);
grant insert, select on pg_temp.revoked_count to authenticated;
select lives_ok(
    $$insert into pg_temp.revoked_count select public.admin_revoke_user_sessions('00000000-0000-0000-0000-000000000304')$$,
    'admin can revoke a users sessions'
);
select ok((select value > 0 from pg_temp.revoked_count), 'session revocation reports affected sessions');
set local role postgres;
select is((select count(*)::int from storage.buckets where id in ('course-content','learner-files','submission-snapshots')), 3, 'required storage buckets exist');
select is((select count(*)::int from storage.buckets where id in ('course-content','learner-files','submission-snapshots') and public = false), 3, 'required storage buckets are private');
select is((select count(*)::int from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like '%course_content%'), 4, 'course content bucket has select/insert/update/delete policies');
select is(
    (select array_agg(distinct cmd order by cmd) from pg_policies
     where schemaname = 'storage' and tablename = 'objects' and policyname like 'learner_files_%' and permissive = 'PERMISSIVE'),
    array['DELETE','INSERT','SELECT','UPDATE']::text[], 'learner files have permissive policies for all four operations'
);
select is(
    (select array_agg(distinct cmd order by cmd) from pg_policies
     where schemaname = 'storage' and tablename = 'objects' and policyname like 'learner_files_%' and permissive = 'RESTRICTIVE'),
    array['DELETE','INSERT','UPDATE']::text[], 'learner files restrict writes without imposing an additional read restriction'
);
select is((select count(*)::int from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'submission_snapshots_read_related'), 1, 'submission file reads are restricted to related users');

select * from finish();
rollback;
