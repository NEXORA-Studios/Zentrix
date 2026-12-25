#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 NEXORA Studios
/**
 * Idempotent remote seed for the ZENTRIX Supabase project.
 *
 *   pnpm setup:seed
 *
 * Reads apps/api/.env.local (or the process environment):
 *   NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
 *   SUPABASE_SERVICE_ROLE_KEY, DB_URL
 *
 * Optional:
 *   ZENTRIX_SEED_ADMIN_USERNAME (default "admin")
 *   ZENTRIX_SEED_ADMIN_NAME (default "Admin")
 *   ZENTRIX_SEED_ADMIN_PASSWORD (rotate/ensure the console admin password)
 *   ZENTRIX_SEED_ENV_IMAGE_DIGEST (pin a runner digest when the environment is missing)
 *
 * Safe to re-run: upserts fixed-UUID fixtures, never deletes data, and never
 * overwrites an existing managed environment. Apply migrations first with
 * `supabase db push --db-url "$DB_URL"`.
 */
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import process from "node:process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
nextEnv.loadEnvConfig(resolve(repoRoot, "apps/api"), process.env.NODE_ENV !== "production");

const requireApi = createRequire(resolve(repoRoot, "apps/api/package.json"));
const requireRoot = createRequire(resolve(repoRoot, "package.json"));
const { createClient } = requireApi("@supabase/supabase-js");
const { Client } = requireRoot("pg");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const dbUrl = process.env.DB_URL;
if (!url || !publishableKey || !serviceRoleKey || !dbUrl) {
    throw new Error(
        "Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SERVICE_ROLE_KEY and DB_URL in apps/api/.env.local"
    );
}
if (!/^https:\/\//.test(url)) {
    throw new Error("Remote seed requires an https Supabase URL");
}

const COURSE_ID = "80000000-0000-0000-0000-000000000001";
const VERSION_ID = "81000000-0000-0000-0000-000000000001";
const LESSON_ID = "82000000-0000-0000-0000-000000000001";
const CHECK_START_ID = "83000000-0000-0000-0000-000000000002";
const CHECK_VARIABLES_ID = "83000000-0000-0000-0000-000000000001";
const TASK_ID = "85000000-0000-0000-0000-000000000001";
const CLASS_ID = "86000000-0000-0000-0000-000000000001";
const OFFERING_ID = "87000000-0000-0000-0000-000000000001";
const CSV_OBJECT_PATH = `course/${VERSION_ID}/lesson/${LESSON_ID}/temperature-samples.csv`;
const DEFAULT_RUNNER_IMAGE_DIGEST = "sha256:3dbbaad98b8cfe045959c3826853a96da6321de90b9494d664e83b92f7838b7a";

const authOptions = { auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false } };
const admin = createClient(url, serviceRoleKey, authOptions);
const db = new Client({
    connectionString: dbUrl,
    ssl: /sslmode=disable\b/.test(dbUrl) ? false : { rejectUnauthorized: false },
});
const credentialPath = resolve(repoRoot, "temp/seed-credentials.json");

function checked(result, label) {
    if (result.error) throw new Error(`${label}: ${result.error.message}`);
    return result.data;
}

function generatePassword() {
    return `${randomBytes(18).toString("base64url")}!Aa1`;
}

function readCredentialPassword(username) {
    if (!existsSync(credentialPath)) return null;
    const data = JSON.parse(readFileSync(credentialPath, "utf8"));
    return data.accounts?.find((account) => account.username === username)?.password ?? null;
}

function saveCredential(account) {
    const existing = existsSync(credentialPath) ? JSON.parse(readFileSync(credentialPath, "utf8")) : { accounts: [] };
    const accounts = (existing.accounts ?? []).filter((entry) => entry.username !== account.username);
    accounts.push({
        username: account.username,
        displayName: account.displayName,
        role: "console",
        password: account.password,
    });
    mkdirSync(dirname(credentialPath), { recursive: true, mode: 0o700 });
    writeFileSync(credentialPath, JSON.stringify({ endpoint: url, accounts }, null, 2) + "\n", { mode: 0o600 });
}

function readSeedAdminConfig() {
    const username = (process.env.ZENTRIX_SEED_ADMIN_USERNAME ?? "admin").trim().toLowerCase();
    const displayName = process.env.ZENTRIX_SEED_ADMIN_NAME?.trim() || "Admin";
    const password = process.env.ZENTRIX_SEED_ADMIN_PASSWORD ?? null;
    if (!/^[a-z0-9._-]{3,40}$/.test(username)) throw new Error("ZENTRIX_SEED_ADMIN_USERNAME must match ^[a-z0-9._-]{3,40}$");
    if (displayName.length < 1 || displayName.length > 80) throw new Error("ZENTRIX_SEED_ADMIN_NAME must be 1-80 characters");
    if (password !== null && (password.length < 8 || password.length > 256)) {
        throw new Error("ZENTRIX_SEED_ADMIN_PASSWORD must be 8-256 characters");
    }
    return { username, displayName, password };
}

async function ensureConsoleAdmin() {
    const desired = readSeedAdminConfig();
    const { rows: operators } = await db.query(`
        select distinct p.user_id, p.username, p.display_name, p.status, a.email
        from public.profiles p
        join auth.users a on a.id = p.user_id
        where p.role = 'console'::public.app_role
           or exists (
               select 1 from public.user_roles ur
               where ur.user_id = p.user_id and ur.role = 'console'::public.app_role
           )
        order by p.username
    `);

    if (operators.length > 0) {
        const explicitUsername = Boolean(process.env.ZENTRIX_SEED_ADMIN_USERNAME);
        const matched =
            operators.find((operator) => operator.username === desired.username) ?? (explicitUsername ? null : operators[0]);
        if (!matched) {
            throw new Error(
                `A platform operator already exists (${operators.map((operator) => operator.username).join(", ")}); set ZENTRIX_SEED_ADMIN_USERNAME to reuse one`
            );
        }
        if (matched.status !== "active") {
            throw new Error(`Platform operator ${matched.username} is disabled; refusing to re-enable it`);
        }
        await db.query(
            `update public.profiles
             set role = 'console'::public.app_role,
                 status = 'active'::public.account_status,
                 must_change_password = false,
                 role_activated = true,
                 updated_at = now()
             where user_id = $1`,
            [matched.user_id]
        );
        await db.query(
            `insert into public.user_roles (user_id, role)
             values ($1, 'console'::public.app_role)
             on conflict (user_id, role) do nothing`,
            [matched.user_id]
        );
        let password = desired.password ?? readCredentialPassword(matched.username);
        if (desired.password) {
            checked(
                await admin.auth.admin.updateUserById(matched.user_id, {
                    password: desired.password,
                    email_confirm: true,
                }),
                "update console administrator password"
            );
            saveCredential({ username: matched.username, displayName: matched.display_name, password: desired.password });
            password = desired.password;
        }
        return {
            userId: matched.user_id,
            username: matched.username,
            displayName: matched.display_name,
            email: matched.email,
            password,
            created: false,
        };
    }

    const email = `${desired.username}@app.zentrix`;
    const password = desired.password ?? generatePassword();
    const { rows: authRows } = await db.query("select id from auth.users where lower(email) = lower($1) limit 1", [email]);
    let userId;
    if (authRows.length > 0) {
        userId = authRows[0].id;
        checked(
            await admin.auth.admin.updateUserById(userId, { password, email_confirm: true }),
            `reset orphan auth user ${desired.username}`
        );
    } else {
        const created = checked(
            await admin.auth.admin.createUser({ email, password, email_confirm: true }),
            `create console auth user ${desired.username}`
        );
        userId = created.user.id;
    }

    const createdAuth = authRows.length === 0;
    await db.query("begin");
    try {
        await db.query(
            `insert into public.profiles (user_id, username, display_name, role, status, must_change_password, role_activated, email)
             values ($1, $2, $3, 'console'::public.app_role, 'active'::public.account_status, false, true, $4)
             on conflict (user_id) do update set
                 username = excluded.username,
                 display_name = excluded.display_name,
                 role = 'console'::public.app_role,
                 status = 'active'::public.account_status,
                 must_change_password = false,
                 role_activated = true,
                 email = coalesce(public.profiles.email, excluded.email),
                 updated_at = now()`,
            [userId, desired.username, desired.displayName, email]
        );
        await db.query(
            `insert into public.user_roles (user_id, role)
             values ($1, 'console'::public.app_role)
             on conflict (user_id, role) do nothing`,
            [userId]
        );
        if (createdAuth) {
            await db.query(
                `insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
                 values ($1::uuid, 'initial_admin_created', 'profile', $1::text, 'success', jsonb_build_object('username', $2::text))`,
                [userId, desired.username]
            );
        }
        await db.query("commit");
    } catch (error) {
        await db.query("rollback").catch(() => {});
        if (createdAuth) await admin.auth.admin.deleteUser(userId).catch(() => {});
        throw error;
    }

    saveCredential({ username: desired.username, displayName: desired.displayName, password });
    return {
        userId,
        username: desired.username,
        displayName: desired.displayName,
        email,
        password,
        created: true,
    };
}

async function applyCourseFixture() {
    const seedSql = readFileSync(resolve(repoRoot, "supabase/seed.sql"), "utf8");
    await db.query(seedSql);
    const { rows } = await db.query(
        `select (select count(*)::int from public.courses where id = $1) as courses,
                (select count(*)::int from public.lessons where course_version_id = $2) as lessons,
                (select count(*)::int from public.assessment_questions where check_id in ($3, $4)) as questions,
                (select count(*)::int from public.tasks where course_version_id = $2) as tasks`,
        [COURSE_ID, VERSION_ID, CHECK_START_ID, CHECK_VARIABLES_ID]
    );
    const fixture = rows[0];
    if (fixture.courses !== 1 || fixture.lessons !== 2 || fixture.questions !== 3 || fixture.tasks !== 1) {
        throw new Error(
            `seed.sql fixture verification failed (courses=${fixture.courses}, lessons=${fixture.lessons}, questions=${fixture.questions}, tasks=${fixture.tasks}); is there an active console profile?`
        );
    }
    return fixture;
}

async function uploadCourseCsv() {
    const csv = readFileSync(resolve(repoRoot, "supabase/seed-data/temperature-samples.csv"));
    checked(
        await admin.storage.from("course-content").upload(CSV_OBJECT_PATH, csv, {
            contentType: "text/csv",
            cacheControl: "3600",
            upsert: true,
        }),
        "upload course CSV"
    );
    const downloaded = checked(await admin.storage.from("course-content").download(CSV_OBJECT_PATH), "download course CSV");
    if (!(await downloaded.text()).startsWith("celsius,fahrenheit")) {
        throw new Error("uploaded course CSV content mismatch");
    }
    const { rows } = await db.query(
        "select count(*)::int as n from storage.objects where bucket_id = 'course-content' and name = $1",
        [CSV_OBJECT_PATH]
    );
    if (rows[0].n !== 1) throw new Error("course CSV object was not recorded in storage.objects");
}

async function applyClassFixture() {
    await db.query(
        `insert into public.classes (id, name, timezone)
         values ($1, $2, $3)
         on conflict (id) do update set name = excluded.name, timezone = excluded.timezone`,
        [CLASS_ID, "示例班级 · Python 入门", "Asia/Shanghai"]
    );
    await db.query(
        `insert into public.class_course_offerings (id, class_id, course_version_id, name, timezone)
         values ($1, $2, $3, $4, $5)
         on conflict (id) do update set
             class_id = excluded.class_id,
             course_version_id = excluded.course_version_id,
             name = excluded.name,
             timezone = excluded.timezone`,
        [OFFERING_ID, CLASS_ID, VERSION_ID, "Python 入门 · 示例开课", "Asia/Shanghai"]
    );
    const { rows: teachers } = await db.query(
        `select user_id from public.profiles
         where role = 'teacher'::public.app_role and status = 'active'::public.account_status
         order by username`
    );
    for (const teacher of teachers) {
        await db.query(
            `insert into public.class_teachers (class_id, teacher_id)
             values ($1, $2)
             on conflict (class_id, teacher_id) do nothing`,
            [CLASS_ID, teacher.user_id]
        );
        await db.query(
            `insert into public.course_editors (course_id, teacher_id, is_owner)
             values ($1, $2, false)
             on conflict (course_id, teacher_id) do nothing`,
            [COURSE_ID, teacher.user_id]
        );
    }
    const { rows: students } = await db.query(
        `select user_id from public.profiles
         where role = 'student'::public.app_role and status = 'active'::public.account_status
         order by username`
    );
    for (const student of students) {
        await db.query(
            `insert into public.class_memberships (class_id, student_id)
             values ($1, $2)
             on conflict (class_id, student_id) do nothing`,
            [CLASS_ID, student.user_id]
        );
    }
    return { teachers: teachers.length, students: students.length };
}

async function ensureManagedEnvironment(adminAccount) {
    const { rows: taskRows } = await db.query("select environment_key from public.tasks where id = $1", [TASK_ID]);
    const environmentKey = taskRows[0]?.environment_key;
    if (!environmentKey) throw new Error("Seeded task is missing environment_key");
    const { rows: existing } = await db.query(
        "select status, image_digest from public.managed_environments where environment_key = $1",
        [environmentKey]
    );
    if (existing.length > 0) {
        console.log(`   ${environmentKey} already registered (${existing[0].status}); leaving status and digest untouched`);
        return { environmentKey, created: false, status: existing[0].status };
    }
    const digest = process.env.ZENTRIX_SEED_ENV_IMAGE_DIGEST ?? DEFAULT_RUNNER_IMAGE_DIGEST;
    if (!/^sha256:[0-9a-f]{64}$/.test(digest)) {
        throw new Error("ZENTRIX_SEED_ENV_IMAGE_DIGEST must be a sha256:<64 hex> digest");
    }
    const dependencyLock = JSON.stringify({
        python: "3.12",
        pytest: "8.3.4",
        base_image: "python:3.12-slim@sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016",
        entrypoint: "zentrix_runner.py",
    });
    await db.query("begin");
    try {
        await db.query(
            `insert into public.managed_environments
                (environment_key, display_name, category, python_version, image_digest, dependency_lock, status, created_by)
             values ($1, $2, 'python_basic', '3.12', $3, $4, 'unverified', $5)`,
            [environmentKey, "Python 基础 · pytest", digest, dependencyLock, adminAccount.userId]
        );
        await db.query(
            `insert into public.audit_events (actor_id, action, object_type, object_id, result, details)
             values ($1, 'managed_environment_saved', 'managed_environment', $2, 'success',
                     jsonb_build_object('category', 'python_basic', 'image_digest', $3::text))`,
            [adminAccount.userId, environmentKey, digest]
        );
        await db.query("commit");
    } catch (error) {
        await db.query("rollback");
        throw error;
    }
    console.log(`   registered ${environmentKey} as unverified (digest ${digest.slice(0, 19)}…)`);
    return { environmentKey, created: true, status: "unverified" };
}

async function verifyState(adminAccount, environmentKey) {
    const { rows } = await db.query(
        `select (select count(*)::int from public.profiles where role = 'console'::public.app_role and status = 'active'::public.account_status) as console_admins,
                (select count(*)::int from public.profiles) as profiles,
                (select count(*)::int from public.courses where id = $1) as courses,
                (select count(*)::int from public.tasks where course_version_id = $2) as tasks,
                (select count(*)::int from public.class_course_offerings where id = $3) as offerings,
                (select count(*)::int from public.managed_environments where environment_key = $4) as environments`,
        [COURSE_ID, VERSION_ID, OFFERING_ID, environmentKey]
    );
    const summary = rows[0];
    if (
        summary.console_admins < 1 ||
        summary.courses !== 1 ||
        summary.tasks !== 1 ||
        summary.offerings !== 1 ||
        summary.environments !== 1
    ) {
        throw new Error(`Remote seed verification failed: ${JSON.stringify(summary)}`);
    }

    if (!adminAccount.password) {
        console.log("   console login check skipped (unknown password; set ZENTRIX_SEED_ADMIN_PASSWORD to verify)");
        return summary;
    }
    const client = createClient(url, publishableKey, authOptions);
    const login = checked(
        await client.auth.signInWithPassword({ email: adminAccount.email, password: adminAccount.password }),
        "console login"
    );
    if (login.user.id !== adminAccount.userId) throw new Error("console login identity mismatch");
    const profileData = checked(await client.rpc("get_my_profile"), "get_my_profile");
    const profile = Array.isArray(profileData) ? profileData[0] : profileData;
    if (profile?.role !== "console" || profile?.status !== "active" || profile?.must_change_password !== false) {
        throw new Error("console profile state mismatch after seed");
    }
    await client.auth.signOut({ scope: "local" });
    console.log("   console administrator login and profile verified");
    return summary;
}

try {
    await db.connect();
    const { rows: readiness } = await db.query(`
        select to_regclass('public.profiles') is not null as profiles,
               exists (
                   select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid
                   where t.typname = 'app_role' and e.enumlabel = 'console'
               ) as console_role
    `);
    if (!readiness[0].profiles || !readiness[0].console_role) {
        throw new Error('Remote schema is missing migrations; run `supabase db push --db-url "$DB_URL"` first');
    }
    console.log(`Seeding ${new URL(url).host}`);

    console.log("1/7 ensuring console administrator");
    const adminAccount = await ensureConsoleAdmin();
    console.log(
        `   ${adminAccount.created ? "created" : "reusing"} console administrator ${adminAccount.username} (${adminAccount.userId})`
    );

    console.log("2/7 applying supabase/seed.sql (example course)");
    const fixture = await applyCourseFixture();
    console.log(
        `   course=${fixture.courses} lessons=${fixture.lessons} questions=${fixture.questions} tasks=${fixture.tasks}`
    );

    console.log("3/7 uploading private course attachment");
    await uploadCourseCsv();
    console.log(`   ${CSV_OBJECT_PATH}`);

    console.log("4/7 upserting example class, offering and existing staff/student links");
    const links = await applyClassFixture();
    console.log(`   linked teachers=${links.teachers} students=${links.students}`);

    console.log("5/7 ensuring managed execution environment");
    const environment = await ensureManagedEnvironment(adminAccount);

    console.log("6/7 verifying remote state");
    const summary = await verifyState(adminAccount, environment.environmentKey);
    console.log(`   ${JSON.stringify({ ...summary, environment: environment.status })}`);

    console.log("7/7 done");
    if (adminAccount.password) {
        console.log(`   credentials: ${credentialPath}`);
    }
} finally {
    await db.end().catch(() => {});
}
