"use client";

import { useActionState, useId } from "react";
import { KeyRound, ShieldOff } from "lucide-react";

import type { TeacherClassList, TeacherRegistrationKey } from "@zentrix/package-api_client/types";
import { Badge } from "@zentrix/package-shadcn_ui/components/badge";
import { Button } from "@zentrix/package-shadcn_ui/components/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@zentrix/package-shadcn_ui/components/field";
import { Input } from "@zentrix/package-shadcn_ui/components/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@zentrix/package-shadcn_ui/components/select";
import { Spinner } from "@zentrix/package-shadcn_ui/components/spinner";
import { ToastAlert } from "@zentrix/package-shadcn_ui/components/toast-alert";
import { AlertDescription } from "@zentrix/package-shadcn_ui/components/alert";
import { createRegistrationKeyAction, revokeRegistrationKeyAction } from "@/app/actions/teaching";
import { formatDateTime } from "@/lib/format";

function CreateKeyForm({ classes }: { classes: TeacherClassList["classes"] }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(createRegistrationKeyAction, {});

    return (
        <form action={action}>
            <FieldGroup className="gap-4">
                <div className="grid gap-4 sm:grid-cols-3">
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-class`}>班级</FieldLabel>
                        <Select defaultValue={classes[0]?.id} name="classId" required>
                            <SelectTrigger className="min-h-11 w-full" id={`${fieldId}-class`}>
                                <SelectValue placeholder="选择班级" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    {classes.map((classItem) => (
                                        <SelectItem key={classItem.id} value={classItem.id}>
                                            {classItem.name}
                                        </SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-uses`}>可用次数</FieldLabel>
                        <Input
                            className="min-h-11"
                            defaultValue={50}
                            id={`${fieldId}-uses`}
                            max={500}
                            min={1}
                            name="maxUses"
                            required
                            type="number"
                        />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-expiry`}>有效期至（可选）</FieldLabel>
                        <Input className="min-h-11" id={`${fieldId}-expiry`} name="expiresAt" type="datetime-local" />
                    </Field>
                </div>
                <FieldDescription>
                    学员在学员端用这个 Key 注册并自动加入班级，同时占用一个账号席位（按北京时间设置有效期）。
                </FieldDescription>
                <div className="flex flex-wrap items-center gap-3">
                    <Button className="min-h-11 w-fit" disabled={pending} type="submit">
                        {pending ? (
                            <Spinner aria-hidden="true" data-icon="inline-start" />
                        ) : (
                            <KeyRound aria-hidden="true" data-icon="inline-start" />
                        )}
                        {pending ? "正在生成…" : "生成注册 Key"}
                    </Button>
                    {state.message ? (
                        <ToastAlert
                            role={state.status === "error" ? "alert" : "status"}
                            variant={state.status === "error" ? "destructive" : undefined}>
                            <AlertDescription className={state.code ? "font-mono text-sm font-medium" : undefined}>
                                {state.message}
                            </AlertDescription>
                        </ToastAlert>
                    ) : null}
                </div>
            </FieldGroup>
        </form>
    );
}

function RevokeKeyButton({ keyId }: { keyId: string }) {
    const [state, action, pending] = useActionState(revokeRegistrationKeyAction, {});

    return (
        <form action={action}>
            <input name="keyId" type="hidden" value={keyId} />
            <Button disabled={pending} size="lg" type="submit" variant="outline">
                {pending ? (
                    <Spinner aria-hidden="true" data-icon="inline-start" />
                ) : (
                    <ShieldOff aria-hidden="true" data-icon="inline-start" />
                )}
                {pending ? "正在撤销…" : "撤销"}
            </Button>
            {state.status === "error" ? <span className="ms-2 text-xs text-destructive">{state.message}</span> : null}
        </form>
    );
}

function keyStatus(key: TeacherRegistrationKey) {
    if (key.revokedAt) return { label: "已撤销", tone: "outline" as const };
    if (key.expiresAt && Date.parse(key.expiresAt) <= Date.now()) return { label: "已过期", tone: "outline" as const };
    if (key.usedCount >= key.maxUses) return { label: "已用完", tone: "outline" as const };
    return { label: "有效", tone: "secondary" as const };
}

export function RegistrationKeys({ classes, keys }: { classes: TeacherClassList["classes"]; keys: TeacherRegistrationKey[] }) {
    return (
        <section aria-labelledby="registration-keys-title" className="flex flex-col gap-4 rounded-xl border p-5">
            <div className="flex flex-col gap-1">
                <h2 className="flex items-center gap-2 text-lg font-semibold" id="registration-keys-title">
                    <KeyRound aria-hidden="true" className="size-4 text-primary" />
                    注册 Key
                </h2>
                <p className="text-sm text-muted-foreground">
                    生成注册 Key 发给学员，学员用它注册后自动入班。学员账号会占用当前订阅的账号席位。
                </p>
            </div>

            {classes.length ? (
                <CreateKeyForm classes={classes} />
            ) : (
                <p className="text-sm text-muted-foreground">管理员分配授课班级后，才能为班级生成注册 Key。</p>
            )}

            {keys.length ? (
                <div className="overflow-x-auto rounded-lg border">
                    <table className="w-full min-w-[36rem] text-sm">
                        <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
                            <tr>
                                <th className="px-3 py-2 text-left font-medium">注册 Key</th>
                                <th className="px-3 py-2 text-left font-medium">班级</th>
                                <th className="px-3 py-2 text-left font-medium">使用</th>
                                <th className="px-3 py-2 text-left font-medium">有效期</th>
                                <th className="px-3 py-2 text-left font-medium">状态</th>
                                <th className="px-3 py-2 text-left font-medium">操作</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {keys.map((key) => {
                                const status = keyStatus(key);
                                return (
                                    <tr key={key.id}>
                                        <td className="px-3 py-2 font-mono text-xs">{key.code}</td>
                                        <td className="px-3 py-2 text-xs">{key.className}</td>
                                        <td className="px-3 py-2 text-xs tabular-nums">
                                            {key.usedCount} / {key.maxUses}
                                        </td>
                                        <td className="px-3 py-2 text-xs text-muted-foreground">
                                            {key.expiresAt ? (formatDateTime(key.expiresAt) ?? "—") : "不限期"}
                                        </td>
                                        <td className="px-3 py-2">
                                            <Badge variant={status.tone}>{status.label}</Badge>
                                        </td>
                                        <td className="px-3 py-2">
                                            {!key.revokedAt && status.label === "有效" ? (
                                                <RevokeKeyButton keyId={key.id} />
                                            ) : (
                                                <span className="text-xs text-muted-foreground">—</span>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            ) : (
                <p className="text-sm text-muted-foreground">还没有生成过注册 Key。</p>
            )}
        </section>
    );
}
