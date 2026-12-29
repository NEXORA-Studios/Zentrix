import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import { config } from "../base.js";
import { config as react } from "../react-internal.js";
import { nextJsConfig } from "../next.js";

for (const [name, overrideConfig] of Object.entries({ base: config, react, next: nextJsConfig })) {
    test(`${name}: discover TS and TSX and enforce real errors`, async () => {
        const cwd = name === "next" ? fileURLToPath(new URL("../../../apps/site/", import.meta.url)) : process.cwd();
        const lint = new ESLint({ cwd, overrideConfigFile: true, overrideConfig });
        for (const ext of ["js", "jsx", "mjs", "cjs", "ts", "tsx", "mts", "cts"]) {
            assert.equal(await lint.isPathIgnored(`src/example.${ext}`), false, ext);
        }
        for (const file of [".next/types/routes.ts", "dist/index.js", "coverage/index.js", "next-env.d.ts"]) {
            assert.equal(await lint.isPathIgnored(file), true, file);
        }
        const [result] = await lint.lintText("const unused: number = 1; export const View = () => <main />;", {
            filePath: "src/example.tsx",
        });
        assert.equal(result.fatalErrorCount, 0);
        assert.ok(result.messages.some((m) => m.ruleId === "@typescript-eslint/no-unused-vars" && m.severity === 2));
        const { rules } = await lint.calculateConfigForFile("src/example.tsx");
        if (name !== "base") assert.equal(rules["react-hooks/rules-of-hooks"][0], 2);
        if (name === "next") assert.equal(rules["@next/next/no-sync-scripts"][0], 2);
    });
}
