"use client";

import { useActionState, useId } from "react";
import { AlertTriangle, CalendarClock, Save } from "lucide-react";

import type { TeacherClassList } from "@zentrix/package-api_client/types";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription } from "@zentrix/package-shadcn_ui/components/alert";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@zentrix/package-shadcn_ui/components/field";
import { Input } from "@zentrix/package-shadcn_ui/components/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@zentrix/package-shadcn_ui/components/select";
import { Spinner } from "@zentrix/package-shadcn_ui/components/spinner";
import { Button } from "@zentrix/package-shadcn_ui/components/button";
import { createOfferingAction, saveOfferingRulesAction } from "@/app/actions/teaching";
import { DateTimeField } from "@/components/datetime-field";

const TIMEZONES = [
    "Asia/Shanghai",
    "Asia/Hong_Kong",
    "Asia/Tokyo",
    "Asia/Singapore",
    "UTC",
    "America/Los_Angeles",
    "Europe/London",
];

type Offering = TeacherClassList["classes"][number]["offerings"][number];

export function OfferingRulesForm({ offering, classTimezone }: { offering: Offering; classTimezone: string }) {
    const fieldId = useId();
    const timeZone = offering.timezone || classTimezone;
    const [state, action, pending] = useActionState(
        async (_previous: Awaited<ReturnType<typeof saveOfferingRulesAction>>, formData: FormData) => {
            formData.set(
                "lessonRules",
                JSON.stringify(
                    offering.lessons.map((lesson) => ({
                        lessonId: lesson.lessonId,
                        openAt: String(formData.get(`lesson:${lesson.lessonId}`) ?? ""),
                    }))
                )
            );
            formData.set(
                "taskRules",
                JSON.stringify(
                    offering.tasks.map((task) => ({
                        taskId: task.taskId,
                        availableFrom: String(formData.get(`task-open:${task.taskId}`) ?? ""),
                        dueAt: String(formData.get(`task-due:${task.taskId}`) ?? ""),
                    }))
                )
            );
            return saveOfferingRulesAction(_previous, formData);
        },
        {}
    );

    return (
        <form action={action}>
            <FieldGroup className="gap-6">
                <input name="offeringId" type="hidden" value={offering.id} />
                {offering.lessons.length ? (
                    <div className="flex flex-col gap-3">
                        <p className="text-sm font-medium">章节开放时间</p>
                        <div className="grid gap-4 md:grid-cols-2">
                            {offering.lessons.map((lesson) => (
                                <div className="rounded-lg border p-3" key={lesson.lessonId}>
                                    <p className="mb-2 text-sm font-medium">{lesson.title}</p>
                                    <DateTimeField
                                        defaultValue={lesson.opensAt}
                                        id={`${fieldId}-lesson-${lesson.lessonId}`}
                                        label="本章节开放时间"
                                        name={`lesson:${lesson.lessonId}`}
                                        showHint={false}
                                        timeZone={timeZone}
                                    />
                                </div>
                            ))}
                        </div>
                    </div>
                ) : null}

                {offering.tasks.length ? (
                    <div className="flex flex-col gap-3 border-t pt-5">
                        <p className="text-sm font-medium">实训开放与截止时间</p>
                        <div className="grid gap-4 md:grid-cols-2">
                            {offering.tasks.map((task) => (
                                <div className="rounded-lg border p-3" key={task.taskId}>
                                    <p className="mb-2 text-sm font-medium">{task.title}</p>
                                    <div className="flex flex-col gap-4">
                                        <DateTimeField
                                            defaultValue={task.availableFrom}
                                            id={`${fieldId}-task-open-${task.taskId}`}
                                            label="开放时间"
                                            name={`task-open:${task.taskId}`}
                                            showHint={false}
                                            timeZone={timeZone}
                                        />
                                        <DateTimeField
                                            defaultValue={task.dueAt}
                                            id={`${fieldId}-task-due-${task.taskId}`}
                                            label="截止时间"
                                            name={`task-due:${task.taskId}`}
                                            showHint={false}
                                            timeZone={timeZone}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                ) : null}

                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                    <CalendarClock aria-hidden="true" />
                    时间按班级时区 <span className="font-medium text-foreground">{timeZone}</span> 解释，留空表示不限制。
                </p>

                {state.status === "error" ? (
                    <ToastAlert role="alert" variant="destructive">
                        <AlertTriangle aria-hidden="true" />
                        <AlertDescription>规则未保存，请检查时间设置后重试。</AlertDescription>
                    </ToastAlert>
                ) : state.status === "saved" ? (
                    <ToastAlert role="status">
                        <AlertDescription>安排规则已保存。</AlertDescription>
                    </ToastAlert>
                ) : null}

                <Button className="min-h-11 w-fit" disabled={pending} type="submit">
                    {pending ? (
                        <Spinner aria-hidden="true" data-icon="inline-start" />
                    ) : (
                        <Save aria-hidden="true" data-icon="inline-start" />
                    )}
                    {pending ? "正在保存…" : "保存安排规则"}
                </Button>
            </FieldGroup>
        </form>
    );
}

export function CreateOfferingForm({
    classId,
    defaultTimezone,
    versions,
}: {
    classId: string;
    defaultTimezone: string;
    versions: TeacherClassList["assignableVersions"];
}) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(createOfferingAction, {});

    return (
        <form action={action}>
            <FieldGroup className="gap-5">
                <input name="classId" type="hidden" value={classId} />
                <div className="grid gap-5 sm:grid-cols-2">
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-name`}>安排名称</FieldLabel>
                        <Input
                            className="min-h-11"
                            id={`${fieldId}-name`}
                            maxLength={120}
                            name="name"
                            placeholder="例如：2026 春季 · Python 入门"
                            required
                        />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-timezone`}>班级时区</FieldLabel>
                        <Select
                            defaultValue={defaultTimezone || TIMEZONES[0]}
                            items={TIMEZONES.map((zone) => ({ value: zone, label: zone }))}
                            name="timezone"
                            required>
                            <SelectTrigger className="min-h-11 w-full" id={`${fieldId}-timezone`}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    {TIMEZONES.map((zone) => (
                                        <SelectItem key={zone} value={zone}>
                                            {zone}
                                        </SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    </Field>
                </div>
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-version`}>已发布课程版本</FieldLabel>
                    <Select
                        items={versions.map((version) => ({
                            value: version.id,
                            label: `${version.courseTitle} · ${version.title}（v${version.versionNumber}）`,
                        }))}
                        name="versionId"
                        required>
                        <SelectTrigger className="min-h-11 w-full" id={`${fieldId}-version`}>
                            <SelectValue placeholder="选择要安排给班级的课程版本" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                {versions.map((version) => (
                                    <SelectItem key={version.id} value={version.id}>
                                        {version.courseTitle} · {version.title}（v{version.versionNumber}）
                                    </SelectItem>
                                ))}
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                    {versions.length === 0 ? (
                        <FieldDescription>暂无已发布版本。课程通过管理员审核发布后，才能安排给班级。</FieldDescription>
                    ) : null}
                </Field>

                {state.status === "error" ? (
                    <ToastAlert role="alert" variant="destructive">
                        <AlertTriangle aria-hidden="true" />
                        <AlertDescription>课程安排未创建，请检查名称、版本与时区后重试。</AlertDescription>
                    </ToastAlert>
                ) : state.status === "saved" ? (
                    <ToastAlert role="status">
                        <AlertDescription>课程安排已创建。</AlertDescription>
                    </ToastAlert>
                ) : null}

                <Button className="min-h-11 w-fit" disabled={pending || versions.length === 0} type="submit">
                    {pending ? <Spinner aria-hidden="true" data-icon="inline-start" /> : null}
                    {pending ? "正在创建…" : "创建课程安排"}
                </Button>
            </FieldGroup>
        </form>
    );
}
