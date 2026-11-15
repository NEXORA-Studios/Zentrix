"use client";

import { LoaderCircle, Plus, Save } from "lucide-react";
import { useActionState, useState } from "react";
import { createOfferingAction, saveOfferingRulesAction, type TeacherMutationState } from "@/app/actions/teaching";
import { messages } from "@/lib/messages";

type VersionOption = { id: string; title: string; courseTitle: string; versionNumber: number };
type LessonRule = { lessonId: string; slug: string; title: string; opensAt: string | null };
type TaskRule = { taskId: string; slug: string; title: string; availableFrom: string | null; dueAt: string | null };

type Copy = (typeof messages)["zh-CN"];

function notice(state: TeacherMutationState, copy: Copy) {
    if (state.status === "saved")
        return (
            <p aria-live="polite" className="text-sm text-primary" role="status">
                {copy.common.saved}
            </p>
        );
    if (state.status === "error")
        return (
            <p className="text-sm text-destructive" role="alert">
                {copy.common.saveFailed}
            </p>
        );
    return null;
}

export function CreateOfferingForm({
    classId,
    timezone,
    versions,
    copy,
}: {
    classId: string;
    timezone: string;
    versions: VersionOption[];
    copy: Copy;
}) {
    const [state, action, pending] = useActionState(createOfferingAction, {});
    return (
        <form
            action={action}
            className="grid gap-3 border-t border-border py-4 sm:grid-cols-[minmax(10rem,1fr)_minmax(12rem,1fr)_auto] sm:items-end">
            <input name="classId" type="hidden" value={classId} />
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.classesPage.offeringName}
                <input
                    className="min-h-11 rounded-md border border-input bg-background px-3 font-normal"
                    maxLength={180}
                    name="name"
                    required
                />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.classesPage.courseVersion}
                <select
                    className="min-h-11 rounded-md border border-input bg-background px-3 font-normal"
                    defaultValue=""
                    name="versionId"
                    required>
                    <option disabled value="">
                        {copy.classesPage.courseVersion}
                    </option>
                    {versions.map((version) => (
                        <option key={version.id} value={version.id}>
                            {version.courseTitle} · {version.title} · v{version.versionNumber}
                        </option>
                    ))}
                </select>
            </label>
            <input name="timezone" type="hidden" value={timezone} />
            <button
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-70"
                disabled={pending || versions.length === 0}
                type="submit">
                {pending ? (
                    <LoaderCircle aria-hidden="true" className="size-4 motion-reduce:animate-none" />
                ) : (
                    <Plus aria-hidden="true" className="size-4" />
                )}
                {pending ? copy.common.saving : copy.classesPage.create}
            </button>
            <div className="sm:col-span-3">{notice(state, copy)}</div>
        </form>
    );
}

function dateParts(date: Date, timezone: string) {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
    }).formatToParts(date);
    return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

function toLocalInput(value: string | null, timezone: string) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const parts = dateParts(date, timezone);
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

function toUtcIso(value: string, timezone: string) {
    if (!value) return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
    if (!match) return null;
    const [, year, month, day, hour, minute] = match;
    const desiredUtc = Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute));
    let candidate = desiredUtc;
    for (let attempt = 0; attempt < 3; attempt += 1) {
        const parts = dateParts(new Date(candidate), timezone);
        const observedUtc = Date.UTC(
            Number(parts.year),
            Number(parts.month) - 1,
            Number(parts.day),
            Number(parts.hour),
            Number(parts.minute)
        );
        const correction = desiredUtc - observedUtc;
        candidate += correction;
        if (correction === 0) break;
    }
    return new Date(candidate).toISOString();
}

export function OfferingRulesForm({
    offeringId,
    lessons,
    tasks,
    timezone,
    copy,
}: {
    offeringId: string;
    lessons: LessonRule[];
    tasks: TaskRule[];
    timezone: string;
    copy: Copy;
}) {
    const [state, action, pending] = useActionState(saveOfferingRulesAction, {});
    const [lessonValues, setLessonValues] = useState(() =>
        Object.fromEntries(lessons.map((lesson) => [lesson.lessonId, toLocalInput(lesson.opensAt, timezone)]))
    );
    const [taskValues, setTaskValues] = useState<Record<string, { open: string; due: string }>>(() =>
        Object.fromEntries(
            tasks.map((task) => [
                task.taskId,
                { open: toLocalInput(task.availableFrom, timezone), due: toLocalInput(task.dueAt, timezone) },
            ])
        )
    );
    const lessonRules = lessons.map((lesson) => ({
        lessonId: lesson.lessonId,
        openAt: toUtcIso(lessonValues[lesson.lessonId] ?? "", timezone),
    }));
    const taskRules = tasks.map((task) => ({
        taskId: task.taskId,
        availableFrom: toUtcIso(taskValues[task.taskId]?.open ?? "", timezone),
        dueAt: toUtcIso(taskValues[task.taskId]?.due ?? "", timezone),
    }));

    return (
        <form action={action} className="flex flex-col gap-5 border-t border-border pt-4">
            <input name="offeringId" type="hidden" value={offeringId} />
            <input name="lessonRules" type="hidden" value={JSON.stringify(lessonRules)} />
            <input name="taskRules" type="hidden" value={JSON.stringify(taskRules)} />
            <p className="text-xs text-muted-foreground">
                {copy.classesPage.timezone}: {timezone}
            </p>
            {lessons.length ? (
                <fieldset className="flex flex-col">
                    <legend className="mb-2 text-sm font-semibold">{copy.coursesPage.lessons}</legend>
                    {lessons.map((lesson) => (
                        <label
                            className="grid gap-2 border-t border-border py-3 text-sm sm:grid-cols-[minmax(10rem,1fr)_minmax(12rem,18rem)] sm:items-center"
                            key={lesson.lessonId}>
                            <span>
                                {lesson.title}
                                <span className="ml-2 text-xs text-muted-foreground">{lesson.slug}</span>
                            </span>
                            <span className="flex flex-col gap-1">
                                {copy.classesPage.openAt}
                                <input
                                    className="min-h-10 rounded-md border border-input bg-background px-2 font-normal"
                                    onChange={(event) =>
                                        setLessonValues((current) => ({ ...current, [lesson.lessonId]: event.target.value }))
                                    }
                                    type="datetime-local"
                                    value={lessonValues[lesson.lessonId] ?? ""}
                                />
                            </span>
                        </label>
                    ))}
                </fieldset>
            ) : null}
            {tasks.length ? (
                <fieldset className="flex flex-col">
                    <legend className="mb-2 text-sm font-semibold">{copy.coursesPage.tasks}</legend>
                    {tasks.map((task) => (
                        <div
                            className="grid gap-3 border-t border-border py-3 sm:grid-cols-[minmax(10rem,1fr)_repeat(2,minmax(11rem,1fr))] sm:items-center"
                            key={task.taskId}>
                            <span className="text-sm">
                                {task.title}
                                <span className="ml-2 text-xs text-muted-foreground">{task.slug}</span>
                            </span>
                            <label className="flex flex-col gap-1 text-sm">
                                {copy.classesPage.openAt}
                                <input
                                    className="min-h-10 rounded-md border border-input bg-background px-2 font-normal"
                                    onChange={(event) =>
                                        setTaskValues((current) => {
                                            const previous = current[task.taskId] ?? { open: "", due: "" };
                                            return { ...current, [task.taskId]: { ...previous, open: event.target.value } };
                                        })
                                    }
                                    type="datetime-local"
                                    value={taskValues[task.taskId]?.open ?? ""}
                                />
                            </label>
                            <label className="flex flex-col gap-1 text-sm">
                                {copy.classesPage.taskDue}
                                <input
                                    className="min-h-10 rounded-md border border-input bg-background px-2 font-normal"
                                    onChange={(event) =>
                                        setTaskValues((current) => {
                                            const previous = current[task.taskId] ?? { open: "", due: "" };
                                            return { ...current, [task.taskId]: { ...previous, due: event.target.value } };
                                        })
                                    }
                                    type="datetime-local"
                                    value={taskValues[task.taskId]?.due ?? ""}
                                />
                            </label>
                        </div>
                    ))}
                </fieldset>
            ) : null}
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
                    {pending ? copy.common.saving : copy.classesPage.saveRules}
                </button>
                {notice(state, copy)}
            </div>
        </form>
    );
}
