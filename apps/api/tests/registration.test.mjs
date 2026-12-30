import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { extname } from "node:path";
import test from "node:test";

registerHooks({
    resolve(specifier, context, nextResolve) {
        try {
            return nextResolve(specifier, context);
        } catch (error) {
            if (error.code === "ERR_MODULE_NOT_FOUND" && specifier.startsWith(".") && !extname(specifier)) {
                return nextResolve(`${specifier}.ts`, context);
            }
            throw error;
        }
    },
});

const { normalizeRegistrationBody, requestIp } = await import("../src/registration.ts");

const password = "correct-horse-battery";
const baseOpen = {
    mode: "open",
    username: "New.Teacher",
    displayName: " 王老师 ",
    email: "Teacher@Example.COM",
    password,
};

test("normalizes open teacher registration with real email and no key", () => {
    assert.deepEqual(normalizeRegistrationBody(baseOpen), {
        mode: "open",
        username: "new.teacher",
        displayName: "王老师",
        email: "teacher@example.com",
        password,
        role: "teacher",
        registrationKey: null,
    });
    assert.throws(
        () => normalizeRegistrationBody({ ...baseOpen, registrationKey: "AB12CD34" }),
        /cannot use a registration key/
    );
});

test("normalizes unified student registration with key and no email", () => {
    const normalized = normalizeRegistrationBody({
        mode: "unified",
        username: "student_1",
        displayName: "小林",
        password,
        registrationKey: " ab12cd34 ",
    });
    assert.deepEqual(normalized, {
        mode: "unified",
        username: "student_1",
        displayName: "小林",
        email: null,
        password,
        role: "student",
        registrationKey: "AB12CD34",
    });

    assert.throws(
        () => normalizeRegistrationBody({ mode: "unified", username: "student_1", displayName: "小林", password }),
        /registrationKey/
    );
    assert.throws(
        () =>
            normalizeRegistrationBody({
                mode: "unified",
                username: "student_1",
                displayName: "小林",
                password,
                registrationKey: "AB12CD34",
                email: "someone@example.com",
            }),
        /do not use an email/
    );
});

test("rejects invalid registration fields and mode separation violations", () => {
    assert.throws(() => normalizeRegistrationBody({ ...baseOpen, username: "ab" }), /username/);
    assert.throws(() => normalizeRegistrationBody({ ...baseOpen, email: "not-an-email" }), /email/);
    assert.throws(() => normalizeRegistrationBody({ ...baseOpen, email: "someone@app.zentrix" }), /reserved/);
    assert.throws(() => normalizeRegistrationBody({ ...baseOpen, password: "short" }), /password/);
    assert.throws(() => normalizeRegistrationBody({ ...baseOpen, displayName: "   " }), /displayName/);
    assert.throws(() => normalizeRegistrationBody({ ...baseOpen, mode: "admin" }), /mode/);
});

test("requestIp prefers the first forwarded address and falls back to real-ip or unknown", () => {
    assert.equal(
        requestIp(
            new Request("https://api.example/v1/auth/register", { headers: { "x-forwarded-for": " 1.2.3.4, 5.6.7.8 " } })
        ),
        "1.2.3.4"
    );
    assert.equal(
        requestIp(new Request("https://api.example/v1/auth/register", { headers: { "x-real-ip": "9.9.9.9" } })),
        "9.9.9.9"
    );
    assert.equal(requestIp(new Request("https://api.example/v1/auth/register")), "unknown");
});
