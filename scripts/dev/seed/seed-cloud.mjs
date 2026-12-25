#!/usr/bin/env node
/**
 * Seed the Supabase Cloud project used by Vercel + the hk execution node.
 *
 * Mirrors temp/reset-remote-demo.mjs fixtures, but talks to Cloud directly:
 * no SSH tunnel, seed.sql is executed through `pg` instead of docker psql.
 *
 *   node scripts/dev/seed/seed-cloud.mjs
 *
 * Reads the untracked credential file scripts/dev/seed/.env
 * (override with ZENTRIX_CLOUD_ENV=/path/to/file.env).
 *
 * Refuses to run over non-empty `public.profiles`.
 */
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";

const repoRoot = resolve(import.meta.dirname, "../../..");
const require = createRequire(resolve(repoRoot, "apps/api/package.json"));
const requireRoot = createRequire(resolve(repoRoot, "package.json"));
const { createClient } = require("@supabase/supabase-js");
const { Client } = requireRoot("pg");

const cloudEnvPath = process.env.ZENTRIX_CLOUD_ENV ?? resolve(import.meta.dirname, ".env");
const cloudEnv = Object.fromEntries(
    readFileSync(cloudEnvPath, "utf8")
        .split(/\r?\n/)
        .filter((line) => line && !line.startsWith("#") && line.includes("="))
        .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1).trim()])
);
const {
    SUPABASE_URL: url,
    SUPABASE_PUBLISHABLE_KEY: publishableKey,
    SUPABASE_SERVICE_ROLE_KEY: serviceRoleKey,
    DB_URL,
} = cloudEnv;
if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url ?? "") || !publishableKey || !serviceRoleKey || !DB_URL) {
    throw new Error(`${cloudEnvPath} is incomplete`);
}
const MODEL_ENVIRONMENT_KEY = null; // resolved from public.tasks after seed.sql
const RUNNER_IMAGE_DIGEST = "sha256:3dbbaad98b8cfe045959c3826853a96da6321de90b9494d664e83b92f7838b7a";

const authOptions = { auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false } };
const admin = createClient(url, serviceRoleKey, authOptions);

function checked(result, label) {
    if (result.error) throw new Error(`${label}: ${result.error.message}`);
    return result.data;
}

const credentialPath = resolve(repoRoot, "temp/demo-credentials.json");
const csvUsers = readFileSync(resolve(repoRoot, "supabase/seed-data/example-users.csv"), "utf8")
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((line) => {
        const [username, displayName, role] = line.split(",");
        return { username, displayName, role };
    });
const rawAccounts = existsSync(credentialPath)
    ? JSON.parse(readFileSync(credentialPath, "utf8")).accounts.map(({ username, displayName, role, password }) => ({
          username,
          displayName,
          role,
          password,
      }))
    : [{ username: "admin", displayName: "Local Administrator", role: "console" }, ...csvUsers].map((user) => ({
          ...user,
          password: `${randomBytes(15).toString("base64url")}!Aa1`,
      }));
const accounts = rawAccounts.map((account) => ({ ...account, role: account.role === "admin" ? "console" : account.role }));
if (
    accounts.length !== 11 ||
    !accounts.some((a) => a.username === "admin" && a.role === "console") ||
    accounts.filter((a) => a.role === "teacher").length !== 3 ||
    accounts.filter((a) => a.role === "student").length !== 7
) {
    throw new Error("Demo credentials do not match the expected fixture shape");
}
mkdirSync(resolve(repoRoot, "temp"), { recursive: true, mode: 0o700 });
writeFileSync(credentialPath, JSON.stringify({ endpoint: url, accounts }, null, 2) + "\n", { mode: 0o600 });

const db = new Client({ connectionString: DB_URL, ssl: { rejectUnauthorized: false } });
await db.connect();

const { rows: existing } = await db.query("select count(*)::int as n from public.profiles");
if (existing[0].n !== 0) throw new Error(`Cloud profiles table is not empty (${existing[0].n} rows); refusing to seed`);

console.log("1/6 creating auth users + profiles");
for (const account of accounts) {
    const created = checked(
        await admin.auth.admin.createUser({
            email: `${account.username}@app.zentrix`,
            password: account.password,
            email_confirm: true,
        }),
        `create auth user ${account.username}`
    );
    account.userId = created.user.id;
    const inserted = await admin.from("profiles").insert({
        user_id: account.userId,
        username: account.username,
        display_name: account.displayName,
        role: account.role,
        status: "active",
        must_change_password: account.role === "console",
    });
    if (inserted.error) {
        await admin.auth.admin.deleteUser(account.userId);
        throw new Error(`create profile ${account.username}: ${inserted.error.message}`);
    }
    console.log(`   ${account.role.padEnd(7)} ${account.username}`);
}

const adminAccount = accounts.find((a) => a.role === "console");
checked(
    await admin.from("audit_events").insert({
        actor_id: adminAccount.userId,
        action: "initial_admin_created",
        object_type: "profile",
        object_id: adminAccount.userId,
        result: "success",
        details: { username: adminAccount.username },
    }),
    "record initial administrator"
);
checked(
    await admin.from("profiles").update({ must_change_password: false }).eq("user_id", adminAccount.userId),
    "clear demo admin password change flag"
);

console.log("2/6 applying supabase/seed.sql");
await db.query(readFileSync(resolve(repoRoot, "supabase/seed.sql"), "utf8"));

console.log("3/6 uploading private course attachment");
const csv = readFileSync(resolve(repoRoot, "supabase/seed-data/temperature-samples.csv"));
checked(
    await admin.storage
        .from("course-content")
        .upload(
            "course/81000000-0000-0000-0000-000000000001/lesson/82000000-0000-0000-0000-000000000001/temperature-samples.csv",
            csv,
            { contentType: "text/csv", cacheControl: "3600", upsert: true }
        ),
    "upload course CSV"
);

console.log("4/6 demo class / offering / memberships / runtime setting");
const classId = "86000000-0000-0000-0000-000000000001";
const offeringId = "87000000-0000-0000-0000-000000000001";
checked(
    await admin
        .from("classes")
        .upsert({ id: classId, name: "本地调试班 · Python 入门", timezone: "Asia/Shanghai" }, { onConflict: "id" }),
    "create demo class"
);
checked(
    await admin.from("class_teachers").upsert(
        accounts.filter((a) => a.role === "teacher").map((a) => ({ class_id: classId, teacher_id: a.userId })),
        { onConflict: "class_id,teacher_id" }
    ),
    "assign teachers"
);
checked(
    await admin.from("class_memberships").upsert(
        accounts.filter((a) => a.role === "student").map((a) => ({ class_id: classId, student_id: a.userId })),
        { onConflict: "class_id,student_id" }
    ),
    "assign students"
);
checked(
    await admin.from("course_editors").upsert(
        accounts
            .filter((a) => a.role === "teacher")
            .map((a) => ({ course_id: "80000000-0000-0000-0000-000000000001", teacher_id: a.userId })),
        { onConflict: "course_id,teacher_id" }
    ),
    "assign course editors"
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
    "create demo offering"
);
checked(
    await admin.from("runtime_settings").upsert(
        {
            setting_key: "execution.concurrent_job_limit",
            setting_value: { value: 8 },
            description:
                "Configured maximum concurrent one-shot Notebook jobs, including automated tests; admission is enforced in the database.",
            updated_by: null,
            updated_at: new Date().toISOString(),
        },
        { onConflict: "setting_key" }
    ),
    "restore execution capacity setting"
);

console.log("5/6 verifying every account can log in and read its profile");
for (const account of accounts) {
    const client = createClient(url, publishableKey, authOptions);
    const login = checked(
        await client.auth.signInWithPassword({ email: `${account.username}@app.zentrix`, password: account.password }),
        `login ${account.username}`
    );
    if (login.user.id !== account.userId) throw new Error(`auth identity mismatch for ${account.username}`);
    const profileData = checked(await client.rpc("get_my_profile"), `get_my_profile ${account.username}`);
    const profile = Array.isArray(profileData) ? profileData[0] : profileData;
    if (profile?.role !== account.role || profile?.must_change_password !== false) {
        throw new Error(`profile state mismatch for ${account.username}`);
    }
    await client.auth.signOut({ scope: "local" });
}
console.log("   all 11 accounts ok");

console.log("6/6 registering the managed environment (runner image digest)");
const adminClient = createClient(url, publishableKey, authOptions);
checked(
    await adminClient.auth.signInWithPassword({
        email: `${adminAccount.username}@app.zentrix`,
        password: adminAccount.password,
    }),
    "admin login for environment registration"
);
const { rows: envKeyRows } = await db.query(
    "select environment_key from public.tasks where environment_key is not null limit 1"
);
const environmentKey = envKeyRows[0]?.environment_key;
if (!environmentKey) throw new Error("no task environment_key after seed");
console.log(`   environment key: ${environmentKey} (len ${environmentKey.length})`);
const upserted = await adminClient.rpc("admin_upsert_environment", {
    p_environment_key: environmentKey,
    p_display_name: "Python 基础 · pytest",
    p_category: "python_basic",
    p_python_version: "3.12",
    p_image_digest: RUNNER_IMAGE_DIGEST,
    p_dependency_lock: JSON.stringify({
        python: "3.12",
        pytest: "8.3.4",
        base_image: "python:3.12-slim@sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016",
        entrypoint: "zentrix_runner.py",
        built_on: "hk.yuns-lab.tech (rootless user zentrix)",
    }),
});
if (upserted.error) throw new Error(`admin_upsert_environment: ${upserted.error.message}`);

console.log("   verifying student read path");
const student = createClient(url, publishableKey, authOptions);
const studentAccount = accounts.find((a) => a.username === "student-1");
checked(
    await student.auth.signInWithPassword({
        email: `${studentAccount.username}@app.zentrix`,
        password: studentAccount.password,
    }),
    "student login"
);
const lessonAccess = checked(await student.rpc("get_offering_lesson_access", { p_offering_id: offeringId }), "lesson access");
const lessonBody = checked(
    await student.rpc("get_lesson_content", { p_offering_id: offeringId, p_lesson_id: "82000000-0000-0000-0000-000000000001" }),
    "lesson content"
);
const taskBody = checked(
    await student.rpc("get_task_content", { p_offering_id: offeringId, p_task_id: "85000000-0000-0000-0000-000000000001" }),
    "task content"
);
if (
    !lessonAccess.some((row) => row.slug === "getting-started" && row.is_open) ||
    !String(lessonBody).includes("Hello, Python") ||
    !taskBody?.length
) {
    throw new Error("student course fixture did not pass access checks");
}
const signed = checked(
    await student.storage
        .from("course-content")
        .createSignedUrl(
            "course/81000000-0000-0000-0000-000000000001/lesson/82000000-0000-0000-0000-000000000001/temperature-samples.csv",
            60
        ),
    "create signed URL"
);
const csvResponse = await fetch(signed.signedUrl);
if (!csvResponse.ok || !(await csvResponse.text()).startsWith("celsius,fahrenheit")) {
    throw new Error("student could not download the private course CSV");
}
await student.auth.signOut({ scope: "local" });

const summary = await db.query(`
    select (select count(*) from public.profiles)::int as profiles,
           (select count(*) from public.class_memberships)::int as memberships,
           (select count(*) from public.tasks)::int as tasks,
           (select count(*) from public.managed_environments)::int as environments,
           (select count(*) from public.execution_nodes)::int as nodes,
           (select status from public.managed_environments limit 1) as environment_status`);
console.log("   ", JSON.stringify(summary.rows[0]));

await db.end();
console.log("\nCloud seed complete.");
