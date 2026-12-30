import assert from "node:assert/strict";
import test from "node:test";

import {
    acknowledgeNotebookPersistence,
    draftStateAfterEdit,
    matchesNotebookDraft,
    resolveRunOutputs,
    updateRunCounts,
} from "../lib/notebook-editor-state.ts";
import { guardNotebookLeave, installNotebookLeaveGuard, shouldConfirmNotebookLink } from "../lib/notebook-navigation.ts";

test("reverting edits while saving does not clear the warning before the server confirms what it wrote", () => {
    const state = draftStateAfterEdit("saving", true);
    assert.equal(state, "saving");
    const unload = new Event("beforeunload", { cancelable: true });
    guardNotebookLeave(unload, state);
    assert.equal(unload.defaultPrevented, true);
});

test("unsaved, failed and conflicted drafts warn even on full-document workspace switches", () => {
    for (const state of ["dirty", "failed", "conflict"]) {
        const unload = new Event("beforeunload", { cancelable: true });
        guardNotebookLeave(unload, state);
        assert.equal(unload.defaultPrevented, true, state);
    }
    const cleanUnload = new Event("beforeunload", { cancelable: true });
    guardNotebookLeave(cleanUnload, "saved");
    assert.equal(cleanUnload.defaultPrevented, false);
});

test("a failed or conflicted save is not acknowledged by a local edit", () => {
    assert.equal(draftStateAfterEdit("failed", true), "failed");
    assert.equal(draftStateAfterEdit("conflict", true), "conflict");
    assert.equal(draftStateAfterEdit("conflict", false), "conflict");
    assert.equal(draftStateAfterEdit("saved", false), "dirty");
    assert.equal(draftStateAfterEdit("dirty", true), "saved");
});

test("portal routes ask before leaving, while workspace switches, fragments and new tabs do not double-prompt", () => {
    const current = new URL("https://student.test/workspace/personal/portal/courses/42/tasks/first");
    const workspaceHome = new URL("https://student.test/workspace/personal/portal");
    assert.equal(shouldConfirmNotebookLink(current, workspaceHome), true);
    assert.equal(shouldConfirmNotebookLink(current, workspaceHome, { fullNavigation: true }), false);
    assert.equal(shouldConfirmNotebookLink(current, workspaceHome, { target: "_blank" }), false);
    assert.equal(shouldConfirmNotebookLink(current, workspaceHome, { download: true }), false);
    assert.equal(shouldConfirmNotebookLink(current, new URL("#results", current)), false);
    assert.equal(shouldConfirmNotebookLink(current, new URL("https://site.test/profile")), false);
});

test("a canceled internal departure stays blocked, but an explicit confirmation permits it", () => {
    const denied = new Event("zentrix:before-portal-leave", { cancelable: true });
    guardNotebookLeave(denied, "conflict", () => false);
    assert.equal(denied.defaultPrevented, true);
    const approved = new Event("zentrix:before-portal-leave", { cancelable: true });
    guardNotebookLeave(approved, "saving", () => true);
    assert.equal(approved.defaultPrevented, false);
});

test("the mounted guard sees the latest state synchronously and removes listeners on unmount", (t) => {
    const browser = Object.assign(new EventTarget(), {
        confirm: t.mock.fn(() => false),
        navigation: new EventTarget(),
    });
    const page = new EventTarget();
    globalThis.window = browser;
    globalThis.document = page;
    t.after(() => {
        delete globalThis.window;
        delete globalThis.document;
    });
    let state = "saved";
    const showBlockedSignOut = t.mock.fn();
    const unmount = installNotebookLeaveGuard(() => state, showBlockedSignOut);

    assert.equal(browser.dispatchEvent(new Event("beforeunload", { cancelable: true })), true);
    state = "dirty";
    const beforeUnload = new Event("beforeunload", { cancelable: true });
    Object.defineProperty(beforeUnload, "returnValue", { writable: true, value: "" });
    assert.equal(browser.dispatchEvent(beforeUnload), false);
    assert.equal(beforeUnload.returnValue, true);
    assert.equal(browser.confirm.mock.callCount(), 0);
    assert.equal(page.dispatchEvent(new Event("zentrix:before-portal-leave", { cancelable: true })), false);
    assert.equal(browser.confirm.mock.callCount(), 1);
    assert.equal(
        page.dispatchEvent(new CustomEvent("zentrix:before-portal-leave", { cancelable: true, detail: "sign-out" })),
        false
    );
    assert.equal(showBlockedSignOut.mock.callCount(), 1);
    assert.equal(browser.confirm.mock.callCount(), 1);
    const sameDocumentBack = Object.assign(new Event("navigate", { cancelable: true }), {
        navigationType: "traverse",
        destination: { sameDocument: true },
    });
    assert.equal(browser.navigation.dispatchEvent(sameDocumentBack), false);
    assert.equal(browser.confirm.mock.callCount(), 2);

    unmount();
    assert.equal(page.dispatchEvent(new Event("zentrix:before-portal-leave", { cancelable: true })), true);
    assert.equal(browser.dispatchEvent(new Event("beforeunload", { cancelable: true })), true);
});

test("a run can commit its draft without enqueueing and must not mark later edits saved", () => {
    for (const status of ["queued", "error", "unavailable"]) {
        assert.deepEqual(acknowledgeNotebookPersistence({ status, revision: 8 }, "snapshot", "new edit"), {
            revision: 8,
            saved: "snapshot",
            state: "dirty",
        });
        assert.deepEqual(acknowledgeNotebookPersistence({ status, revision: 8 }, "snapshot", "snapshot"), {
            revision: 8,
            saved: "snapshot",
            state: "saved",
        });
    }
    assert.equal(acknowledgeNotebookPersistence({ status: "error" }, "snapshot", "new edit"), undefined);
});

test("a read-back with the same source values in different cells cannot acknowledge a submission", () => {
    const first = { id: "first", cell_type: "code", source: ["a", "\n"] };
    const second = { id: "second", cell_type: "code", source: "a\n" };
    const submitted = { cells: [first, second] };
    assert.equal(matchesNotebookDraft({ cells: [second, first] }, submitted), false);
    assert.equal(matchesNotebookDraft({ cells: [{ ...first, source: "a\n" }, second] }, submitted), true);
});

test("execution outputs resolve their original cell IDs, not the current order", () => {
    const cells = [
        { id: "instructions", cell_type: "markdown" },
        { id: "old-first", cell_type: "code", execution_count: 8 },
        { id: "old-second", cell_type: "code", execution_count: 2 },
    ];
    const output = (index, stdout) => ({ index, stdout, stderr: "", failed: false });
    const byId = resolveRunOutputs(cells, [
        output(1, "first"),
        output(2, "second"),
        output(0, "not code"),
        output(99, "invalid"),
    ]);
    const counts = updateRunCounts(new Map(), cells, byId);
    const edited = [{ id: "new" }, cells[2]];
    assert.deepEqual(
        edited.map(({ id }) => byId.get(id)?.stdout),
        [undefined, "second"]
    );
    assert.deepEqual(
        edited.map(({ id }) => counts.get(id)),
        [undefined, 3]
    );
    assert.deepEqual([...byId.keys()], ["old-first", "old-second"]);
});
