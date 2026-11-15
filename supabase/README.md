# Supabase Local Seed

The SQL seed creates the Python foundations course only after an active administrator profile exists. A local setup sequence is:

1. Start the local Supabase stack with `supabase start`.
2. Create the one-time administrator with `pnpm --filter @zentrix-app/moderator bootstrap-admin`. In local Docker Desktop setups, pass the current local CLI service key as `SUPABASE_SERVICE_ROLE_KEY` if the ignored `.env.local` key predates the current stack.
3. Apply the example course seed with `supabase db query --file supabase/seed.sql`.
4. Upload the private lesson CSV with `pnpm --filter @zentrix-app/moderator seed-course-files`.

The example course includes objective questions, a Python check with public/hidden tests, a Notebook practice with public/hidden pytest cases, a 100-point grading rubric, and `seed-data/temperature-samples.csv` in the private `course-content` bucket. The storage script uses the moderator server-only service key and upserts the file at the lesson-scoped path so repeated runs are idempotent.

The course references `python-basic-pytest-v1`, but the seed deliberately does not create or activate a managed environment. Do not activate an environment or manually set execution-node attestations to make the sample appear runnable. Notebook submission and execution remain fail-closed until the dedicated executor and all `PLAN.md` security and capacity gates are independently verified.

## Backup and Restore Evidence

A local logical restore drill was run against a temporary database inside the local Supabase Postgres container. The source database was dumped in custom format and piped to `pg_restore`; the restore target was a newly created `zentrix_restore_verify` database and was dropped after verification. The restored application/Auth/Storage table counts matched the source: profiles 1, courses 1, lessons 2, tasks 1, submissions 0, auth users 1, storage objects 1. The restored database also contained the submission/queue/course-content functions, required RLS flags, Storage buckets, and the snapshot-size/security constraints.

The local `postgres` role is not a superuser. A full platform dump initially failed restoring a managed `realtime` function that sets `log_min_messages`; the retry excluded platform-managed `realtime` and `vault` schemas. This proves an application data/schema recovery path only, not a full Supabase platform disaster-recovery drill. Production restore procedures must separately preserve or reconstruct platform-managed schemas/secrets and be tested against the actual deployment role and Storage backend. No remote project or production data was touched.
