import { randomBytes, randomUUID } from "node:crypto";
import process from "node:process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const { loadEnvConfig } = nextEnv;
loadEnvConfig(resolve(repoRoot, "apps/api"), process.env.NODE_ENV !== "production");

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!supabaseUrl || !serviceRoleKey || !publishableKey)
    throw new Error("Configure local Supabase URL, publishable key, and server-only service key");
const hostname = new URL(supabaseUrl).hostname;
if (!new Set(["localhost", "127.0.0.1", "::1"]).has(hostname))
    throw new Error("This smoke test is restricted to a local Supabase instance");

const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
});
const token = randomBytes(6).toString("hex");
const classId = randomUUID();
const offeringId = randomUUID();
const users = [];

async function createSmokeUser(role) {
    const username = `smoke-${role}-${token}`;
    const password = randomBytes(24).toString("base64url");
    const { data, error } = await admin.auth.admin.createUser({
        email: `${username}@app.zentrix`,
        password,
        email_confirm: true,
    });
    if (error || !data.user) throw new Error(`Could not create local ${role}: ${error?.message ?? "unknown error"}`);
    const user = { id: data.user.id, username, password, role };
    users.push(user);
    const { error: profileError } = await admin.from("profiles").insert({
        user_id: user.id,
        username,
        display_name: `Smoke ${role}`,
        role,
        status: "active",
        must_change_password: false,
    });
    if (profileError) throw new Error(`Could not create ${role} profile: ${profileError.message}`);
    return user;
}

async function signIn(user) {
    const client = createClient(supabaseUrl, publishableKey, {
        auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
    });
    const { data, error } = await client.auth.signInWithPassword({
        email: `${user.username}@app.zentrix`,
        password: user.password,
    });
    if (error || !data.user) throw new Error(`Could not authenticate local ${user.role}: ${error?.message ?? "unknown error"}`);
    return client;
}

async function expectRejected(label, result, expectedCode) {
    if (!result.error || (expectedCode && result.error.code !== expectedCode)) {
        throw new Error(`${label} should be rejected${expectedCode ? ` with ${expectedCode}` : ""}`);
    }
}

let classCreated = false;
let offeringCreated = false;
try {
    const teacher = await createSmokeUser("teacher");
    const student = await createSmokeUser("student");

    const { error: classError } = await admin
        .from("classes")
        .insert({ id: classId, name: `Smoke ${token}`, timezone: "Asia/Shanghai" });
    if (classError) throw new Error(`Could not create smoke class: ${classError.message}`);
    classCreated = true;
    const [{ error: teacherError }, { error: memberError }] = await Promise.all([
        admin.from("class_teachers").insert({ class_id: classId, teacher_id: teacher.id }),
        admin.from("class_memberships").insert({ class_id: classId, student_id: student.id }),
    ]);
    if (teacherError || memberError)
        throw new Error(`Could not assign smoke users: ${teacherError?.message ?? memberError?.message}`);

    const { error: offeringError } = await admin.from("class_course_offerings").insert({
        id: offeringId,
        class_id: classId,
        course_version_id: "81000000-0000-0000-0000-000000000001",
        name: `Smoke Python ${token}`,
        timezone: "Asia/Shanghai",
    });
    if (offeringError) throw new Error(`Could not arrange seeded course: ${offeringError.message}`);
    offeringCreated = true;

    const studentClient = await signIn(student);
    const teacherClient = await signIn(teacher);
    const [{ data: studentProfile, error: studentProfileError }, { data: teacherProfile, error: teacherProfileError }] =
        await Promise.all([studentClient.rpc("get_my_profile"), teacherClient.rpc("get_my_profile")]);
    const studentProfileRow = Array.isArray(studentProfile) ? studentProfile[0] : studentProfile;
    const teacherProfileRow = Array.isArray(teacherProfile) ? teacherProfile[0] : teacherProfile;
    if (
        studentProfileError ||
        teacherProfileError ||
        studentProfileRow?.role !== "student" ||
        teacherProfileRow?.role !== "teacher"
    ) {
        throw new Error("Role-specific Supabase Auth profile check failed");
    }
    const { data: teacherOffering, error: teacherOfferingError } = await teacherClient
        .from("class_course_offerings")
        .select("id")
        .eq("id", offeringId)
        .maybeSingle();
    if (teacherOfferingError || teacherOffering?.id !== offeringId)
        throw new Error("Assigned teacher could not read the class arrangement");

    const [{ data: lessonAccess }, { data: lessonBody }, { data: taskBody }] = await Promise.all([
        studentClient.rpc("get_offering_lesson_access", { p_offering_id: offeringId }),
        studentClient.rpc("get_lesson_content", {
            p_offering_id: offeringId,
            p_lesson_id: "82000000-0000-0000-0000-000000000001",
        }),
        studentClient.rpc("get_task_content", { p_offering_id: offeringId, p_task_id: "85000000-0000-0000-0000-000000000001" }),
    ]);
    if (
        !lessonAccess?.some((item) => item.slug === "getting-started" && item.is_open) ||
        !String(lessonBody).includes("Hello, Python") ||
        !taskBody?.length
    ) {
        throw new Error("Student course, lesson, or practice access smoke check failed");
    }

    const assetFolder = "course/81000000-0000-0000-0000-000000000001/lesson/82000000-0000-0000-0000-000000000001";
    const { data: files, error: listError } = await studentClient.storage.from("course-content").list(assetFolder);
    if (listError || !files?.some((file) => file.name === "temperature-samples.csv"))
        throw new Error("Student could not list private course data");
    const { data: signed, error: signedError } = await studentClient.storage
        .from("course-content")
        .createSignedUrl(`${assetFolder}/temperature-samples.csv`, 60);
    if (signedError || !signed?.signedUrl) throw new Error("Student could not request a short-lived course data URL");
    const csvResponse = await fetch(signed.signedUrl);
    if (!csvResponse.ok || !(await csvResponse.text()).startsWith("celsius,fahrenheit"))
        throw new Error("Signed course CSV download failed");

    const { error: hiddenConfigError } = await studentClient
        .from("tasks")
        .select("test_config")
        .eq("id", "85000000-0000-0000-0000-000000000001")
        .maybeSingle();
    await expectRejected("Hidden task configuration read", { error: hiddenConfigError }, "42501");
    const { error: directInsertError } = await studentClient.from("submission_snapshots").insert({
        student_id: student.id,
        offering_id: offeringId,
        task_id: "85000000-0000-0000-0000-000000000001",
        idempotency_key: randomUUID(),
        document_snapshot: { cells: [] },
        environment_key: "python-basic-pytest-v1",
    });
    await expectRejected("Direct browser submission insert", { error: directInsertError }, "42501");

    const { error: serviceSubmitError } = await admin.rpc("server_submit_notebook_snapshot", {
        p_student_id: student.id,
        p_offering_id: offeringId,
        p_task_id: "85000000-0000-0000-0000-000000000001",
        p_idempotency_key: randomUUID(),
        p_document_snapshot: { cells: [] },
    });
    await expectRejected("Submission without an active verified runtime", { error: serviceSubmitError }, "55000");

    process.stdout.write(
        "Local learning-flow smoke passed: role auth, open lesson/task access, private course file, hidden-test denial, and no-runtime submission gate.\n"
    );
} finally {
    if (offeringCreated) await admin.from("class_course_offerings").delete().eq("id", offeringId);
    if (classCreated) {
        await admin.from("class_teachers").delete().eq("class_id", classId);
        await admin.from("class_memberships").delete().eq("class_id", classId);
        await admin.from("classes").delete().eq("id", classId);
    }
    for (const user of users) {
        await admin.from("profiles").delete().eq("user_id", user.id);
        await admin.auth.admin.deleteUser(user.id);
    }
}
