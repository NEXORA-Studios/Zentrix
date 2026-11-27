# Source coverage review

The repository file reader inspected 55 TSX files in the three apps and shared shell. It found 26 pages and 3 root layouts.

| Source file | Direct imports from the shared UI package |
| --- | --- |
| [apps/moderator/app/change-password/page.tsx](../../apps/moderator/app/change-password/page.tsx) | card |
| [apps/moderator/app/courses/[versionId]/page.tsx](../../apps/moderator/app/courses/%5BversionId%5D/page.tsx) | alert, badge, button, card, code-block, collapsible, empty |
| [apps/moderator/app/courses/page.tsx](../../apps/moderator/app/courses/page.tsx) | alert, badge, button, empty |
| [apps/moderator/app/layout.tsx](../../apps/moderator/app/layout.tsx) | globals.css |
| [apps/moderator/app/login/page.tsx](../../apps/moderator/app/login/page.tsx) | alert, card |
| [apps/moderator/app/page.tsx](../../apps/moderator/app/page.tsx) | badge, button, empty |
| [apps/moderator/app/runtime/page.tsx](../../apps/moderator/app/runtime/page.tsx) | alert, badge, button, code-block, collapsible, empty, table |
| [apps/moderator/app/settings/page.tsx](../../apps/moderator/app/settings/page.tsx) | alert, code-block, empty, table |
| [apps/moderator/app/users/page.tsx](../../apps/moderator/app/users/page.tsx) | alert, badge, button, collapsible, empty, field, input, table |
| [apps/moderator/components/account-status-form.tsx](../../apps/moderator/components/account-status-form.tsx) | alert, button, collapsible, field, textarea |
| [apps/moderator/components/change-password-form.tsx](../../apps/moderator/components/change-password-form.tsx) | alert, button, field, input, spinner |
| [apps/moderator/components/course-actions.tsx](../../apps/moderator/components/course-actions.tsx) | alert, button, collapsible, field, textarea |
| [apps/moderator/components/create-class-form.tsx](../../apps/moderator/components/create-class-form.tsx) | alert, button, field, input, native-select |
| [apps/moderator/components/csv-import-form.tsx](../../apps/moderator/components/csv-import-form.tsx) | alert, badge, button, field, input, table |
| [apps/moderator/components/login-form.tsx](../../apps/moderator/components/login-form.tsx) | alert, button, field, input, input-group, spinner |
| [apps/moderator/components/membership-form.tsx](../../apps/moderator/components/membership-form.tsx) | alert, button, field, input, native-select |
| [apps/moderator/components/reset-password-form.tsx](../../apps/moderator/components/reset-password-form.tsx) | alert, button, collapsible, field, textarea |
| [apps/moderator/components/runtime-forms.tsx](../../apps/moderator/components/runtime-forms.tsx) | alert, button, field, input, native-select, spinner, textarea |
| [apps/moderator/components/theme-provider.tsx](../../apps/moderator/components/theme-provider.tsx) | — |
| [apps/student/app/change-password/page.tsx](../../apps/student/app/change-password/page.tsx) | card |
| [apps/student/app/classes/page.tsx](../../apps/student/app/classes/page.tsx) | alert, badge, empty |
| [apps/student/app/courses/[offeringId]/lessons/[lessonSlug]/page.tsx](../../apps/student/app/courses/%5BofferingId%5D/lessons/%5BlessonSlug%5D/page.tsx) | alert, attachment, badge, button, empty |
| [apps/student/app/courses/[offeringId]/page.tsx](../../apps/student/app/courses/%5BofferingId%5D/page.tsx) | badge, button, empty |
| [apps/student/app/courses/[offeringId]/tasks/[taskSlug]/page.tsx](../../apps/student/app/courses/%5BofferingId%5D/tasks/%5BtaskSlug%5D/page.tsx) | alert, button, code-block, empty |
| [apps/student/app/courses/page.tsx](../../apps/student/app/courses/page.tsx) | alert, button, empty, progress |
| [apps/student/app/layout.tsx](../../apps/student/app/layout.tsx) | globals.css |
| [apps/student/app/login/page.tsx](../../apps/student/app/login/page.tsx) | alert, card |
| [apps/student/app/page.tsx](../../apps/student/app/page.tsx) | alert, button, empty, progress |
| [apps/student/app/profile/page.tsx](../../apps/student/app/profile/page.tsx) | button |
| [apps/student/components/change-password-form.tsx](../../apps/student/components/change-password-form.tsx) | alert, button, field, input, spinner |
| [apps/student/components/lesson-check-form.tsx](../../apps/student/components/lesson-check-form.tsx) | alert, button, checkbox, field, radio-group, spinner |
| [apps/student/components/login-form.tsx](../../apps/student/components/login-form.tsx) | alert, button, field, input, input-group, spinner |
| [apps/student/components/markdown-content.tsx](../../apps/student/components/markdown-content.tsx) | code-block, table |
| [apps/student/components/notebook-editor.tsx](../../apps/student/components/notebook-editor.tsx) | alert, badge, button, card, code-block, field, spinner, textarea |
| [apps/student/components/theme-provider.tsx](../../apps/student/components/theme-provider.tsx) | — |
| [apps/teacher/app/change-password/page.tsx](../../apps/teacher/app/change-password/page.tsx) | card |
| [apps/teacher/app/classes/page.tsx](../../apps/teacher/app/classes/page.tsx) | alert, badge, button, collapsible, empty |
| [apps/teacher/app/courses/[courseId]/page.tsx](../../apps/teacher/app/courses/%5BcourseId%5D/page.tsx) | alert, badge, button, collapsible, empty |
| [apps/teacher/app/courses/page.tsx](../../apps/teacher/app/courses/page.tsx) | alert, badge, button, empty, field, input, textarea |
| [apps/teacher/app/grading/[submissionId]/page.tsx](../../apps/teacher/app/grading/%5BsubmissionId%5D/page.tsx) | badge, button, card, code-block, empty |
| [apps/teacher/app/grading/page.tsx](../../apps/teacher/app/grading/page.tsx) | alert, badge, button, empty |
| [apps/teacher/app/layout.tsx](../../apps/teacher/app/layout.tsx) | globals.css |
| [apps/teacher/app/login/page.tsx](../../apps/teacher/app/login/page.tsx) | alert, card |
| [apps/teacher/app/page.tsx](../../apps/teacher/app/page.tsx) | alert, badge, button, empty |
| [apps/teacher/app/settings/page.tsx](../../apps/teacher/app/settings/page.tsx) | button |
| [apps/teacher/components/change-password-form.tsx](../../apps/teacher/components/change-password-form.tsx) | alert, button, field, input, spinner |
| [apps/teacher/components/class-forms.tsx](../../apps/teacher/components/class-forms.tsx) | alert, button, field, input, native-select, spinner |
| [apps/teacher/components/course-forms.tsx](../../apps/teacher/components/course-forms.tsx) | alert, button, card, checkbox, collapsible, field, input, spinner, textarea |
| [apps/teacher/components/grading-form.tsx](../../apps/teacher/components/grading-form.tsx) | alert, button, field, input, radio-group, spinner, textarea |
| [apps/teacher/components/login-form.tsx](../../apps/teacher/components/login-form.tsx) | alert, button, field, input, input-group, spinner |
| [apps/teacher/components/markdown-preview.tsx](../../apps/teacher/components/markdown-preview.tsx) | code-block, table |
| [apps/teacher/components/theme-provider.tsx](../../apps/teacher/components/theme-provider.tsx) | — |
| [packages/app-shell/src/locale-toggle.tsx](../../packages/app-shell/src/locale-toggle.tsx) | button |
| [packages/app-shell/src/theme-provider.tsx](../../packages/app-shell/src/theme-provider.tsx) | button |
| [packages/app-shell/src/workspace-shell.tsx](../../packages/app-shell/src/workspace-shell.tsx) | avatar, badge, sidebar |

The source scan found 0 matches for raw button, select, textarea, table, details, pre, and label tags, legacy z-state, or a hand-written progressbar role. 51 of the 51 raw inputs are hidden form fields. The linked sources and [retained markup inventory](../shadcn-migration.md#deferred-ui-and-retained-markup) provide the context for the remaining native markup.
