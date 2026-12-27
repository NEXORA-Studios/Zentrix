"use client";

import { useState } from "react";

import { Field, FieldDescription, FieldLabel } from "@zentrix/package-shadcn_ui/components/field";
import { Input } from "@zentrix/package-shadcn_ui/components/input";
import { fromDateTimeLocal, toDateTimeLocal } from "@/lib/format";

/**
 * 以固定时区的墙上时间编辑时间点，提交时换算成 ISO。
 * 显式传入时区，服务端与客户端渲染结果一致，不会有水合差异。
 */
export function DateTimeField({
    id,
    name,
    label,
    defaultValue,
    timeZone,
    hint,
    showHint = true,
}: {
    id: string;
    name: string;
    label: string;
    defaultValue: string | null;
    timeZone: string;
    hint?: string;
    showHint?: boolean;
}) {
    const [value, setValue] = useState(() => toDateTimeLocal(defaultValue, timeZone));

    return (
        <Field>
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <Input
                className="min-h-11"
                id={id}
                onChange={(event) => setValue(event.target.value)}
                type="datetime-local"
                value={value}
            />
            <input name={name} type="hidden" value={fromDateTimeLocal(value, timeZone) ?? ""} />
            {showHint ? <FieldDescription>{hint ?? `按 ${timeZone} 时间填写，留空表示不限制。`}</FieldDescription> : null}
        </Field>
    );
}
