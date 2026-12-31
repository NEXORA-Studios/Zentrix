import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

const hooks = registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === "./client" ? "./client.ts" : specifier, context);
    },
});
const { createCookieSessionStore, SESSION_COOKIE } = await import("../src/server.ts");
hooks.deregister();

function jar() {
    const values = new Map();
    const options = [];
    return {
        values,
        options,
        get(name) {
            return values.has(name) ? { value: values.get(name) } : undefined;
        },
        set(name, value, opts) {
            values.set(name, value);
            options.push(opts);
        },
    };
}

test("cookie session store reads, writes and clears the shared session cookie", async () => {
    const cookies = jar();
    const store = createCookieSessionStore(async () => cookies, { path: "/", maxAge: 60 });
    const session = { accessToken: "a", refreshToken: "r", expiresAt: 123 };
    await store.write(session);
    assert.equal(cookies.values.get(SESSION_COOKIE), JSON.stringify(session));
    assert.deepEqual(await store.read(), session);
    await store.clear();
    assert.equal(cookies.values.get(SESSION_COOKIE), "");
    assert.equal(cookies.options.at(-1).maxAge, 0);
});

test("cookie session store fails closed for malformed cookies and unavailable writes", async () => {
    const cookies = jar();
    cookies.values.set(SESSION_COOKIE, "{not-json");
    const store = createCookieSessionStore(async () => cookies, { path: "/" });
    assert.equal(await store.read(), null);
    const unavailable = createCookieSessionStore(async () => {
        throw new Error("readonly");
    }, { path: "/" });
    await unavailable.write({ accessToken: "a", refreshToken: "r", expiresAt: 1 });
    await unavailable.clear();
    assert.equal(await unavailable.read(), null);
});
