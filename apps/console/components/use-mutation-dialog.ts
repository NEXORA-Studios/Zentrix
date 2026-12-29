"use client";

import { startTransition, useState, type FormEvent } from "react";
import type { MutationState } from "@/app/actions/types";
import { createMutationDialogSession } from "@/lib/mutation-dialog-session";

export function useMutationDialog(
    mutate: (previous: MutationState, data: FormData) => Promise<MutationState>,
    onClose?: () => void
) {
    const [session] = useState(createMutationDialogSession);
    const [view, setView] = useState(session.snapshot);

    function onOpenChange(open: boolean) {
        if (!session.setOpen(open)) return;
        setView(session.snapshot());
        if (!open) onClose?.();
    }

    function onSubmit(event: FormEvent<HTMLFormElement>) {
        // React resets uncontrolled fields on a successful form Action, including returned error states.
        event.preventDefault();
        const submission = session.begin();
        if (!submission) return;
        const data = new FormData(event.currentTarget);
        setView(session.snapshot());
        startTransition(async () => {
            let result: MutationState;
            try {
                result = await mutate(submission.state, data);
            } catch {
                result = { status: "error" };
            }
            if (!session.complete(submission.version, result)) return;
            if (result.status === "saved") onOpenChange(false);
            else setView(session.snapshot());
        });
    }

    return { ...view, onOpenChange, onSubmit };
}
