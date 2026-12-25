import process from "node:process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const { loadEnvConfig } = nextEnv;
loadEnvConfig(resolve(repoRoot, "apps/api"), process.env.NODE_ENV !== "production");

const username = process.env.ZENTRIX_BOOTSTRAP_ADMIN_USERNAME?.trim().toLowerCase();
const displayName = process.env.ZENTRIX_BOOTSTRAP_ADMIN_NAME?.trim();
const password = process.env.ZENTRIX_BOOTSTRAP_ADMIN_PASSWORD;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!username || !/^[a-z0-9._-]{3,40}$/.test(username)) {
    throw new Error("Set ZENTRIX_BOOTSTRAP_ADMIN_USERNAME to a 3-40 character username.");
}
if (!displayName || displayName.length > 80) {
    throw new Error("Set ZENTRIX_BOOTSTRAP_ADMIN_NAME to a name of at most 80 characters.");
}
if (!password || password.length < 8 || password.length > 256) {
    throw new Error("Set ZENTRIX_BOOTSTRAP_ADMIN_PASSWORD to a password of 8-256 characters.");
}
if (!url || !serviceRoleKey) {
    throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the server environment.");
}

const supabase = createClient(url, serviceRoleKey, {
    auth: {
        autoRefreshToken: false,
        detectSessionInUrl: false,
        persistSession: false,
    },
});

const { data: existingAdmins, error: lookupError } = await supabase
    .from("profiles")
    .select("user_id")
    .eq("role", "console")
    .limit(1);
if (lookupError) throw new Error(`Could not check administrator state: ${lookupError.message}`);
if (existingAdmins?.length) throw new Error("A platform operator already exists; use the console app to manage accounts.");

const email = `${username}@app.zentrix`;
const { data: created, error: createError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
});
if (createError || !created.user) throw new Error(`Could not create administrator: ${createError?.message ?? "unknown error"}`);

const userId = created.user.id;
const { error: profileError } = await supabase.from("profiles").insert({
    user_id: userId,
    username,
    display_name: displayName,
    role: "console",
    status: "active",
    must_change_password: true,
});
if (profileError) {
    await supabase.auth.admin.deleteUser(userId);
    throw new Error(`Could not create administrator profile: ${profileError.message}`);
}

const { error: auditError } = await supabase.from("audit_events").insert({
    actor_id: userId,
    action: "initial_admin_created",
    object_type: "profile",
    object_id: userId,
    result: "success",
    details: { username },
});
if (auditError) {
    await supabase.from("profiles").delete().eq("user_id", userId);
    await supabase.auth.admin.deleteUser(userId);
    throw new Error(`Could not record administrator bootstrap: ${auditError.message}`);
}

console.log(
    `Initial administrator created: ${username} (${userId}). The account must change its temporary password at first sign-in.`
);
