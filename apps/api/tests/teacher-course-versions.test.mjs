import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { extname } from "node:path";
import test from "node:test";

// The application uses bundler-style extensionless imports. Node 24 strips TS
// types natively; resolve local TS modules for these handler-level tests.
registerHooks({
    resolve(specifier, context, nextResolve) {
        try {
            return nextResolve(specifier, context);
        } catch (error) {
            if (error.code === "ERR_MODULE_NOT_FOUND" && specifier.startsWith(".") && !extname(specifier)) {
                return nextResolve(`${specifier}.ts`, context);
            }
            throw error;
        }
    },
});

const { course, courseVersions } = await import("../src/handlers/teacher.ts");
const { createApiClient } = await import("../../../packages/api_client/src/client.ts");

const courseId = "20000000-0000-0000-0000-000000000801";
const versionId = "30000000-0000-0000-0000-000000000801";

function context(query, result) {
    const calls = [];
    return {
        calls,
        ctx: {
            params: { courseId },
            url: new URL(`https://api.example/v1/teacher/courses/${courseId}${query}`),
            principal: {
                supabase: {
                    rpc: async (name, args) => {
                        calls.push({ name, args });
                        return result;
                    },
                },
            },
        },
    };
}

function rawDetail() {
    return {
        course: { id: courseId, slug: "preview-course", title: "Course", summary: "", status: "published" },
        version: { id: versionId, version_number: 1, status: "published", title: "Original", description: "First edition" },
        lessons: [
            {
                id: "lesson-v1",
                slug: "intro",
                title: "Intro",
                content_markdown: "# Original",
                position: 1,
                required: true,
                available_from: null,
                check: {
                    id: "check-v1",
                    title: "Check",
                    passing_score: 60,
                    questions: [
                        {
                            id: "question-v1",
                            kind: "python",
                            prompt_markdown: "Implement f",
                            options: [],
                            points: 100,
                            position: 1,
                            correct_answer: null,
                            test_config: { mode: "pytest", tests: [] },
                        },
                    ],
                },
            },
        ],
        tasks: [
            {
                id: "task-v1",
                slug: "practice",
                title: "Practice",
                instructions_markdown: "Original task",
                required: true,
                position: 1,
                environment_key: "python",
                notebook_template: { cells: [] },
                test_config: { mode: "io", tests: [] },
                grading_rubric: { criteria: [] },
                available_from: null,
                due_at: null,
                auto_test_weight: 50,
                manual_weight: 50,
                passing_score: 60,
                minimum_auto_score: 20,
                minimum_manual_score: null,
            },
        ],
    };
}

test("course without versionId preserves the latest-version RPC", async () => {
    const { ctx, calls } = context("", { data: rawDetail(), error: null });
    const result = await course(ctx);
    assert.deepEqual(calls, [{ name: "teacher_get_course_detail", args: { p_course_id: courseId } }]);
    assert.equal(result.version.versionNumber, 1);
});

test("selected version uses course-scoped RPC and preserves preview content", async () => {
    const { ctx, calls } = context(`?versionId=${versionId}`, { data: rawDetail(), error: null });
    const result = await course(ctx);
    assert.deepEqual(calls, [
        { name: "teacher_get_course_version_detail", args: { p_course_id: courseId, p_version_id: versionId } },
    ]);
    assert.equal(result.lessons[0].contentMarkdown, "# Original");
    assert.deepEqual(result.lessons[0].check.questions[0].testConfig, { mode: "pytest", tests: [] });
    assert.equal(result.tasks[0].instructionsMarkdown, "Original task");
    assert.deepEqual(result.tasks[0].notebookTemplate, { cells: [] });
    assert.deepEqual(result.tasks[0].gradingRubric, { criteria: [] });
    assert.equal(result.tasks[0].minimumAutoScore, 20);
});

for (const query of ["?versionId=", "?versionId=not-a-uuid"]) {
    test(`invalid selected version is rejected before querying (${query})`, async () => {
        const { ctx, calls } = context(query, { data: rawDetail(), error: null });
        await assert.rejects(course(ctx), { status: 400, code: "invalid_request" });
        assert.equal(calls.length, 0);
    });
}

test("unknown or cross-course version is mapped to not_found", async () => {
    const { ctx } = context(`?versionId=${versionId}`, {
        data: null,
        error: { code: "P0002", message: "Course version not found" },
    });
    await assert.rejects(course(ctx), { status: 404, code: "not_found" });
});

test("database permission failure is not hidden", async () => {
    const { ctx } = context(`?versionId=${versionId}`, {
        data: null,
        error: { code: "42501", message: "Course editor permission required" },
    });
    await assert.rejects(course(ctx), { status: 403, code: "forbidden" });
});

test("version list maps version metadata and preserves descending order", async () => {
    const rows = [2, 1].map((number) => ({
        id: `${versionId}-${number}`,
        version_number: number,
        status: number === 2 ? "draft" : "published",
        title: `v${number}`,
        description: "Description",
        created_at: "2026-12-01T00:00:00Z",
        published_at: number === 1 ? "2026-12-02T00:00:00Z" : null,
    }));
    const { ctx, calls } = context("", { data: rows, error: null });
    const result = await courseVersions(ctx);
    assert.deepEqual(calls, [{ name: "teacher_list_course_versions", args: { p_course_id: courseId } }]);
    assert.deepEqual(
        result.versions.map((version) => version.versionNumber),
        [2, 1]
    );
    assert.equal(result.versions[0].publishedAt, null);
    assert.equal(result.versions[1].publishedAt, "2026-12-02T00:00:00Z");
    assert.equal(result.versions[0].description, "Description");
});

test("version list propagates permission errors", async () => {
    const { ctx } = context("", { data: null, error: { code: "42501", message: "Not allowed" } });
    await assert.rejects(courseVersions(ctx), { status: 403, code: "forbidden" });
});

test("API client keeps default course URL and supports version list / selected version", async () => {
    const calls = [];
    const client = createApiClient({
        baseUrl: "https://api.example",
        getToken: () => "teacher-token",
        fetchImpl: async (url, options) => {
            calls.push({ url, options });
            return Response.json({ versions: [] });
        },
    });
    await client.teacher.course(courseId);
    await client.teacher.course(courseId, versionId);
    await client.teacher.courseVersions(courseId);
    assert.deepEqual(
        calls.map(({ url }) => url),
        [
            `https://api.example/v1/teacher/courses/${courseId}`,
            `https://api.example/v1/teacher/courses/${courseId}?versionId=${versionId}`,
            `https://api.example/v1/teacher/courses/${courseId}/versions`,
        ]
    );
    assert.ok(
        calls.every(({ options }) => options.headers.authorization === "Bearer teacher-token" && options.cache === "no-store")
    );
});
