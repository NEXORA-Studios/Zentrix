import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier/flat";
import turbo from "eslint-plugin-turbo";
import globals from "globals";
import tseslint from "typescript-eslint";

export const config = defineConfig(
    globalIgnores([
        "**/.next/**",
        "**/.turbo/**",
        "**/dist/**",
        "**/out/**",
        "**/build/**",
        "**/coverage/**",
        "**/next-env.d.ts",
    ]),
    {
        files: ["**/*.{js,mjs,cjs,jsx,ts,tsx,mts,cts}"],
        extends: [js.configs.recommended],
        languageOptions: { globals: globals.node, parserOptions: { ecmaFeatures: { jsx: true } } },
        plugins: { turbo },
        rules: { "turbo/no-undeclared-env-vars": "warn" },
    },
    {
        files: ["**/*.{ts,tsx,mts,cts}"],
        extends: [tseslint.configs.recommended],
        rules: {
            "@typescript-eslint/no-unused-vars": [
                "error",
                { args: "all", argsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
            ],
        },
    },
    prettier
);
