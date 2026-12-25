"use client";

import { CodeCell } from "@zentrix/package-ui/components/nteract/cell/CodeCell";
import type { CodeMirrorEditorProps } from "@zentrix/package-ui/components/nteract/editor/codemirror-editor";

export function TeacherCodeCell({
    maxHeight = "20rem",
    ...props
}: Omit<CodeMirrorEditorProps, "className"> & {
    id: string;
    cellType: string;
    className?: string;
}) {
    return <CodeCell {...props} maxHeight={maxHeight} />;
}
