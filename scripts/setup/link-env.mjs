#!/usr/bin/env node
/**
 * 将仓库根目录的共享 env 文件软链接到各 app。
 *
 * 根目录 .env.local（Web 共享）由 .gitignore 忽略；API env 保留在 apps/api/.env.local。
 *
 * 用法：pnpm env:link
 */
import { existsSync, lstatSync, mkdirSync, readlinkSync, symlinkSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const WEB_APPS = ["site", "student", "teacher", "admin", "console"];
const LINKS = WEB_APPS.map((app) => ({ dir: `apps/${app}`, file: ".env.local", source: ".env.local" }));

function ensureLink({ dir, file, source: sourceName }) {
    const source = resolve(root, sourceName);
    if (!existsSync(source)) {
        const example = sourceName.replace(/\.local$/, ".example");
        throw new Error(`缺少根目录 ${sourceName}；请先执行 cp ${example} ${sourceName}`);
    }
    const targetDir = resolve(root, dir);
    mkdirSync(targetDir, { recursive: true });
    const linkPath = resolve(targetDir, file);
    const relativeTarget = relative(targetDir, source);

    try {
        const stat = lstatSync(linkPath);
        if (stat.isSymbolicLink() && readlinkSync(linkPath) === relativeTarget) {
            console.log(`[ok] ${dir}/${file} -> ${relativeTarget}`);
            return;
        }
        throw new Error(`${dir}/${file} 已存在且不是预期的软链接；为避免覆盖真实环境文件，请先手动迁移或删除`);
    } catch (error) {
        if (error.code !== "ENOENT") throw error;
    }

    symlinkSync(relativeTarget, linkPath, "file");
    console.log(`[link] ${dir}/${file} -> ${relativeTarget}`);
}

for (const link of LINKS) ensureLink(link);
