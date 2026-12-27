"use client";

import { useFormStatus } from "react-dom";
import { Spinner } from "@zentrix/package-shadcn_ui/components/spinner";
import { Button } from "@zentrix/package-shadcn_ui/components/button";

/** 供纯 `(formData) => ...` 服务端表单使用，展示提交中状态。 */
export function SubmitButton({
    children,
    pendingLabel = "正在保存…",
    className = "min-h-11 w-fit",
    ...props
}: React.ComponentProps<typeof Button> & { pendingLabel?: string }) {
    const { pending } = useFormStatus();

    return (
        <Button {...props} className={className} disabled={pending || props.disabled} type="submit">
            {pending ? <Spinner aria-hidden="true" data-icon="inline-start" /> : null}
            {pending ? pendingLabel : children}
        </Button>
    );
}
