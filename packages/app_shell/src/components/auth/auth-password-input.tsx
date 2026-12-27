"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@zentrix/package-shadcn_ui/components/input-group";

export function AuthPasswordInput(props: Omit<React.ComponentProps<"input">, "type" | "className">) {
    const [visible, setVisible] = useState(false);

    return (
        <InputGroup className="min-h-11">
            <InputGroupInput {...props} className="min-h-11" type={visible ? "text" : "password"} />
            <InputGroupAddon align="inline-end">
                <InputGroupButton
                    aria-controls={props.id}
                    aria-label={visible ? "隐藏密码" : "显示密码"}
                    aria-pressed={visible}
                    className="size-11"
                    onClick={() => setVisible((value) => !value)}
                    size="icon-sm"
                    type="button">
                    {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                </InputGroupButton>
            </InputGroupAddon>
        </InputGroup>
    );
}
