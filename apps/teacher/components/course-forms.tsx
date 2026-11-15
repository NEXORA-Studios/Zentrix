"use client";

import { LoaderCircle, Save } from "lucide-react";
import { useActionState } from "react";
import {
    saveCourseAction,
    createCourseVersionAction,
    saveCourseVersionAction,
    saveLessonAction,
    saveLessonCheckAction,
    saveTaskAction,
    submitCourseAction,
    type TeacherActionState,
} from "@/app/actions/courses";
import { MarkdownPreview } from "@/components/markdown-preview";

type StatusCopy = { save: string; saving: string; saved: string; saveFailed: string; unavailable: string };
type CourseCopy = {
    form: { title: string; slug: string; summary: string; versionTitle: string; description: string; save: string };
    versionForm: { start: string; title: string; description: string; save: string; source: string };
    lessonForm: {
        new: string;
        title: string;
        slug: string;
        position: string;
        availableFrom: string;
        content: string;
        required: string;
        save: string;
        edit: string;
        preview: string;
    };
    checkForm: {
        title: string;
        passingScore: string;
        prompt: string;
        options: string;
        correct: string;
        points: string;
        save: string;
        template: string;
    };
    taskForm: {
        new: string;
        title: string;
        slug: string;
        position: string;
        instructions: string;
        environment: string;
        template: string;
        testConfig: string;
        rubric: string;
        availableFrom: string;
        dueAt: string;
        autoWeight: string;
        manualWeight: string;
        passingScore: string;
        minimumAutoScore: string;
        minimumManualScore: string;
        required: string;
        save: string;
        preview: string;
    };
    coursesPage: { submitReview: string };
    submitReview: string;
    common: StatusCopy;
    success: string;
};

function FormNotice({ state, copy }: { state: TeacherActionState; copy: CourseCopy }) {
    if (state.error)
        return (
            <p className="text-sm text-destructive" role="alert">
                {copy.common.saveFailed}
            </p>
        );
    if (state.success)
        return (
            <p aria-live="polite" className="text-sm text-primary" role="status">
                {copy.success}
            </p>
        );
    return null;
}

export function CourseInfoForm({
    courseId,
    initial,
    copy,
}: {
    courseId: string;
    initial: { title: string; slug: string; summary: string; versionTitle: string; description: string };
    copy: CourseCopy;
}) {
    const [state, action, pending] = useActionState(saveCourseAction, {});
    return (
        <form action={action} className="grid gap-4 sm:grid-cols-2">
            <input name="courseId" type="hidden" value={courseId} />
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.form.title}
                <input
                    className="min-h-11 rounded-md border border-input bg-background px-3 font-normal"
                    defaultValue={initial.title}
                    maxLength={180}
                    name="title"
                    required
                />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.form.slug}
                <input
                    className="min-h-11 rounded-md border border-input bg-background px-3 font-mono font-normal"
                    defaultValue={initial.slug}
                    maxLength={100}
                    name="slug"
                    pattern="[a-z0-9-]{2,100}"
                    required
                />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium sm:col-span-2">
                {copy.form.summary}
                <textarea
                    className="min-h-20 rounded-md border border-input bg-background px-3 py-2 font-normal"
                    defaultValue={initial.summary}
                    maxLength={4000}
                    name="summary"
                />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.form.versionTitle}
                <input
                    className="min-h-11 rounded-md border border-input bg-background px-3 font-normal"
                    defaultValue={initial.versionTitle}
                    maxLength={180}
                    name="versionTitle"
                    required
                />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium sm:col-span-2">
                {copy.form.description}
                <textarea
                    className="min-h-28 rounded-md border border-input bg-background px-3 py-2 font-normal"
                    defaultValue={initial.description}
                    maxLength={10000}
                    name="description"
                />
            </label>
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                <button
                    className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-70"
                    disabled={pending}
                    type="submit">
                    {pending ? (
                        <LoaderCircle aria-hidden="true" className="size-4 motion-reduce:animate-none" />
                    ) : (
                        <Save aria-hidden="true" className="size-4" />
                    )}
                    {pending ? copy.common.saving : copy.form.save}
                </button>
                <FormNotice copy={copy} state={state} />
            </div>
        </form>
    );
}

export function CourseVersionInfoForm({
    versionId,
    initial,
    copy,
}: {
    versionId: string;
    initial: { title: string; description: string };
    copy: CourseCopy;
}) {
    const [state, action, pending] = useActionState(saveCourseVersionAction, {});
    return (
        <form action={action} className="grid gap-4 sm:grid-cols-2">
            <input name="versionId" type="hidden" value={versionId} />
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.versionForm.title}
                <input
                    className="min-h-11 rounded-md border border-input bg-background px-3 font-normal"
                    defaultValue={initial.title}
                    maxLength={180}
                    name="title"
                    required
                />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium sm:col-span-2">
                {copy.versionForm.description}
                <textarea
                    className="min-h-28 rounded-md border border-input bg-background px-3 py-2 font-normal"
                    defaultValue={initial.description}
                    maxLength={10000}
                    name="description"
                />
            </label>
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                <button
                    className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-70"
                    disabled={pending}
                    type="submit">
                    {pending ? (
                        <LoaderCircle aria-hidden="true" className="size-4 motion-reduce:animate-none" />
                    ) : (
                        <Save aria-hidden="true" className="size-4" />
                    )}
                    {pending ? copy.common.saving : copy.versionForm.save}
                </button>
                <FormNotice copy={copy} state={state} />
            </div>
        </form>
    );
}

export function CreateVersionForm({
    courseId,
    initialTitle,
    copy,
}: {
    courseId: string;
    initialTitle: string;
    copy: CourseCopy;
}) {
    const [state, action, pending] = useActionState(createCourseVersionAction, {});
    return (
        <form action={action} className="grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
            <input name="courseId" type="hidden" value={courseId} />
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.versionForm.title}
                <input
                    className="min-h-11 rounded-md border border-input bg-background px-3 font-normal"
                    defaultValue={initialTitle}
                    maxLength={180}
                    name="title"
                    required
                />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium sm:col-span-2">
                {copy.versionForm.description}
                <textarea
                    className="min-h-20 rounded-md border border-input bg-background px-3 py-2 font-normal"
                    maxLength={10000}
                    name="description"
                />
            </label>
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                <button
                    className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-card px-4 text-sm font-semibold hover:bg-muted disabled:opacity-70"
                    disabled={pending}
                    type="submit">
                    {pending ? (
                        <LoaderCircle aria-hidden="true" className="size-4 motion-reduce:animate-none" />
                    ) : (
                        <Save aria-hidden="true" className="size-4" />
                    )}
                    {pending ? copy.common.saving : copy.versionForm.start}
                </button>
                <FormNotice copy={copy} state={state} />
            </div>
        </form>
    );
}

export function LessonForm({
    versionId,
    lesson,
    position,
    copy,
}: {
    versionId: string;
    lesson?: {
        id: string;
        slug: string;
        title: string;
        content_markdown: string;
        position: number;
        required: boolean;
        available_from: string | null;
    };
    position: number;
    copy: CourseCopy;
}) {
    const [state, action, pending] = useActionState(saveLessonAction, {});
    return (
        <form action={action} className="flex flex-col gap-3 border-t border-border py-4">
            <input name="versionId" type="hidden" value={versionId} />
            <input name="lessonId" type="hidden" value={lesson?.id ?? ""} />
            <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-2 text-sm font-medium">
                    {copy.lessonForm.title}
                    <input
                        className="min-h-11 rounded-md border border-input bg-background px-3 font-normal"
                        defaultValue={lesson?.title ?? ""}
                        maxLength={180}
                        name="title"
                        required
                    />
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium">
                    {copy.lessonForm.slug}
                    <input
                        className="min-h-11 rounded-md border border-input bg-background px-3 font-mono font-normal"
                        defaultValue={lesson?.slug ?? "lesson-1"}
                        maxLength={100}
                        name="slug"
                        pattern="[a-z0-9-]{2,100}"
                        required
                    />
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium">
                    {copy.lessonForm.position}
                    <input
                        className="min-h-11 rounded-md border border-input bg-background px-3 font-normal"
                        defaultValue={lesson?.position ?? position}
                        min="0"
                        name="position"
                        type="number"
                    />
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium">
                    {copy.lessonForm.availableFrom}
                    <input
                        className="min-h-11 rounded-md border border-input bg-background px-3 font-normal"
                        defaultValue={lesson?.available_from?.slice(0, 16) ?? ""}
                        name="availableFrom"
                        type="datetime-local"
                    />
                </label>
            </div>
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.lessonForm.content}
                <textarea
                    className="min-h-52 rounded-md border border-input bg-background px-3 py-2 font-mono text-sm leading-6 font-normal"
                    defaultValue={lesson?.content_markdown ?? ""}
                    maxLength={250000}
                    name="content"
                    required
                />
            </label>
            <label className="flex min-h-11 items-center gap-3 text-sm">
                <input
                    className="size-4 accent-primary"
                    defaultChecked={lesson?.required ?? true}
                    name="required"
                    type="checkbox"
                />
                {copy.lessonForm.required}
            </label>
            <details className="border-t border-border pt-2">
                <summary className="inline-flex min-h-10 cursor-pointer items-center text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-ring">
                    {copy.lessonForm.preview}
                </summary>
                <div className="mt-2 rounded-md border border-border p-4">
                    <MarkdownPreview source={lesson?.content_markdown ?? ""} />
                </div>
            </details>
            <div className="flex flex-wrap items-center gap-3">
                <button
                    className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-card px-4 text-sm font-semibold hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-70"
                    disabled={pending}
                    type="submit">
                    {pending ? (
                        <LoaderCircle aria-hidden="true" className="size-4 motion-reduce:animate-none" />
                    ) : (
                        <Save aria-hidden="true" className="size-4" />
                    )}
                    {pending ? copy.common.saving : copy.lessonForm.save}
                </button>
                <FormNotice copy={copy} state={state} />
            </div>
        </form>
    );
}

export function LessonCheckForm({
    versionId,
    lessonId,
    check,
    copy,
}: {
    versionId: string;
    lessonId: string;
    check?: {
        id: string;
        title: string;
        passing_score: number;
        questions: {
            id: string;
            kind: string;
            prompt_markdown: string;
            options: { id: string; label: string }[];
            points: number;
            position: number;
            correct_answer: unknown;
        }[];
    };
    copy: CourseCopy;
}) {
    const [state, action, pending] = useActionState(saveLessonCheckAction, {});
    const questions = check?.questions.map((question) => ({
        kind: question.kind,
        prompt: question.prompt_markdown,
        options: question.options,
        points: question.points,
        correctAnswer: question.correct_answer,
    })) ?? [
        {
            kind: "single_choice",
            prompt: "",
            options: [
                { id: "a", label: "" },
                { id: "b", label: "" },
            ],
            points: 1,
            correctAnswer: "a",
        },
    ];
    return (
        <form action={action} className="flex flex-col gap-3 border-t border-border py-4">
            <input name="versionId" type="hidden" value={versionId} />
            <input name="lessonId" type="hidden" value={lessonId} />
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.checkForm.title}
                <input
                    className="min-h-11 rounded-md border border-input bg-background px-3 font-normal"
                    defaultValue={check?.title ?? copy.checkForm.template}
                    maxLength={180}
                    name="title"
                    required
                />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.checkForm.passingScore}
                <input
                    className="min-h-11 w-36 rounded-md border border-input bg-background px-3 font-normal"
                    defaultValue={check?.passing_score ?? 100}
                    max="100"
                    min="0"
                    name="passingScore"
                    step="0.01"
                    type="number"
                />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.checkForm.template}
                <textarea
                    className="min-h-48 rounded-md border border-input bg-background px-3 py-2 font-mono text-xs leading-5 font-normal"
                    defaultValue={JSON.stringify(questions, null, 2)}
                    maxLength={32768}
                    name="questions"
                    required
                />
            </label>
            <div className="flex flex-wrap items-center gap-3">
                <button
                    className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-card px-4 text-sm font-semibold hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-70"
                    disabled={pending}
                    type="submit">
                    {pending ? (
                        <LoaderCircle aria-hidden="true" className="size-4 motion-reduce:animate-none" />
                    ) : (
                        <Save aria-hidden="true" className="size-4" />
                    )}
                    {pending ? copy.common.saving : copy.checkForm.save}
                </button>
                <FormNotice copy={copy} state={state} />
            </div>
        </form>
    );
}

export function TaskForm({
    versionId,
    task,
    position,
    copy,
}: {
    versionId: string;
    task?: {
        id: string;
        slug: string;
        title: string;
        instructions_markdown: string;
        required: boolean;
        position: number;
        environment_key: string | null;
        notebook_template: unknown;
        test_config: unknown;
        grading_rubric: unknown;
        available_from: string | null;
        due_at: string | null;
        auto_test_weight: number;
        manual_weight: number;
        passing_score: number;
        minimum_auto_score: number | null;
        minimum_manual_score: number | null;
    };
    position: number;
    copy: CourseCopy;
}) {
    const [state, action, pending] = useActionState(saveTaskAction, {});
    const template = task?.notebook_template ?? {
        cells: [
            {
                id: "answer",
                cell_type: "code",
                metadata: { zentrix: { editable: true } },
                source: "",
                outputs: [],
                execution_count: null,
            },
        ],
        metadata: {},
        nbformat: 4,
        nbformat_minor: 5,
    };
    const testConfig = task?.test_config ?? {
        mode: "io",
        tests: [{ visibility: "public", points: 100, input: "", expectedOutput: "" }],
    };
    const gradingRubric = task?.grading_rubric ?? {
        criteria: [
            { id: "correctness", label: "Correctness", max_score: 70 },
            { id: "quality", label: "Code quality", max_score: 30 },
        ],
    };
    return (
        <form action={action} className="flex flex-col gap-3 border-t border-border py-4">
            <input name="versionId" type="hidden" value={versionId} />
            <input name="taskId" type="hidden" value={task?.id ?? ""} />
            <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-2 text-sm font-medium">
                    {copy.taskForm.title}
                    <input
                        className="min-h-11 rounded-md border border-input bg-background px-3 font-normal"
                        defaultValue={task?.title ?? ""}
                        maxLength={180}
                        name="title"
                        required
                    />
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium">
                    {copy.taskForm.slug}
                    <input
                        className="min-h-11 rounded-md border border-input bg-background px-3 font-mono font-normal"
                        defaultValue={task?.slug ?? "practice-1"}
                        maxLength={100}
                        name="slug"
                        pattern="[a-z0-9-]{2,100}"
                        required
                    />
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium">
                    {copy.taskForm.position}
                    <input
                        className="min-h-11 rounded-md border border-input bg-background px-3 font-normal"
                        defaultValue={task?.position ?? position}
                        min="0"
                        name="position"
                        type="number"
                    />
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium">
                    {copy.taskForm.environment}
                    <input
                        className="min-h-11 rounded-md border border-input bg-background px-3 font-mono font-normal"
                        defaultValue={task?.environment_key ?? "python-basic-pytest-v1"}
                        maxLength={100}
                        name="environmentKey"
                        required
                    />
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium">
                    {copy.taskForm.availableFrom}
                    <input
                        className="min-h-11 rounded-md border border-input bg-background px-3 font-normal"
                        defaultValue={task?.available_from?.slice(0, 16) ?? ""}
                        name="availableFrom"
                        type="datetime-local"
                    />
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium">
                    {copy.taskForm.dueAt}
                    <input
                        className="min-h-11 rounded-md border border-input bg-background px-3 font-normal"
                        defaultValue={task?.due_at?.slice(0, 16) ?? ""}
                        name="dueAt"
                        type="datetime-local"
                    />
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium">
                    {copy.taskForm.autoWeight}
                    <input
                        className="min-h-11 rounded-md border border-input bg-background px-3 font-normal"
                        defaultValue={task?.auto_test_weight ?? 50}
                        max="100"
                        min="0"
                        name="autoTestWeight"
                        step="1"
                        type="number"
                    />
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium">
                    {copy.taskForm.manualWeight}
                    <input
                        className="min-h-11 rounded-md border border-input bg-background px-3 font-normal"
                        defaultValue={task?.manual_weight ?? 50}
                        max="100"
                        min="0"
                        name="manualWeight"
                        step="1"
                        type="number"
                    />
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium">
                    {copy.taskForm.passingScore}
                    <input
                        className="min-h-11 w-36 rounded-md border border-input bg-background px-3 font-normal"
                        defaultValue={task?.passing_score ?? 60}
                        max="100"
                        min="0"
                        name="passingScore"
                        step="1"
                        type="number"
                    />
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium">
                    {copy.taskForm.minimumAutoScore}
                    <input
                        className="min-h-11 w-36 rounded-md border border-input bg-background px-3 font-normal"
                        defaultValue={task?.minimum_auto_score ?? ""}
                        max="100"
                        min="0"
                        name="minimumAutoScore"
                        step="1"
                        type="number"
                    />
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium">
                    {copy.taskForm.minimumManualScore}
                    <input
                        className="min-h-11 w-36 rounded-md border border-input bg-background px-3 font-normal"
                        defaultValue={task?.minimum_manual_score ?? ""}
                        max="100"
                        min="0"
                        name="minimumManualScore"
                        step="1"
                        type="number"
                    />
                </label>
            </div>
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.taskForm.instructions}
                <textarea
                    className="min-h-32 rounded-md border border-input bg-background px-3 py-2 font-mono text-sm leading-6 font-normal"
                    defaultValue={task?.instructions_markdown ?? ""}
                    maxLength={100000}
                    name="instructions"
                />
            </label>
            <details className="border-t border-border pt-2">
                <summary className="inline-flex min-h-10 cursor-pointer items-center text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-ring">
                    {copy.taskForm.preview}
                </summary>
                <div className="mt-2 rounded-md border border-border p-4">
                    <MarkdownPreview source={task?.instructions_markdown ?? ""} />
                </div>
            </details>
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.taskForm.template}
                <textarea
                    className="min-h-48 rounded-md border border-input bg-background px-3 py-2 font-mono text-xs leading-5 font-normal"
                    defaultValue={JSON.stringify(template, null, 2)}
                    maxLength={32768}
                    name="template"
                    required
                />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.taskForm.testConfig}
                <textarea
                    className="min-h-52 rounded-md border border-input bg-background px-3 py-2 font-mono text-xs leading-5 font-normal"
                    defaultValue={JSON.stringify(testConfig, null, 2)}
                    maxLength={262144}
                    name="testConfig"
                    required
                />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.taskForm.rubric}
                <textarea
                    className="min-h-32 rounded-md border border-input bg-background px-3 py-2 font-mono text-xs leading-5 font-normal"
                    defaultValue={JSON.stringify(gradingRubric, null, 2)}
                    maxLength={32768}
                    name="gradingRubric"
                    required
                />
            </label>
            <label className="flex min-h-11 items-center gap-3 text-sm">
                <input
                    className="size-4 accent-primary"
                    defaultChecked={task?.required ?? true}
                    name="required"
                    type="checkbox"
                />
                {copy.taskForm.required}
            </label>
            <div className="flex flex-wrap items-center gap-3">
                <button
                    className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-card px-4 text-sm font-semibold hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-70"
                    disabled={pending}
                    type="submit">
                    {pending ? (
                        <LoaderCircle aria-hidden="true" className="size-4 motion-reduce:animate-none" />
                    ) : (
                        <Save aria-hidden="true" className="size-4" />
                    )}
                    {pending ? copy.common.saving : copy.taskForm.save}
                </button>
                <FormNotice copy={copy} state={state} />
            </div>
        </form>
    );
}

export function SubmitReviewForm({ courseId, copy }: { courseId: string; copy: CourseCopy }) {
    const [state, action, pending] = useActionState(submitCourseAction, {});
    return (
        <form action={action} className="flex flex-wrap items-center gap-3">
            <input name="courseId" type="hidden" value={courseId} />
            <button
                className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-70"
                disabled={pending}
                type="submit">
                {pending ? copy.common.saving : copy.submitReview}
            </button>
            <FormNotice copy={copy} state={state} />
        </form>
    );
}
