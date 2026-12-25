do $$
declare
    v_admin_id uuid;
    v_course_id constant uuid := '80000000-0000-0000-0000-000000000001';
    v_version_id constant uuid := '81000000-0000-0000-0000-000000000001';
    v_lesson_start constant uuid := '82000000-0000-0000-0000-000000000001';
    v_lesson_variables constant uuid := '82000000-0000-0000-0000-000000000002';
    v_check_start constant uuid := '83000000-0000-0000-0000-000000000002';
    v_check_variables constant uuid := '83000000-0000-0000-0000-000000000001';
    v_question_start constant uuid := '84000000-0000-0000-0000-000000000002';
    v_question_variables constant uuid := '84000000-0000-0000-0000-000000000001';
    v_question_programming constant uuid := '84000000-0000-0000-0000-000000000003';
    v_task_temperature constant uuid := '85000000-0000-0000-0000-000000000001';
begin
    select p.user_id into v_admin_id
    from public.profiles p
    where p.role = 'console'::public.app_role
      and p.status = 'active'::public.account_status
    order by p.created_at
    limit 1;

    if v_admin_id is null then
        raise notice 'Example course seed skipped: create the initial console administrator first.';
        return;
    end if;

    insert into public.courses (id, slug, title, summary, status, owner_id)
    values (
        v_course_id,
        'python-foundations',
        'Python 入门：从变量到实训',
        '通过短章节、检测与 Notebook 项目练习 Python 基础。',
        'published',
        v_admin_id
    )
    on conflict (id) do update set
        title = excluded.title,
        summary = excluded.summary,
        status = excluded.status,
        updated_at = now();

    insert into public.course_versions (id, course_id, version_number, status, title, description, created_by, published_at)
    values (
        v_version_id,
        v_course_id,
        1,
        'published',
        'Python 入门 · 第一版',
        '变量、基础类型、判断与 Notebook 项目。',
        v_admin_id,
        now()
    )
    on conflict (id) do update set
        status = excluded.status,
        title = excluded.title,
        description = excluded.description,
        published_at = coalesce(public.course_versions.published_at, excluded.published_at);

    insert into public.lessons (id, course_version_id, slug, title, content_markdown, position, required)
    values
        (
            v_lesson_start,
            v_version_id,
            'getting-started',
            '开始使用 Python',
            E'# 开始使用 Python\n\n欢迎来到课程。Python 程序由一条条语句组成，运行后会产生结果。\n\n```python\nprint("Hello, Python")\n```\n\n运行后应看到 `Hello, Python`。课程数据文件 `temperature-samples.csv` 包含摄氏与华氏温度样例，可用于核对后续转换练习。',
            1,
            true
        ),
        (
            v_lesson_variables,
            v_version_id,
            'variables-and-types',
            '变量与基础类型',
            E'# 变量与基础类型\n\n变量用于保存数据。Python 常见基础类型包括整数、浮点数、字符串和布尔值。\n\n```python\nname = "Ada"\nage = 20\nactive = True\nprint(name, age, active)\n```\n\n赋值语句把右侧的值保存到变量名中。字符串使用引号括起来。',
            2,
            true
        )
    on conflict (id) do update set
        title = excluded.title,
        content_markdown = excluded.content_markdown,
        position = excluded.position,
        required = excluded.required;

    insert into public.lesson_prerequisites (lesson_id, prerequisite_lesson_id)
    values (v_lesson_variables, v_lesson_start)
    on conflict do nothing;

    insert into public.lesson_checks (id, lesson_id, title, passing_score)
    values
        (v_check_start, v_lesson_start, '开始使用 Python 检测', 100),
        (v_check_variables, v_lesson_variables, '变量与类型检测', 100)
    on conflict (id) do update set
        title = excluded.title,
        passing_score = excluded.passing_score;

    insert into public.assessment_questions (id, check_id, kind, prompt_markdown, options, points, position, correct_answer, test_config)
    values
        (
            v_question_start,
            v_check_start,
            'single_choice',
            '运行 `print("Hello, Python")` 后会显示什么？',
            '[{"id":"hello","label":"Hello, Python"},{"id":"ready","label":"Ready"}]'::jsonb,
            1,
            1,
            '"hello"'::jsonb,
            null
        ),
        (
            v_question_variables,
            v_check_variables,
            'single_choice',
            '下面哪一个值是布尔类型？',
            '[{"id":"true","label":"True"},{"id":"text","label":"\"True\""},{"id":"one","label":"1"}]'::jsonb,
            1,
            1,
            '"true"'::jsonb,
            null
        ),
        (
            v_question_programming,
            v_check_start,
            'python',
            '实现 `celsius_to_fahrenheit(celsius)` 并通过公开与隐藏测试。',
            '[]'::jsonb,
            100,
            2,
            null,
            '{"mode":"pytest","tests":[{"visibility":"public","points":50,"code":"assert celsius_to_fahrenheit(0) == 32"},{"visibility":"hidden","points":50,"code":"assert celsius_to_fahrenheit(-40) == -40 and celsius_to_fahrenheit(100) == 212"}]}'::jsonb
        )
    on conflict (id) do update set
        prompt_markdown = excluded.prompt_markdown,
        options = excluded.options,
        points = excluded.points,
        correct_answer = excluded.correct_answer,
        test_config = excluded.test_config;


    insert into public.tasks (id, course_version_id, slug, kind, title, instructions_markdown, required, position, environment_key, notebook_template, test_config, grading_rubric)
    values (
        v_task_temperature,
        v_version_id,
        'temperature-converter',
        'notebook',
        '温度转换器',
        E'# 温度转换器\n\n编写函数 `celsius_to_fahrenheit(celsius)`，将摄氏温度转换为华氏温度。\n\n公式：`华氏度 = 摄氏度 × 9 / 5 + 32`。\n\n在答案单元中实现函数，并用至少两个输入验证结果。',
        true,
        1,
        'python-basic-pytest-v1',
        '{"cells":[{"id":"instructions","cell_type":"markdown","metadata":{"zentrix":{"editable":false}},"source":"实现摄氏温度到华氏温度的转换函数。"},{"id":"answer","cell_type":"code","metadata":{"zentrix":{"editable":true}},"source":"def celsius_to_fahrenheit(celsius):\n    pass\n","outputs":[],"execution_count":null}],"metadata":{"kernelspec":{"display_name":"Python 3","language":"python","name":"python3"}},"nbformat":4,"nbformat_minor":5}'::jsonb,
        '{"mode":"pytest","tests":[{"visibility":"public","points":50,"code":"assert celsius_to_fahrenheit(0) == 32"},{"visibility":"hidden","points":50,"code":"assert celsius_to_fahrenheit(-40) == -40 and celsius_to_fahrenheit(100) == 212"}]}'::jsonb,
        '{"criteria":[{"id":"correctness","label":"Correctness","max_score":70},{"id":"quality","label":"Code quality","max_score":30}]}'::jsonb
    )
    on conflict (id) do update set
        title = excluded.title,
        instructions_markdown = excluded.instructions_markdown,
        notebook_template = excluded.notebook_template,
        test_config = excluded.test_config,
        grading_rubric = excluded.grading_rubric,
        environment_key = excluded.environment_key;
end;
$$;
