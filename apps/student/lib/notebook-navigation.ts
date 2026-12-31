import type { SaveState } from "./notebook-editor-state";

export function guardNotebookLeave(event: Event, state: SaveState, confirmLeave?: () => boolean) {
    if (state !== "saved" && !confirmLeave?.()) event.preventDefault();
}

export function shouldConfirmNotebookLink(
    current: URL,
    destination: URL,
    { fullNavigation = false, target = "", download = false } = {}
) {
    return (
        !fullNavigation &&
        (!target || target.toLowerCase() === "_self") &&
        !download &&
        current.origin === destination.origin &&
        (current.pathname !== destination.pathname || current.search !== destination.search) &&
        /^(?:\/workspace\/[^/]+(?:\/|$)|\/profile$)/.test(destination.pathname)
    );
}

const LEAVE_MESSAGE = "Notebook 还有未保存的修改。离开可能丢失这些修改。确定离开吗？";

export function installNotebookLeaveGuard(getState: () => SaveState, onBlockedSignOut: () => void) {
    const confirmLeave = () => window.confirm(LEAVE_MESSAGE);
    const beforeUnload = (event: BeforeUnloadEvent) => {
        guardNotebookLeave(event, getState());
        if (event.defaultPrevented) event.returnValue = true; // Legacy browser prompt support.
    };
    const portalLeave = (event: Event) => {
        if (event instanceof CustomEvent && event.detail === "sign-out") {
            // The logout action invalidates the session before redirecting. Do not make the
            // user confirm a second time on that redirect or leave them signed out on cancel.
            guardNotebookLeave(event, getState());
            if (event.defaultPrevented) onBlockedSignOut();
        } else {
            guardNotebookLeave(event, getState(), confirmLeave);
        }
    };
    const linkClick = (event: MouseEvent) => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
            return;
        const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
        if (
            !link ||
            !shouldConfirmNotebookLink(new URL(window.location.href), new URL(link.href), {
                fullNavigation: link.dataset.portalFullNavigation === "true",
                target: link.target,
                download: link.hasAttribute("download"),
            })
        )
            return;
        // Next Link respects defaultPrevented on the original click event.
        guardNotebookLeave(event, getState(), confirmLeave);
    };
    const traverse = (event: NavigateEvent) => {
        // A cross-document Back/Forward is already covered by beforeunload. popstate
        // itself is not cancelable on browsers without the Navigation API.
        if (event.navigationType !== "traverse" || !event.destination.sameDocument || event.hashChange || !event.cancelable)
            return;
        guardNotebookLeave(event, getState(), confirmLeave);
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("zentrix:before-portal-leave", portalLeave);
    document.addEventListener("click", linkClick, true);
    window.navigation?.addEventListener("navigate", traverse);
    return () => {
        window.removeEventListener("beforeunload", beforeUnload);
        document.removeEventListener("zentrix:before-portal-leave", portalLeave);
        document.removeEventListener("click", linkClick, true);
        window.navigation?.removeEventListener("navigate", traverse);
    };
}
