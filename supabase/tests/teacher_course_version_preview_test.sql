begin;
select plan(18);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
    ('00000000-0000-0000-0000-000000000801', 'authenticated', 'authenticated', 'version-owner@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb),
    ('00000000-0000-0000-0000-000000000802', 'authenticated', 'authenticated', 'version-outsider@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb),
    ('00000000-0000-0000-0000-000000000803', 'authenticated', 'authenticated', 'version-student@app.zentrix', 'test-hash', now(), '{}'::jsonb, '{}'::jsonb);
insert into public.profiles (user_id, username, display_name, role, must_change_password)
values
    ('00000000-0000-0000-0000-000000000801', 'version-owner', 'Version owner', 'teacher', false),
    ('00000000-0000-0000-0000-000000000802', 'version-outsider', 'Outsider', 'teacher', false),
    ('00000000-0000-0000-0000-000000000803', 'version-student', 'Student', 'student', false);
insert into public.courses (id, slug, title, status, owner_id)
values
    ('20000000-0000-0000-0000-000000000801', 'version-preview', 'Preview course', 'published', '00000000-0000-0000-0000-000000000801'),
    ('20000000-0000-0000-0000-000000000802', 'other-preview', 'Other course', 'draft', '00000000-0000-0000-0000-000000000802');
insert into public.course_editors (course_id, teacher_id, is_owner)
values
    ('20000000-0000-0000-0000-000000000801', '00000000-0000-0000-0000-000000000801', true),
    ('20000000-0000-0000-0000-000000000802', '00000000-0000-0000-0000-000000000802', true);
insert into public.course_versions (id, course_id, version_number, status, title, description, created_by, published_at)
values
    ('30000000-0000-0000-0000-000000000801', '20000000-0000-0000-0000-000000000801', 1, 'published', 'Original v1', 'Original description', '00000000-0000-0000-0000-000000000801', now()),
    ('30000000-0000-0000-0000-000000000802', '20000000-0000-0000-0000-000000000801', 2, 'draft', 'Draft v2', 'Draft description', '00000000-0000-0000-0000-000000000801', null),
    ('30000000-0000-0000-0000-000000000803', '20000000-0000-0000-0000-000000000802', 1, 'draft', 'Other v1', '', '00000000-0000-0000-0000-000000000802', null);
insert into public.lessons (id, course_version_id, slug, title, content_markdown, position, required)
values
    ('35000000-0000-0000-0000-000000000801', '30000000-0000-0000-0000-000000000801', 'intro', 'Original lesson', '# Original', 1, true),
    ('35000000-0000-0000-0000-000000000802', '30000000-0000-0000-0000-000000000802', 'intro', 'Revised lesson', '# Revised', 1, true);
insert into public.lesson_checks (id, lesson_id, title, passing_score)
values ('36000000-0000-0000-0000-000000000801', '35000000-0000-0000-0000-000000000801', 'Original check', 100);
insert into public.assessment_questions (check_id, kind, prompt_markdown, options, points, position, correct_answer, test_config)
values ('36000000-0000-0000-0000-000000000801', 'python', 'Implement f', '[]'::jsonb, 100, 1, null,
    '{"mode":"pytest","tests":[{"visibility":"hidden","points":100,"code":"assert f(1)==1"}]}'::jsonb);
insert into public.tasks (id, course_version_id, slug, kind, title, instructions_markdown, position, environment_key, notebook_template)
values ('40000000-0000-0000-0000-000000000801', '30000000-0000-0000-0000-000000000801', 'practice', 'notebook', 'Original practice', 'Original instructions', 1, 'python-basic-pytest-v1', '{"cells":[]}'::jsonb);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000801', true);
select is(
    (select count(*)::integer from public.teacher_list_course_versions('20000000-0000-0000-0000-000000000801')),
    2, 'course editor can list every version'
);
select is(
    (select array_agg(v.version_number) from public.teacher_list_course_versions('20000000-0000-0000-0000-000000000801') v),
    array[2, 1], 'versions are returned newest first'
);
select is(
    (select description from public.teacher_list_course_versions('20000000-0000-0000-0000-000000000801') where version_number = 1),
    'Original description', 'version list includes version-specific descriptions'
);
select is(
    public.teacher_get_course_detail('20000000-0000-0000-0000-000000000801') #>> '{version,version_number}',
    '2', 'existing course detail still defaults to latest version'
);
select is(
    public.teacher_get_course_version_detail('20000000-0000-0000-0000-000000000801', '30000000-0000-0000-0000-000000000801') #>> '{version,title}',
    'Original v1', 'selected historical version returns its own metadata'
);
select is(
    public.teacher_get_course_version_detail('20000000-0000-0000-0000-000000000801', '30000000-0000-0000-0000-000000000801') #>> '{lessons,0,content_markdown}',
    '# Original', 'historical preview does not return the latest draft body'
);
select is(
    public.teacher_get_course_version_detail('20000000-0000-0000-0000-000000000801', '30000000-0000-0000-0000-000000000802') #>> '{lessons,0,content_markdown}',
    '# Revised', 'current draft can also be previewed explicitly'
);
select ok(
    public.teacher_get_course_version_detail('20000000-0000-0000-0000-000000000801', '30000000-0000-0000-0000-000000000801') #> '{lessons,0,check,questions,0,test_config}' is not null,
    'authorized editor preview includes assessment test configuration'
);
select is(
    public.teacher_get_course_version_detail('20000000-0000-0000-0000-000000000801', '30000000-0000-0000-0000-000000000801') #>> '{tasks,0,instructions_markdown}',
    'Original instructions', 'historical preview includes original practice content'
);
select throws_ok(
    $$select public.teacher_get_course_version_detail('20000000-0000-0000-0000-000000000801', '30000000-0000-0000-0000-000000000803')$$,
    'P0002', null, 'version from a different course cannot be selected'
);
select throws_ok(
    $$select public.teacher_get_course_version_detail('20000000-0000-0000-0000-000000000801', '30000000-0000-0000-0000-000000000899')$$,
    'P0002', null, 'unknown version is not silently replaced by latest'
);
select is(
    (select status::text from public.course_versions where id = '30000000-0000-0000-0000-000000000801'),
    'published', 'preview leaves historical version status unchanged'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000802', true);
select throws_ok(
    $$select * from public.teacher_list_course_versions('20000000-0000-0000-0000-000000000801')$$,
    '42501', null, 'unassigned teacher cannot list course versions'
);
select throws_ok(
    $$select public.teacher_get_course_version_detail('20000000-0000-0000-0000-000000000801', '30000000-0000-0000-0000-000000000801')$$,
    '42501', null, 'unassigned teacher cannot preview historical content'
);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000803', true);
select throws_ok(
    $$select * from public.teacher_list_course_versions('20000000-0000-0000-0000-000000000801')$$,
    '42501', null, 'student cannot list teacher version metadata'
);
select throws_ok(
    $$select public.teacher_get_course_version_detail('20000000-0000-0000-0000-000000000801', '30000000-0000-0000-0000-000000000801')$$,
    '42501', null, 'student cannot read teacher preview or hidden tests'
);
select is(has_function_privilege('anon', 'public.teacher_list_course_versions(uuid)', 'execute'), false,
    'anonymous role cannot call version listing');
select is(has_function_privilege('anon', 'public.teacher_get_course_version_detail(uuid,uuid)', 'execute'), false,
    'anonymous role cannot call version preview');

select * from finish();
rollback;
