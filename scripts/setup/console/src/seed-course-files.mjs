import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const { loadEnvConfig } = nextEnv;
loadEnvConfig(resolve(repoRoot, "apps/api"), process.env.NODE_ENV !== "production");

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and the server-only SUPABASE_SERVICE_ROLE_KEY");
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
});
const lessonId = "82000000-0000-0000-0000-000000000001";
const versionId = "81000000-0000-0000-0000-000000000001";
const objectPath = `course/${versionId}/lesson/${lessonId}/temperature-samples.csv`;
const csv = await readFile(resolve(repoRoot, "supabase/seed-data/temperature-samples.csv"));
const { error } = await supabase.storage.from("course-content").upload(objectPath, csv, {
    contentType: "text/csv",
    cacheControl: "3600",
    upsert: true,
});
if (error) throw new Error(`Could not seed course sample data: ${error.message}`);
process.stdout.write(`Seeded private course data object: ${objectPath}\n`);
