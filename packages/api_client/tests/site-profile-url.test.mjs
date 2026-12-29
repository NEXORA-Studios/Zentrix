import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

// Node 的 ESM 加载器需要为服务端模块的相对导入补齐扩展名。
const hooks = registerHooks({
    resolve(specifier, context, next) {
        return next(specifier === "./client" ? "./client.ts" : specifier, context);
    },
});
const { siteBaseUrl, siteProfileUrl } = await import("../src/server.ts");
hooks.deregister();

const profile = `${siteBaseUrl()}/profile`;
const uuid = "12345678-1234-4321-abcd-123456789abc";

test("profile links keep legacy URLs and support workspace without portal", () => {
    assert.equal(siteProfileUrl(), profile);
    assert.equal(siteProfileUrl("teacher"), `${profile}?portal=teacher`);
    assert.equal(siteProfileUrl(undefined, "personal"), `${siteBaseUrl()}/workspace/personal/profile`);
});

test("profile links preserve portal context and use canonical workspace paths", () => {
    assert.equal(siteProfileUrl("admin", `org:${uuid}`), `${siteBaseUrl()}/workspace/${uuid}/profile?portal=admin`);
    assert.equal(siteProfileUrl("student", "personal"), `${siteBaseUrl()}/workspace/personal/profile?portal=student`);
    assert.equal(siteProfileUrl("console", "platform"), `${siteBaseUrl()}/workspace/platform/profile?portal=console`);
});

test("invalid workspaces are omitted without losing the portal", () => {
    for (const id of ["", "org:42", `org%3A${uuid}`, `org:${uuid}&portal=admin`, "personal#x", "other"]) {
        assert.equal(siteProfileUrl("teacher", id), `${profile}?portal=teacher`);
    }
});
