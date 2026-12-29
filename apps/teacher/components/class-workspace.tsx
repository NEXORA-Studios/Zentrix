"use client";

import { useActionState } from "react";
import type { TeacherWorkspace, TeacherWorkspaceTarget } from "@zentrix/package-api_client/types";
import { Button } from "@zentrix/package-shadcn_ui/components/button";
import { Field, FieldLabel, FieldDescription } from "@zentrix/package-shadcn_ui/components/field";
import { Input } from "@zentrix/package-shadcn_ui/components/input";
import { classWorkspaceId } from "@/lib/workspace";
import { createTeacherClassAction } from "@/app/actions/teaching";

function CreateClassForm({ target }: { target: TeacherWorkspaceTarget }) {
    const [state, action, pending] = useActionState(createTeacherClassAction.bind(null, target), { message: "", saved: false });
    return (
        <form action={action} className="flex flex-col gap-3">
            <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
                <Field>
                    <FieldLabel htmlFor="new-class-name">班级名称</FieldLabel>
                    <Input id="new-class-name" name="name" className="min-h-11" required maxLength={120} />
                </Field>
                <Field>
                    <FieldLabel htmlFor="new-class-timezone">班级时区</FieldLabel>
                    <Input
                        id="new-class-timezone"
                        name="timezone"
                        className="min-h-11"
                        defaultValue="Asia/Shanghai"
                        required
                        maxLength={100}
                    />
                </Field>
                <Button className="min-h-11" type="submit" disabled={pending}>
                    {pending ? "正在创建…" : "创建班级"}
                </Button>
            </div>
            {state.message ? (
                <p role={state.saved ? "status" : "alert"} className="text-sm">
                    {state.message}
                </p>
            ) : null}
        </form>
    );
}

export function ClassWorkspace({ choices, workspace }: { choices: TeacherWorkspace[]; workspace?: string | undefined }) {
    const selected = choices.find((item) => classWorkspaceId(item) === (workspace ?? "personal"));
    if (workspace && selected && !selected.canCreate) return null;
    if (!choices.length) return <p role="alert">暂时无法核对建班授权，请刷新重试。已有班级仍可查看。</p>;
    return (
        <section aria-label="新建班级" className="flex flex-col gap-4 rounded-xl border bg-card p-5">
            <FieldDescription>
                {selected ? `建班归属：${selected.name}。创建后不可更改。` : "请在侧栏顶部选择建班工作空间。"}
            </FieldDescription>
            {selected?.canCreate ? (
                <CreateClassForm
                    key={workspace}
                    target={
                        selected.workspaceType === "personal"
                            ? { workspaceType: "personal", organizationId: null }
                            : { workspaceType: "organization", organizationId: selected.organizationId }
                    }
                />
            ) : selected ? (
                <p className="text-sm text-muted-foreground" role="status">
                    默认建班空间不可用。请切换空间或检查订阅。
                </p>
            ) : null}
        </section>
    );
}
