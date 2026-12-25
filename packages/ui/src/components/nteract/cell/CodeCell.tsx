"use client";

import { useState } from "react";

import { CodeMirrorEditor, type CodeMirrorEditorProps } from "@zentrix/package-ui/components/nteract/editor/codemirror-editor";
import { CellContainer } from "./CellContainer";

export function CodeCell({
    id,
    cellType,
    className,
    lineWrapping = true,
    onFocus,
    onBlur,
    ...props
}: Omit<CodeMirrorEditorProps, "lineWrapping"> & {
    id: string;
    cellType: string;
    lineWrapping?: boolean;
}) {
    const [focused, setFocused] = useState(false);

    return (
        <CellContainer cellType={cellType} id={id} isFocused={focused}>
            <CodeMirrorEditor
                {...props}
                className={className}
                lineWrapping={lineWrapping}
                onBlur={() => {
                    setFocused(false);
                    onBlur?.();
                }}
                onFocus={() => {
                    setFocused(true);
                    onFocus?.();
                }}
            />
        </CellContainer>
    );
}
