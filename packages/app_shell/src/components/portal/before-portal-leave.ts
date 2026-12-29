export function canLeavePortal(target: EventTarget, reason?: "sign-out") {
    const name = "zentrix:before-portal-leave";
    const event = reason ? new CustomEvent(name, { cancelable: true, detail: reason }) : new Event(name, { cancelable: true });
    return target.dispatchEvent(event);
}
