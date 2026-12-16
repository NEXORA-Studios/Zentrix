"use client";

import { useActionState, useId, useState } from "react";
import { Boxes, Save, ShieldCheck, ShieldOff } from "lucide-react";

import type { AdminRuntime, AdminSettings } from "@zentrix/api-client/types";
import { Button } from "@zentrix/ui/components/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@zentrix/ui/components/field";
import { Input } from "@zentrix/ui/components/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@zentrix/ui/components/select";
import { Spinner } from "@zentrix/ui/components/spinner";
import { Textarea } from "@zentrix/ui/components/textarea";
import { StatusNotice } from "@/components/form-status";
import { saveEnvironmentAction, setEnvironmentStatusAction, updateRuntimeSettingAction } from "@/app/actions/runtime";
import { stringify } from "@/lib/format";

export function EnvironmentForm() {
    const fieldId = useId();
    const [state, action, pending] = useActionState(saveEnvironmentAction, {});

    return (
        <form action={action}>
            <FieldGroup className="gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-key`}>环境标识</FieldLabel>
                        <Input
                            autoCapitalize="none"
                            className="min-h-11 font-mono"
                            id={`${fieldId}-key`}
                            maxLength={100}
                            name="environmentKey"
                            placeholder="python-basic-3.12"
                            required
                            spellCheck={false}
                        />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-name`}>名称</FieldLabel>
                        <Input
                            className="min-h-11"
                            id={`${fieldId}-name`}
                            maxLength={120}
                            name="displayName"
                            placeholder="Python 基础环境"
                            required
                        />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-category`}>类别</FieldLabel>
                        <Select
                            defaultValue="python_basic"
                            items={[
                                { value: "python_basic", label: "python_basic" },
                                { value: "data_analysis", label: "data_analysis" },
                            ]}
                            name="category"
                            required>
                            <SelectTrigger className="min-h-11 w-full font-mono" id={`${fieldId}-category`}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    <SelectItem value="python_basic">python_basic</SelectItem>
                                    <SelectItem value="data_analysis">data_analysis</SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-python`}>Python 版本</FieldLabel>
                        <Input
                            className="min-h-11 font-mono"
                            defaultValue="3.12"
                            id={`${fieldId}-python`}
                            maxLength={40}
                            name="pythonVersion"
                            placeholder="3.12"
                        />
                    </Field>
                    <Field className="sm:col-span-2">
                        <FieldLabel htmlFor={`${fieldId}-digest`}>镜像摘要</FieldLabel>
                        <Input
                            autoCapitalize="none"
                            className="min-h-11 font-mono"
                            id={`${fieldId}-digest`}
                            maxLength={200}
                            name="imageDigest"
                            placeholder="sha256:…"
                            spellCheck={false}
                        />
                    </Field>
                    <Field className="sm:col-span-2">
                        <FieldLabel htmlFor={`${fieldId}-lock`}>锁定依赖（JSON 或文本）</FieldLabel>
                        <Textarea
                            className="min-h-28 font-mono text-xs"
                            id={`${fieldId}-lock`}
                            maxLength={20000}
                            name="dependencyLock"
                            spellCheck={false}
                        />
                        <FieldDescription>登记后环境状态为「未验证」，需由执行节点校验后才能启用。</FieldDescription>
                    </Field>
                </div>
                <StatusNotice status={state.status} />
                <Button className="min-h-11 w-fit" disabled={pending} type="submit">
                    {pending ? (
                        <Spinner aria-hidden="true" data-icon="inline-start" />
                    ) : (
                        <Boxes aria-hidden="true" data-icon="inline-start" />
                    )}
                    {pending ? "正在保存…" : "保存为未验证环境"}
                </Button>
            </FieldGroup>
        </form>
    );
}

export function EnvironmentStatusForm({
    environmentKey,
    displayName,
    status,
}: {
    environmentKey: string;
    displayName: string;
    status: string;
}) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(setEnvironmentStatusAction, {});
    const nextStatus = status === "active" ? "retired" : "active";
    const label = nextStatus === "active" ? "启用环境" : "停用环境";

    return (
        <form action={action}>
            <FieldGroup className="gap-3">
                <input name="environmentKey" type="hidden" value={environmentKey} />
                <input name="status" type="hidden" value={nextStatus} />
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-status-reason`}>操作原因</FieldLabel>
                        <Input
                            className="min-h-11"
                            id={`${fieldId}-status-reason`}
                            maxLength={2000}
                            name="reason"
                            placeholder={`说明${nextStatus === "active" ? "启用" : "停用"} ${displayName} 的原因`}
                            required
                        />
                    </Field>
                    <Button
                        className="min-h-11 w-fit"
                        disabled={pending}
                        type="submit"
                        variant={nextStatus === "active" ? "default" : "destructive"}>
                        {pending ? (
                            <Spinner aria-hidden="true" data-icon="inline-start" />
                        ) : nextStatus === "active" ? (
                            <ShieldCheck aria-hidden="true" data-icon="inline-start" />
                        ) : (
                            <ShieldOff aria-hidden="true" data-icon="inline-start" />
                        )}
                        {pending ? "正在提交…" : label}
                    </Button>
                </div>
                <FieldDescription>只有 active 环境才会被执行闸门接受；停用后新的运行与自动测试请求会被拒绝。</FieldDescription>
                <StatusNotice status={state.status} />
            </FieldGroup>
        </form>
    );
}

export function RuntimeSettingForm({ settings }: { settings: AdminRuntime["settings"] | AdminSettings["settings"] }) {
    const fieldId = useId();
    const [state, action, pending] = useActionState(updateRuntimeSettingAction, {});
    const [key, setKey] = useState(settings[0]?.key ?? "");
    const [value, setValue] = useState(() => stringify(settings[0]?.value ?? {}, "{}"));
    const selected = settings.find((setting) => setting.key === key);

    return (
        <form action={action}>
            <FieldGroup className="gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-setting`}>配置项</FieldLabel>
                        <Select
                            items={settings.map((setting) => ({ value: setting.key, label: setting.key }))}
                            name="settingKey"
                            onValueChange={(next) => {
                                if (typeof next !== "string") return;
                                setKey(next);
                                const setting = settings.find((item) => item.key === next);
                                setValue(stringify(setting?.value ?? {}, "{}"));
                            }}
                            value={key === "" ? null : key}>
                            <SelectTrigger className="min-h-11 w-full font-mono" id={`${fieldId}-setting`}>
                                <SelectValue placeholder="选择配置项" />
                            </SelectTrigger>
                            <SelectContent align="start" alignItemWithTrigger={false}>
                                <SelectGroup>
                                    {settings.map((setting) => (
                                        <SelectItem key={setting.key} value={setting.key}>
                                            {setting.key}
                                        </SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                        {selected?.description ? <FieldDescription>{selected.description}</FieldDescription> : null}
                    </Field>
                    <Field>
                        <FieldLabel htmlFor={`${fieldId}-reason`}>操作原因</FieldLabel>
                        <Input
                            className="min-h-11"
                            id={`${fieldId}-reason`}
                            maxLength={2000}
                            name="reason"
                            placeholder="记录变更原因"
                            required
                        />
                    </Field>
                </div>
                <Field>
                    <FieldLabel htmlFor={`${fieldId}-value`}>配置值（JSON）</FieldLabel>
                    <Textarea
                        className="min-h-28 font-mono text-xs"
                        id={`${fieldId}-value`}
                        name="settingValue"
                        onChange={(event) => setValue(event.target.value)}
                        spellCheck={false}
                        value={value}
                    />
                </Field>
                <StatusNotice status={state.status} />
                <Button className="min-h-11 w-fit" disabled={pending || !key} type="submit">
                    {pending ? (
                        <Spinner aria-hidden="true" data-icon="inline-start" />
                    ) : (
                        <Save aria-hidden="true" data-icon="inline-start" />
                    )}
                    {pending ? "正在更新…" : "更新配置"}
                </Button>
            </FieldGroup>
        </form>
    );
}
