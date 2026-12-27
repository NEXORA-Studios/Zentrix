"use client";

import { FilePlus2 } from "lucide-react";

import { Field, FieldDescription, FieldGroup, FieldLabel } from "@zentrix/package-shadcn_ui/components/field";
import { Input } from "@zentrix/package-shadcn_ui/components/input";
import { Textarea } from "@zentrix/package-shadcn_ui/components/textarea";
import { createCourseAction } from "@/app/actions/courses";
import { SubmitButton } from "@/components/submit-button";

export function CreateCourseForm() {
    return (
        <form action={createCourseAction}>
            <FieldGroup className="gap-5">
                <div className="grid gap-5 sm:grid-cols-2">
                    <Field>
                        <FieldLabel htmlFor="create-course-title-input">课程名称</FieldLabel>
                        <Input
                            className="min-h-11"
                            id="create-course-title-input"
                            maxLength={180}
                            name="title"
                            placeholder="例如：Python 入门：从变量到实训"
                            required
                        />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor="create-course-slug-input">课程标识</FieldLabel>
                        <Input
                            autoCapitalize="none"
                            className="min-h-11 font-mono"
                            id="create-course-slug-input"
                            maxLength={100}
                            name="slug"
                            pattern="[a-z0-9\-]{2,100}"
                            placeholder="python-intro"
                            required
                            spellCheck={false}
                        />
                        <FieldDescription>2–100 位小写字母、数字或短横线。</FieldDescription>
                    </Field>
                </div>
                <Field>
                    <FieldLabel htmlFor="create-course-summary-input">课程简介</FieldLabel>
                    <Textarea
                        className="min-h-20"
                        id="create-course-summary-input"
                        maxLength={4000}
                        name="summary"
                        placeholder="一句话说明课程目标与适合的学员。"
                    />
                </Field>
                <SubmitButton pendingLabel="正在创建…">
                    <FilePlus2 aria-hidden="true" data-icon="inline-start" />
                    创建课程
                </SubmitButton>
            </FieldGroup>
        </form>
    );
}
