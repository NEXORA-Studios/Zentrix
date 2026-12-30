# Supabase Remote Seed

`pnpm setup:seed` (`scripts/setup/console/src/seed-remote.mjs`) is the single idempotent seed entry point for a remote Supabase project. Apply migrations first:

1. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and `DB_URL` in `apps/api/.env.local` (or the process environment).
2. Apply migrations: `supabase db push --db-url "$DB_URL"`.
3. Run `pnpm setup:seed`.

The script creates or reuses an active `console` administrator (`ZENTRIX_SEED_ADMIN_USERNAME` / `_NAME` / `_PASSWORD`, default username `admin`), applies `supabase/seed.sql`, uploads `seed-data/temperature-samples.csv` to the private `course-content` bucket at the lesson-scoped path, upserts the fixed-UUID example class/offering (linking any existing active teacher/student profiles), and registers `python-basic-pytest-v1` as an `unverified` managed environment when it is missing. Re-running is safe: fixed UUIDs are upserted, existing managed environments are never overwritten, and nothing is deleted. Generated administrator credentials are written to `temp/seed-credentials.json` (mode 0600).

`supabase/seed.sql` skips the example course when no active `console` profile exists; the script verifies the fixture after applying it. The example course includes objective questions, a Python check with public/hidden tests, a Notebook practice with public/hidden pytest cases, a 100-point grading rubric, and `seed-data/temperature-samples.csv`.

The course references `python-basic-pytest-v1`, but the seed registers it only as `unverified` and never activates it. Do not activate an environment or manually set execution-node attestations to make the sample appear runnable. Notebook submission and execution remain fail-closed until the dedicated executor and all security and capacity gates in `docs/dev/platform-alignment-checklist.md` and `services/executor/README.md` are independently verified.

## Backup and Restore Evidence

A local logical restore drill was run against a temporary database inside the local Supabase Postgres container. The source database was dumped in custom format and piped to `pg_restore`; the restore target was a newly created `zentrix_restore_verify` database and was dropped after verification. The restored application/Auth/Storage table counts matched the source: profiles 1, courses 1, lessons 2, tasks 1, submissions 0, auth users 1, storage objects 1. The restored database also contained the submission/queue/course-content functions, required RLS flags, Storage buckets, and the snapshot-size/security constraints.

The local `postgres` role is not a superuser. A full platform dump initially failed restoring a managed `realtime` function that sets `log_min_messages`; the retry excluded platform-managed `realtime` and `vault` schemas. This proves an application data/schema recovery path only, not a full Supabase platform disaster-recovery drill. Production restore procedures must separately preserve or reconstruct platform-managed schemas/secrets and be tested against the actual deployment role and Storage backend. No remote project or production data was touched.
