import type { MutationState } from "../app/actions/types";

export function createMutationDialogSession() {
    let session = { open: false, version: 0, pending: false, state: {} as MutationState };

    return {
        snapshot: () => session,
        setOpen(open: boolean) {
            if (session.open === open) return false;
            session = { open, version: session.version + 1, pending: false, state: {} };
            return true;
        },
        begin() {
            if (!session.open || session.pending) return undefined;
            const { version, state } = session;
            session = { ...session, pending: true, state: {} };
            return { version, state };
        },
        complete(version: number, state: MutationState) {
            if (!session.open || !session.pending || session.version !== version) return false;
            session = { ...session, pending: false, state };
            return true;
        },
    };
}
