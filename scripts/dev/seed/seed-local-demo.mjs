import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const require = createRequire(resolve(root, "apps/api/package.json"));
const consoleRequire = createRequire(resolve(root, "apps/console/package.json"));
const { createClient } = require("@supabase/supabase-js");
function runConsoleScript(name, extraEnv = {}) {
    // Console scripts predate the move of the Supabase dependency into apps/api.
    const source = readFileSync(resolve(root, "apps/console/scripts", name), "utf8")
        .replace('"@supabase/supabase-js"', JSON.stringify(pathToFileURL(require.resolve("@supabase/supabase-js")).href))
        .replace('"@next/env"', JSON.stringify(pathToFileURL(consoleRequire.resolve("@next/env")).href));
    execFileSync(process.execPath, ["--input-type=module"], {
        cwd: resolve(root, "apps/console"),
        input: source,
        stdio: ["pipe", "inherit", "inherit"],
        env: {
            ...process.env,
            NEXT_PUBLIC_SUPABASE_URL: status.API_URL,
            SUPABASE_SERVICE_ROLE_KEY: status.SERVICE_ROLE_KEY,
            ...extraEnv,
        },
    });
}
const status = JSON.parse(
    execFileSync("supabase", ["status", "--output", "json"], {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
    })
);
if (status.API_URL !== "http://127.0.0.1:54321") throw new Error("Refusing to seed a nonlocal or unexpected endpoint");
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const admin = createClient(status.API_URL, status.SERVICE_ROLE_KEY, options);
function checked(result, label) {
    if (result.error) throw new Error(`${label}: ${result.error.message}`);
    return result.data;
}
const csvUsers = readFileSync(resolve(root, "supabase/seed-data/example-users.csv"), "utf8")
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((line) => {
        const [username, displayName, role] = line.split(",");
        return { username, displayName, role };
    });
const credentialPath = resolve(root, "temp/local-demo-credentials.json");
const rawAccounts = existsSync(credentialPath)
    ? JSON.parse(readFileSync(credentialPath, "utf8")).accounts
    : [{ username: "admin", displayName: "Local Administrator", role: "console" }, ...csvUsers].map((user) => ({
          ...user,
          password: `${randomBytes(15).toString("base64url")}!Aa1`,
      }));
const accounts = rawAccounts.map((user) => ({ ...user, role: user.role === "admin" ? "console" : user.role }));
writeFileSync(credentialPath, JSON.stringify({ endpoint: status.API_URL, accounts }, null, 2) + "\n", { mode: 0o600 });
const adminAccount = accounts.find((user) => user.role === "console");
const existingAdmins = checked(
    await admin.from("profiles").select("username").eq("role", "console"),
    "Look up platform operators"
);
if (!existingAdmins.length) {
    runConsoleScript("bootstrap-admin.mjs", {
        ZENTRIX_BOOTSTRAP_ADMIN_USERNAME: adminAccount.username,
        ZENTRIX_BOOTSTRAP_ADMIN_NAME: adminAccount.displayName,
        ZENTRIX_BOOTSTRAP_ADMIN_PASSWORD: adminAccount.password,
    });
} else if (!existingAdmins.some((user) => user.username === adminAccount.username)) {
    throw new Error("Unexpected existing administrator; refusing to change accounts");
}
for (const account of accounts) {
    let profile = checked(
        await admin.from("profiles").select("user_id,role").eq("username", account.username).maybeSingle(),
        "Look up account"
    );
    if (!profile) {
        const data = checked(
            await admin.auth.admin.createUser({
                email: `${account.username}@app.zentrix`,
                password: account.password,
                email_confirm: true,
            }),
            `Create ${account.username}`
        );
        const result = await admin.from("profiles").insert({
            user_id: data.user.id,
            username: account.username,
            display_name: account.displayName,
            role: account.role,
            status: "active",
            must_change_password: false,
        });
        if (result.error) {
            checked(await admin.auth.admin.deleteUser(data.user.id), "Clean up incomplete account");
            checked(result, "Create profile");
        }
        profile = { user_id: data.user.id, role: account.role };
    }
    if (profile.role !== account.role) throw new Error(`Unexpected role for ${account.username}`);
    account.userId = profile.user_id;
}
// These are local fixtures with generated passwords, ready for UI debugging.
checked(
    await admin.from("profiles").update({ must_change_password: false }).eq("user_id", adminAccount.userId),
    "Prepare local admin fixture"
);
writeFileSync(credentialPath, JSON.stringify({ endpoint: status.API_URL, accounts }, null, 2) + "\n", { mode: 0o600 });
execFileSync(
    "docker",
    ["exec", "-i", "supabase_db_zentrix", "psql", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres"],
    {
        input: readFileSync(resolve(root, "supabase/seed.sql")),
        stdio: ["pipe", "inherit", "inherit"],
    }
);
runModeratorScript("seed-course-files.mjs");
const classId = "86000000-0000-0000-0000-000000000001";
const offeringId = "87000000-0000-0000-0000-000000000001";
checked(
    await admin
        .from("classes")
        .upsert({ id: classId, name: "本地调试班 · Python 入门", timezone: "Asia/Shanghai" }, { onConflict: "id" }),
    "Create class"
);
checked(
    await admin.from("class_teachers").upsert(
        accounts.filter((u) => u.role === "teacher").map((u) => ({ class_id: classId, teacher_id: u.userId })),
        { onConflict: "class_id,teacher_id" }
    ),
    "Assign teachers"
);
checked(
    await admin.from("class_memberships").upsert(
        accounts.filter((u) => u.role === "student").map((u) => ({ class_id: classId, student_id: u.userId })),
        { onConflict: "class_id,student_id" }
    ),
    "Assign students"
);
checked(
    await admin.from("course_editors").upsert(
        accounts
            .filter((u) => u.role === "teacher")
            .map((u) => ({ course_id: "80000000-0000-0000-0000-000000000001", teacher_id: u.userId })),
        { onConflict: "course_id,teacher_id" }
    ),
    "Assign course editors"
);
checked(
    await admin.from("class_course_offerings").upsert(
        {
            id: offeringId,
            class_id: classId,
            course_version_id: "81000000-0000-0000-0000-000000000001",
            name: "Python 入门 · 本地调试",
            timezone: "Asia/Shanghai",
        },
        { onConflict: "id" }
    ),
    "Arrange example course"
);
const credentialsMarkdown = [
    "# 本地调试账号",
    "",
    "仅用于 http://127.0.0.1:54321 的本地 Supabase，密码为随机生成。",
    "",
    "| 角色 | 用户名 | 密码 |",
    "| --- | --- | --- |",
    ...accounts.map((u) => `| ${u.role} | ${u.username} | ${u.password} |`),
    "",
    "学员端：http://localhost:8401",
    "教师端：http://localhost:8402",
    "组织管理端：http://localhost:8403",
    "平台运维端：http://localhost:8404",
    "",
    "示例班级：本地调试班 · Python 入门。示例课程：Python 入门：从变量到实训。",
    "示例账号无需首次改密；执行节点未启用，原有运行和提交门槛保持有效。",
    "",
].join("\n");
writeFileSync(resolve(root, "temp/local-demo-credentials.md"), credentialsMarkdown, { mode: 0o600 });
console.log(
    `Prepared ${accounts.length} local accounts, one class/offering, example course and private CSV. Credentials: temp/local-demo-credentials.md`
);
