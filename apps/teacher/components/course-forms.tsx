"use client";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@zentrix/ui/components/collapsible";
import { FieldGroup, FieldLabel } from "@zentrix/ui/components/field";
import { Alert, AlertDescription } from "@zentrix/ui/components/alert";
import { Card, CardContent } from "@zentrix/ui/components/card";
import { Checkbox } from "@zentrix/ui/components/checkbox";
import { Button } from "@zentrix/ui/components/button";
import { Input } from "@zentrix/ui/components/input";
import { Spinner } from "@zentrix/ui/components/spinner";
import { Textarea } from "@zentrix/ui/components/textarea";
import { Save } from "lucide-react";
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
            <Alert variant="destructive" role="alert">
                <AlertDescription>{copy.common.saveFailed}</AlertDescription>
            </Alert>
        );
    if (state.success)
        return (
            <Alert role="status" aria-live="polite">
                <AlertDescription>{copy.success}</AlertDescription>
            </Alert>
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
        <form action={action}>
            <FieldGroup className="grid gap-4 sm:grid-cols-2">
                <input name="courseId" type="hidden" value={courseId} />
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                    {copy.form.title}
                    <Input className="min-h-11" defaultValue={initial.title} maxLength={180} name="title" required />
                </FieldLabel>
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                    {copy.form.slug}
                    <Input
                        className="min-h-11 font-mono"
                        defaultValue={initial.slug}
                        maxLength={100}
                        name="slug"
                        pattern="[a-z0-9\-]{2,100}"
                        required
                    />
                </FieldLabel>
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium sm:col-span-2">
                    {copy.form.summary}
                    <Textarea className="min-h-20" defaultValue={initial.summary} maxLength={4000} name="summary" />
                </FieldLabel>
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                    {copy.form.versionTitle}
                    <Input
                        className="min-h-11"
                        defaultValue={initial.versionTitle}
                        maxLength={180}
                        name="versionTitle"
                        required
                    />
                </FieldLabel>
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium sm:col-span-2">
                    {copy.form.description}
                    <Textarea className="min-h-28" defaultValue={initial.description} maxLength={10000} name="description" />
                </FieldLabel>
                <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                    <Button className="min-h-11" disabled={pending} type="submit">
                        {pending ? (
                            <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
                        ) : (
                            <Save aria-hidden="true" data-icon="inline-start" />
                        )}
                        {pending ? copy.common.saving : copy.form.save}
                    </Button>
                    <FormNotice copy={copy} state={state} />
                </div>
            </FieldGroup>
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
        <form action={action}>
            <FieldGroup className="grid gap-4 sm:grid-cols-2">
                <input name="versionId" type="hidden" value={versionId} />
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                    {copy.versionForm.title}
                    <Input className="min-h-11" defaultValue={initial.title} maxLength={180} name="title" required />
                </FieldLabel>
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium sm:col-span-2">
                    {copy.versionForm.description}
                    <Textarea className="min-h-28" defaultValue={initial.description} maxLength={10000} name="description" />
                </FieldLabel>
                <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                    <Button className="min-h-11" disabled={pending} type="submit">
                        {pending ? (
                            <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
                        ) : (
                            <Save aria-hidden="true" data-icon="inline-start" />
                        )}
                        {pending ? copy.common.saving : copy.versionForm.save}
                    </Button>
                    <FormNotice copy={copy} state={state} />
                </div>
            </FieldGroup>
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
        <form action={action}>
            <FieldGroup className="grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
                <input name="courseId" type="hidden" value={courseId} />
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                    {copy.versionForm.title}
                    <Input className="min-h-11" defaultValue={initialTitle} maxLength={180} name="title" required />
                </FieldLabel>
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium sm:col-span-2">
                    {copy.versionForm.description}
                    <Textarea className="min-h-20" maxLength={10000} name="description" />
                </FieldLabel>
                <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                    <Button variant="outline" className="min-h-11" disabled={pending} type="submit">
                        {pending ? (
                            <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
                        ) : (
                            <Save aria-hidden="true" data-icon="inline-start" />
                        )}
                        {pending ? copy.common.saving : copy.versionForm.start}
                    </Button>
                    <FormNotice copy={copy} state={state} />
                </div>
            </FieldGroup>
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
        <form action={action}>
            <FieldGroup className="flex flex-col gap-3 border-t border-border py-4">
                <input name="versionId" type="hidden" value={versionId} />
                <input name="lessonId" type="hidden" value={lesson?.id ?? ""} />
                <div className="grid gap-3 sm:grid-cols-2">
                    <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                        {copy.lessonForm.title}
                        <Input className="min-h-11" defaultValue={lesson?.title ?? ""} maxLength={180} name="title" required />
                    </FieldLabel>
                    <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                        {copy.lessonForm.slug}
                        <Input
                            className="min-h-11 font-mono"
                            defaultValue={lesson?.slug ?? "lesson-1"}
                            maxLength={100}
                            name="slug"
                            pattern="[a-z0-9\-]{2,100}"
                            required
                        />
                    </FieldLabel>
                    <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                        {copy.lessonForm.position}
                        <Input
                            className="min-h-11"
                            defaultValue={lesson?.position ?? position}
                            min="0"
                            name="position"
                            type="number"
                        />
                    </FieldLabel>
                    <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                        {copy.lessonForm.availableFrom}
                        <Input
                            className="min-h-11"
                            defaultValue={lesson?.available_from?.slice(0, 16) ?? ""}
                            name="availableFrom"
                            type="datetime-local"
                        />
                    </FieldLabel>
                </div>
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                    {copy.lessonForm.content}
                    <Textarea
                        className="min-h-52 font-mono"
                        defaultValue={lesson?.content_markdown ?? ""}
                        maxLength={250000}
                        name="content"
                        required
                    />
                </FieldLabel>
                <FieldLabel className="flex min-h-11 items-center gap-3 text-sm">
                    <Checkbox defaultChecked={lesson?.required ?? true} name="required" value="on" />
                    {copy.lessonForm.required}
                </FieldLabel>
                <Collapsible className="border-t border-border pt-2">
                    <CollapsibleTrigger render={<Button variant="ghost" className="min-h-10" />}>
                        {copy.lessonForm.preview}
                    </CollapsibleTrigger>
                    <CollapsibleContent keepMounted>
                        <Card className="mt-2">
                            <CardContent>
                                <MarkdownPreview source={lesson?.content_markdown ?? ""} />
                            </CardContent>
                        </Card>
                    </CollapsibleContent>
                </Collapsible>
                <div className="flex flex-wrap items-center gap-3">
                    <Button variant="outline" className="min-h-11" disabled={pending} type="submit">
                        {pending ? (
                            <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
                        ) : (
                            <Save aria-hidden="true" data-icon="inline-start" />
                        )}
                        {pending ? copy.common.saving : copy.lessonForm.save}
                    </Button>
                    <FormNotice copy={copy} state={state} />
                </div>
            </FieldGroup>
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
        <form action={action}>
            <FieldGroup className="flex flex-col gap-3 border-t border-border py-4">
                <input name="versionId" type="hidden" value={versionId} />
                <input name="lessonId" type="hidden" value={lessonId} />
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                    {copy.checkForm.title}
                    <Input
                        className="min-h-11"
                        defaultValue={check?.title ?? copy.checkForm.template}
                        maxLength={180}
                        name="title"
                        required
                    />
                </FieldLabel>
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                    {copy.checkForm.passingScore}
                    <Input
                        className="min-h-11 w-36"
                        defaultValue={check?.passing_score ?? 100}
                        max="100"
                        min="0"
                        name="passingScore"
                        step="0.01"
                        type="number"
                    />
                </FieldLabel>
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                    {copy.checkForm.template}
                    <Textarea
                        className="min-h-48 font-mono"
                        defaultValue={JSON.stringify(questions, null, 2)}
                        maxLength={32768}
                        name="questions"
                        required
                    />
                </FieldLabel>
                <div className="flex flex-wrap items-center gap-3">
                    <Button variant="outline" className="min-h-11" disabled={pending} type="submit">
                        {pending ? (
                            <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
                        ) : (
                            <Save aria-hidden="true" data-icon="inline-start" />
                        )}
                        {pending ? copy.common.saving : copy.checkForm.save}
                    </Button>
                    <FormNotice copy={copy} state={state} />
                </div>
            </FieldGroup>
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
        <form action={action}>
            <FieldGroup className="flex flex-col gap-3 border-t border-border py-4">
                <input name="versionId" type="hidden" value={versionId} />
                <input name="taskId" type="hidden" value={task?.id ?? ""} />
                <div className="grid gap-3 sm:grid-cols-2">
                    <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                        {copy.taskForm.title}
                        <Input className="min-h-11" defaultValue={task?.title ?? ""} maxLength={180} name="title" required />
                    </FieldLabel>
                    <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                        {copy.taskForm.slug}
                        <Input
                            className="min-h-11 font-mono"
                            defaultValue={task?.slug ?? "practice-1"}
                            maxLength={100}
                            name="slug"
                            pattern="[a-z0-9\-]{2,100}"
                            required
                        />
                    </FieldLabel>
                    <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                        {copy.taskForm.position}
                        <Input
                            className="min-h-11"
                            defaultValue={task?.position ?? position}
                            min="0"
                            name="position"
                            type="number"
                        />
                    </FieldLabel>
                    <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                        {copy.taskForm.environment}
                        <Input
                            className="min-h-11 font-mono"
                            defaultValue={task?.environment_key ?? "python-basic-pytest-v1"}
                            maxLength={100}
                            name="environmentKey"
                            required
                        />
                    </FieldLabel>
                    <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                        {copy.taskForm.availableFrom}
                        <Input
                            className="min-h-11"
                            defaultValue={task?.available_from?.slice(0, 16) ?? ""}
                            name="availableFrom"
                            type="datetime-local"
                        />
                    </FieldLabel>
                    <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                        {copy.taskForm.dueAt}
                        <Input
                            className="min-h-11"
                            defaultValue={task?.due_at?.slice(0, 16) ?? ""}
                            name="dueAt"
                            type="datetime-local"
                        />
                    </FieldLabel>
                    <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                        {copy.taskForm.autoWeight}
                        <Input
                            className="min-h-11"
                            defaultValue={task?.auto_test_weight ?? 50}
                            max="100"
                            min="0"
                            name="autoTestWeight"
                            step="1"
                            type="number"
                        />
                    </FieldLabel>
                    <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                        {copy.taskForm.manualWeight}
                        <Input
                            className="min-h-11"
                            defaultValue={task?.manual_weight ?? 50}
                            max="100"
                            min="0"
                            name="manualWeight"
                            step="1"
                            type="number"
                        />
                    </FieldLabel>
                    <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                        {copy.taskForm.passingScore}
                        <Input
                            className="min-h-11 w-36"
                            defaultValue={task?.passing_score ?? 60}
                            max="100"
                            min="0"
                            name="passingScore"
                            step="1"
                            type="number"
                        />
                    </FieldLabel>
                    <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                        {copy.taskForm.minimumAutoScore}
                        <Input
                            className="min-h-11 w-36"
                            defaultValue={task?.minimum_auto_score ?? ""}
                            max="100"
                            min="0"
                            name="minimumAutoScore"
                            step="1"
                            type="number"
                        />
                    </FieldLabel>
                    <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                        {copy.taskForm.minimumManualScore}
                        <Input
                            className="min-h-11 w-36"
                            defaultValue={task?.minimum_manual_score ?? ""}
                            max="100"
                            min="0"
                            name="minimumManualScore"
                            step="1"
                            type="number"
                        />
                    </FieldLabel>
                </div>
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                    {copy.taskForm.instructions}
                    <Textarea
                        className="min-h-32 font-mono"
                        defaultValue={task?.instructions_markdown ?? ""}
                        maxLength={100000}
                        name="instructions"
                    />
                </FieldLabel>
                <Collapsible className="border-t border-border pt-2">
                    <CollapsibleTrigger render={<Button variant="ghost" className="min-h-10" />}>
                        {copy.taskForm.preview}
                    </CollapsibleTrigger>
                    <CollapsibleContent keepMounted>
                        <Card className="mt-2">
                            <CardContent>
                                <MarkdownPreview source={task?.instructions_markdown ?? ""} />
                            </CardContent>
                        </Card>
                    </CollapsibleContent>
                </Collapsible>
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                    {copy.taskForm.template}
                    <Textarea
                        className="min-h-48 font-mono"
                        defaultValue={JSON.stringify(template, null, 2)}
                        maxLength={32768}
                        name="template"
                        required
                    />
                </FieldLabel>
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                    {copy.taskForm.testConfig}
                    <Textarea
                        className="min-h-52 font-mono"
                        defaultValue={JSON.stringify(testConfig, null, 2)}
                        maxLength={262144}
                        name="testConfig"
                        required
                    />
                </FieldLabel>
                <FieldLabel className="flex w-full flex-col gap-2 text-sm font-medium">
                    {copy.taskForm.rubric}
                    <Textarea
                        className="min-h-32 font-mono"
                        defaultValue={JSON.stringify(gradingRubric, null, 2)}
                        maxLength={32768}
                        name="gradingRubric"
                        required
                    />
                </FieldLabel>
                <FieldLabel className="flex min-h-11 items-center gap-3 text-sm">
                    <Checkbox defaultChecked={task?.required ?? true} name="required" value="on" />
                    {copy.taskForm.required}
                </FieldLabel>
                <div className="flex flex-wrap items-center gap-3">
                    <Button variant="outline" className="min-h-11" disabled={pending} type="submit">
                        {pending ? (
                            <Spinner aria-hidden="true" data-icon="inline-start" className="motion-reduce:animate-none" />
                        ) : (
                            <Save aria-hidden="true" data-icon="inline-start" />
                        )}
                        {pending ? copy.common.saving : copy.taskForm.save}
                    </Button>
                    <FormNotice copy={copy} state={state} />
                </div>
            </FieldGroup>
        </form>
    );
}

export function SubmitReviewForm({ courseId, copy }: { courseId: string; copy: CourseCopy }) {
    const [state, action, pending] = useActionState(submitCourseAction, {});
    return (
        <form action={action} className="flex flex-wrap items-center gap-3">
            <input name="courseId" type="hidden" value={courseId} />
            <Button className="min-h-11" disabled={pending} type="submit">
                {pending ? copy.common.saving : copy.submitReview}
            </Button>
            <FormNotice copy={copy} state={state} />
        </form>
    );
}
