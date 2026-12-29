import { useState } from "react";

/** Preserve partial input until a different model or kernel value replaces it. */
export function useWidgetDraft<T>(modelId: string, value: T) {
    const [source, setSource] = useState({ modelId, value });
    const [draft, setDraft] = useState(value);
    if (source.modelId !== modelId || !Object.is(source.value, value)) {
        setSource({ modelId, value });
        setDraft(value);
    }
    return [draft, setDraft] as const;
}
