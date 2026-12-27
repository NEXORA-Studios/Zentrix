# Project ZENTRIX

English · **[中文](README.md)**

A Python teaching platform for training cohorts: text lessons, chapter checks, Notebook practice
(online runs with public/hidden tests), teacher grading and review, and platform governance.
Three business apps share one self-hosted Supabase; code execution runs on a separate rootless
sandbox node. The marketing site is deployed separately.

- **Site** `apps/site` — marketing pages and the entry point to the four apps (port 3000)
- **Student** `apps/student` — classes, lessons, chapter checks, Notebook editing, one-shot runs, submissions and feedback
- **Teacher** `apps/teacher` — course drafts and versions, class arrangements, progress, grading and review
- **Organization admin** `apps/admin` — organization workbench (seats, subscription expiry, members, seat/invoice requests)
- **Platform console** `apps/console` — all accounts and classes, subscriptions and organizations, course review, runtime environments and execution nodes, audit
- **Executor** `services/executor` — test queue + one-shot run queue, rootless Docker with seccomp sandboxes

## Status

| Area                                                 | State                                                                                                              |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Four apps, Auth, RLS, Storage                        | Implemented; passing locally and on staging                                                                        |
| Automated test execution, one-shot run queue         | Implemented; verified on staging (8 concurrent learners, cap 4)                                                    |
| Hidden pytest cases                                  | **Paused**: hidden test source cannot be kept from learner code in the same container, so submissions are rejected |
| Hostile-code escape tests, 30-online-user acceptance | Not done                                                                                                           |
| Production pilot                                     | **Not open**                                                                                                       |

The security and capacity gates for execution live in [PLAN.md](PLAN.md) sections 7 and 9. Do not
enrol real learners before they pass.

## Architecture

```text
Browser
  └─ Vercel: site / student / teacher / admin / console / api (Next.js 16 App Router)
       ├─ Self-hosted Supabase (Docker): Auth, Postgres 17, PostgREST, Storage, Envoy
       └─ Execution node (rootless Docker): one-shot sandboxes, automated test worker
            └─ Claims work and returns structured results only through service-role RPCs
```

The browser never talks to the database directly: auth, reads and writes go through Server
Actions and land on RLS via `@supabase/ssr`.

## Repository layout

| Path                                                      | Contents                                                                    |
| --------------------------------------------------------- | --------------------------------------------------------------------------- |
| `apps/site`                                               | Marketing site and app entry points (port 3000); no business logic          |
| `apps/student` `apps/teacher` `apps/admin` `apps/console` | Four Next.js apps (ports 8401 / 8402 / 8403 / 8404)                         |
| `packages/framework/shadcn-ui`                                             | shadcn/ui components (app UIs removed, see `apps/*/UI_SPEC.md`)             |
| `services/executor`                                       | Executor: preflight, attestation, sandbox, worker, runner image             |
| `supabase/`                                               | Migrations, pgTAP tests, example-course seed, local config                  |
| `docs/`                                                   | Deployment environment variables, licensing                                 |
| `PLAN.md`                                                 | Product scope, capacity baseline, acceptance gates (single source of truth) |

## Local development

Requires Node ≥ 20.9 and pnpm 12. Local configuration comes from root `.env.local`; the local Supabase stack is not started automatically.

```bash
pnpm install

cp .env.example .env.local                # shared Web env (site + four apps)
cp apps/api/.env.example apps/api/.env.local  # API + setup script env (Supabase secrets + DB_URL)
pnpm env:link                             # symlink root .env.local into Web apps

pnpm dev
```

Web env files live at repo root: `.env.example` / `.env.local` are shared by site and the four apps (`ZENTRIX_*`, `NEXT_PUBLIC_*_URL`); each Web app's `.env.example` symlinks to the root template and `.env.local` is distributed by `pnpm env:link` (real files are gitignored). API env stays in `apps/api/.env.example` / `apps/api/.env.local` for the API and `scripts/setup/console/*` (including `DB_URL` for `pnpm setup:seed`).

`pnpm dev` starts site, API and the four apps. Use the Supabase CLI for migration work when needed.

### Environment variables

| App           | Variables                                                                                                              |
| ------------- | ---------------------------------------------------------------------------------------------------------------------- |
| env files     | Centralized at root `.env.example`; apps share via symlinks (`pnpm env:link`)                                          |
| site          | Optional: `NEXT_PUBLIC_STUDENT_URL` / `NEXT_PUBLIC_TEACHER_URL` / `NEXT_PUBLIC_ADMIN_URL` / `NEXT_PUBLIC_CONSOLE_URL`  |
| four apps     | Only `ZENTRIX_SITE_URL`, `ZENTRIX_COOKIE_DOMAIN`, `ZENTRIX_API_URL` (no direct Supabase connection)                    |
| API           | `apps/api/.env.local`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY` |
| setup scripts | `pnpm setup:seed` also uses `DB_URL` plus optional `ZENTRIX_SEED_ADMIN_USERNAME` / `_NAME` / `_PASSWORD` and `ZENTRIX_SEED_ENV_IMAGE_DIGEST` |

`SUPABASE_SERVICE_ROLE_KEY` is only for the `apps/api` server and local setup scripts and must never be exposed through a `NEXT_PUBLIC_*` variable. Full list: [docs/dev/deployment-env.md](docs/dev/deployment-env.md).

## Common commands

```bash
pnpm dev            # site (3000) + API (8400) + four apps (8401/8402/8403/8404)
pnpm build          # production build
pnpm typecheck      # tsc --noEmit
pnpm lint           # eslint
pnpm format         # prettier

supabase test db    # pgTAP: RLS, test queue, run queue, pytest gate, submission overwrite (249 assertions)
supabase db push    # push migrations to the linked project
pnpm setup:seed     # idempotent remote seed: console admin + example course + CSV + class/offering + environment registration
```

Executor:

```bash
pnpm --filter @zentrix/service-executor check    # syntax check
pnpm --filter @zentrix/service-executor test     # 26 tests: policy, runner contract, cleanup, concurrency
node services/executor/src/preflight.mjs # node gates (refuses to start when a check fails)
node services/executor/src/attest.mjs    # measure isolation in a real container and record it
```

### Adding UI components

General-purpose components are shared by the apps from `packages/framework/shadcn-ui`. Notebook components live in `packages/framework/nteract`, and React Bits components live in `packages/framework/react-bits`.

Run the shadcn CLI from the framework package that owns the component. Each package has its own `components.json` and uses the shared shadcn/ui stylesheet. For example, from `packages/framework/react-bits` run `pnpm dlx shadcn@latest add @react-bits/JellyRadio-TS-TW --dry-run`.

To add a general-purpose component with the shadcn CLI:

```bash
cd packages/framework/shadcn-ui
pnpm dlx shadcn@latest add button
```

```tsx
import { Button } from "@zentrix/package-shadcn_ui/components/button";
```

## Execution sandbox

Every run is a throwaway container: `--network=none`, read-only root, `--cap-drop=ALL`,
`no-new-privileges`, seccomp, non-root uid, tmpfs workspace, CPU/memory/pids/time/output quotas,
destroyed on completion.

- Ordinary run: 256 MiB / 0.25 vCPU / 60 s
- Automated test: 512 MiB / 0.5 vCPU / 5 min, at most 3 concurrent
- The total is capped by `execution.concurrent_job_limit` at claim time (currently 4)

The isolation baseline is rootless plus seccomp and deliberately **does not use AppArmor**:
rootless Docker silently ignores custom profiles (containers report `runc (unconfined)`). See
[services/executor/README.md](services/executor/README.md).

## Known limitations

- The host's cgroup v2 CPU controller is ineffective, so `--cpus` does not throttle; the job cap and execution timeouts are the backstop
- Hidden pytest cases are unavailable (see above)
- The bundled example course references `python-basic-pytest-v1`; `pnpm setup:seed` only registers it as `unverified` when the environment is missing (never activates or overwrites an existing one). Without a real runner image and attestation submissions are rejected — this fail-closed behaviour is intentional
- Single execution node, no failover

## Documentation

Design docs are written in Chinese.

| Document                                                   | Contents                                                        |
| ---------------------------------------------------------- | --------------------------------------------------------------- |
| [PLAN.md](PLAN.md)                                         | Scope, roles, capacity baseline, acceptance gates               |
| [docs/dev/deployment-env.md](docs/dev/deployment-env.md)   | Environment variables per deployed project                      |
| [docs/licensing.md](docs/licensing.md)                     | What is free and when a commercial license is required          |
| [CONTRIBUTING.md](CONTRIBUTING.md)                         | Contribution flow, relicensing grant, dependency license policy |
| [services/executor/README.md](services/executor/README.md) | Executor boundary, runner contract, node operations             |
| [SECURITY.md](SECURITY.md)                                 | Vulnerability reporting, threat model, self-hosting hardening   |

## License

AGPL-3.0-only — see [LICENSE](LICENSE). If you need to keep modifications closed or distribute
binaries only, a commercial license is available separately: see
[LICENSE-COMMERCIAL.md](LICENSE-COMMERCIAL.md), or contact
[1913532130@qq.com](mailto:1913532130@qq.com) /
[jim.lin@nexora-studios.tech](mailto:jim.lin@nexora-studios.tech).

Running a modified version as a network service and offering its source under AGPL section 13 is
part of using this project.
