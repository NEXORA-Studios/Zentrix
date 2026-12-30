<!-- 也可用中文填写。 -->

## What this changes

<!-- One or two sentences. Link the issue if there is one: Closes #123 -->

## Type

- [ ] Bug fix (no behaviour change outside the fix)
- [ ] Feature (fits the current scope in [docs/dev/membership-and-registration-prd.md](docs/dev/membership-and-registration-prd.md))
- [ ] Refactor / internal cleanup (no user-visible change)
- [ ] Documentation
- [ ] Build, tooling or dependency update
- [ ] Database migration or RLS policy change

## Scope

- [ ] This stays inside the current scope described in [docs/dev/](../docs/dev/README.md)
- [ ] This changes the scope, and the scope was agreed in an issue **before** this PR

## How it was verified

Paste the commands you ran and their outcome. Delete lines that do not apply.

```text
pnpm typecheck
pnpm lint
pnpm build
supabase test db
pnpm --filter @zentrix/service-executor test
```

- [ ] Manually exercised the affected flow (say which):

## Database changes

- [ ] No migration
- [ ] Migration added under `supabase/migrations/`, applied locally with `supabase db reset`
- [ ] RLS policies covered by a pgTAP test in `supabase/tests/`

## Screenshots

<!-- Required for UI changes: before/after, desktop and narrow viewport. -->

## Contribution licence (required)

This project is AGPL-3.0-only and separately licensed commercially, so contributions must be
relicensable. Paste this statement into the PR description, or sign the separate CLA if one is
offered:

```text
I confirm that I wrote this contribution, or have the right to submit it, and I
grant NEXORA Studios a perpetual, worldwide, non-exclusive, royalty-free,
irrevocable license to use, reproduce, modify, distribute, sublicense and
relicense this contribution under any license, including the commercial license
in LICENSE-COMMERCIAL.md. I retain copyright in my contribution.
```

- [ ] I included the statement above.

## Checklist

- [ ] No secrets, `.env` contents, tokens or real learner data in this PR
- [ ] New source files carry `// SPDX-License-Identifier: AGPL-3.0-only`
- [ ] New dependencies are allowed by the dependency policy in [CONTRIBUTING.md](CONTRIBUTING.md)
- [ ] Documentation updated when behaviour or configuration changed
- [ ] Breaking change: described below, including the migration or rollback path

