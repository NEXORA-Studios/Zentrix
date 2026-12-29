import assert from "node:assert/strict";
import test from "node:test";
import { createMutationDialogSession } from "../lib/mutation-dialog-session.ts";

test("an old success cannot close a reopened dialog or end its pending submission", async () => {
    const dialog = createMutationDialogSession();
    dialog.setOpen(true);
    const first = dialog.begin();
    const response = Promise.withResolvers();
    const applied = response.promise.then((state) => dialog.complete(first.version, state));
    assert.equal(dialog.snapshot().pending, true);
    assert.equal(dialog.begin(), undefined);

    dialog.setOpen(false);
    dialog.setOpen(true);
    const second = dialog.begin();
    response.resolve({ status: "saved" });
    assert.equal(await applied, false);
    assert.equal(dialog.snapshot().open, true);
    assert.equal(dialog.snapshot().pending, true);
    assert.deepEqual(dialog.snapshot().state, {});
    assert.equal(dialog.complete(second.version, { status: "saved" }), true);
});

test("errors stay in the active form but clear on close and reopen", () => {
    const dialog = createMutationDialogSession();
    dialog.setOpen(true);
    const first = dialog.begin();
    assert.equal(dialog.complete(first.version, { status: "error" }), true);
    assert.equal(dialog.snapshot().open, true);
    assert.equal(dialog.snapshot().pending, false);
    assert.equal(dialog.snapshot().state.status, "error");

    dialog.setOpen(false);
    dialog.setOpen(true);
    assert.deepEqual(dialog.snapshot().state, {});
    const second = dialog.begin();
    dialog.setOpen(false);
    dialog.setOpen(true);
    assert.equal(dialog.complete(second.version, { status: "error" }), false);
    assert.deepEqual(dialog.snapshot().state, {});
});
