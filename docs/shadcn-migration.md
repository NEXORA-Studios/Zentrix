# shadcn migration coverage

All 26 App Router pages and three root layouts share the `@zentrix/ui` theme. Authenticated routes use `packages/app-shell`.

| App | Routes reviewed | Candidate replacements |
| --- | --- | --- |
| Student | `/`, `/classes`, `/courses`, `/courses/[offeringId]`, `/courses/[offeringId]/lessons/[lessonSlug]`, `/courses/[offeringId]/tasks/[taskSlug]`, `/profile`, `/login`, `/change-password` | Actions, form fields, progress, status badges, alerts, cards, empty states and notebook controls |
| Teacher | `/`, `/classes`, `/courses`, `/courses/[courseId]`, `/grading`, `/grading/[submissionId]`, `/settings`, `/login`, `/change-password` | Actions, course and grading fields, cards, alerts, status badges, empty states and disclosure controls |
| Moderator | `/`, `/courses`, `/courses/[versionId]`, `/runtime`, `/settings`, `/users`, `/login`, `/change-password` | Actions, filters, upload and administration fields, tables, cards, status badges, alerts and disclosure controls |
| Shared | Root layouts, desktop sidebar, mobile navigation, display controls and auth forms | Sidebar menu, buttons, avatars, badges and shared form primitives |

The notebook cell model and execution, Markdown parsing, course authoring, and server actions remain domain-specific. Their compatible controls and presentation surfaces use the shared components.

## Deferred UI and retained markup

| Location | Reason |
| --- | --- |
| `apps/student/components/notebook-editor.tsx` and student task detail | Cell editing, revisions, autosave, and execution use the existing notebook implementation. The shared package provides presentation primitives rather than a notebook editor. |
| `packages/app-shell/src/workspace-shell.tsx`, the login and change-password pages, and the class/course summary icons | The ZENTRIX brand mark and decorative icon backplates are retained as presentation markup. Any actions beside them use shared controls. |
| `apps/student/components/markdown-content.tsx` and `apps/teacher/components/markdown-preview.tsx` | Markdown parsing, inline markup, and application-specific links remain in the existing renderers. Fenced code and tables use shared presentation components. |
| `apps/student/components/lesson-check-form.tsx`, `apps/student/components/notebook-editor.tsx` | Native hidden inputs submit identifiers, answers, notebook content, and revisions. |
| `apps/teacher/components/class-forms.tsx`, `apps/teacher/components/course-forms.tsx`, `apps/teacher/components/grading-form.tsx` | Native hidden inputs submit identifiers, schedule rules, and rubric payloads. |
| `apps/moderator/components/account-status-form.tsx`, `apps/moderator/components/course-actions.tsx`, `apps/moderator/components/csv-import-form.tsx`, `apps/moderator/components/membership-form.tsx`, `apps/moderator/components/reset-password-form.tsx` | Native hidden inputs submit target identifiers, action parameters, and CSV text. |

The hidden inputs are form transport and have no visible widget. The workspace and route files use native landmarks, lists, inline text, and ordinary links for document semantics. The Notebook Run control used a disabled button in `HEAD:apps/student/components/notebook-editor.tsx` and now uses the existing disabled shadcn `Button` with the same `aria-describedby` status. This preserves the existing runtime gate documented in `supabase/README.md`.

## Verification

- [Command output](verification/shadcn-checks.txt) records lint, type checking, the executor and database suites, and the three production builds. [Browser and database output](verification/shadcn-browser.txt) records the quiz result, saved grade, teacher class-detail link, lesson attachment link attributes, and all three mobile navigation checks.

- The [source coverage review](verification/shadcn-source-coverage.md) links all 26 route files, the three layouts, and shared UI files to their direct `@zentrix/ui` imports. Its scan found 51 native inputs, all hidden form fields. A source scan found no remaining raw button, select, textarea, table, details, pre, or label markup in the apps or shared shell. The legacy `z-state` styles and references were removed.
- `pnpm lint`, `pnpm typecheck`, `pnpm build`, and `git diff --check` passed. The production build covered all three apps.
- Executor tests passed (17 of 17). Local `supabase test db` passed (138 of 138).
- Orca browser smoke checks covered the three sign-in pages, successful sign-in for each role, student and teacher overviews, and moderator Users and Runtime. Checked password visibility, theme, language, active navigation, and the moderator table and disclosure control. Desktop checks used a 1241 px viewport. At 390 px, the shared SidebarMenu links successfully opened Student Courses, Teacher Grading, and Moderator Users. The Moderator Users page had no horizontal page overflow at either viewport.
- Additional browser checks used temporary local fixtures. The teacher created a draft course and saved its edited title. The administrator created a class through the migrated form. The student submitted a single-choice quiz and received 100%, then edited and saved a Notebook draft. A database query confirmed revision 1. All temporary accounts and records were removed.
- Grading detail originally returned 404 because the authenticated role cannot directly read the task rubric and instructions columns. Migration `20261122153000_teacher_submission_task.sql` adds a narrowly scoped lookup for active teachers assigned to the submission’s class. Apply it before deploying the teacher app. Database tests cover assigned teachers, unassigned teachers, and students. In Orca, a teacher opened the submission detail, entered both rubric scores, selected Pass, and saved feedback. The database recorded 100.00 and `passed`.
- The student course outline and lesson detail show completion and passing states with shared badges. The teacher overview uses the shared link button style for the grading action. An Orca click on the lesson attachment downloaded `temperature-samples.csv`. The saved file matched the local seed CSV, as recorded in the browser verification output.
- The Notebook Run button remained disabled with its status message on the task page. Browser smoke checks covered representative mutations. Actual Notebook execution requires the configured executor described in `supabase/README.md`.
