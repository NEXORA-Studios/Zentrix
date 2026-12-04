import * as admin from "./handlers/admin";
import * as auth from "./handlers/auth";
import * as student from "./handlers/student";
import * as teacher from "./handlers/teacher";
import type { Route } from "./router";

export const routes: Route[] = [
    /* ------------------------------------------------------------ 身份 */
    { method: "POST", path: "v1/auth/login", kind: "public", handler: auth.login },
    { method: "POST", path: "v1/auth/refresh", kind: "public", handler: auth.refresh },
    { method: "POST", path: "v1/auth/logout", kind: "public", handler: auth.logout },
    { method: "GET", path: "v1/auth/me", kind: "public", handler: auth.me },
    { method: "POST", path: "v1/auth/password", kind: "public", handler: auth.changePassword },

    /* ------------------------------------------------------------ 学员 */
    { method: "GET", path: "v1/student/overview", kind: "user", role: "student", handler: student.overview },
    { method: "GET", path: "v1/student/courses", kind: "user", role: "student", handler: student.courses },
    { method: "GET", path: "v1/student/courses/:offeringId", kind: "user", role: "student", handler: student.course },
    {
        method: "GET",
        path: "v1/student/courses/:offeringId/lessons/:lessonSlug",
        kind: "user",
        role: "student",
        handler: student.lesson,
    },
    {
        method: "GET",
        path: "v1/student/courses/:offeringId/tasks/:taskSlug",
        kind: "user",
        role: "student",
        handler: student.task,
    },
    { method: "GET", path: "v1/student/classes", kind: "user", role: "student", handler: student.classes },
    { method: "PUT", path: "v1/student/notebook", kind: "user", role: "student", handler: student.saveNotebook },
    { method: "POST", path: "v1/student/notebook/run", kind: "user", role: "student", handler: student.requestRun },
    { method: "GET", path: "v1/student/notebook/run/:runId", kind: "user", role: "student", handler: student.runStatus },
    { method: "POST", path: "v1/student/notebook/submit", kind: "user", role: "student", handler: student.submitNotebook },
    { method: "POST", path: "v1/student/lesson-check", kind: "user", role: "student", handler: student.submitLessonCheck },

    /* ------------------------------------------------------------ 教师 */
    { method: "GET", path: "v1/teacher/overview", kind: "user", role: "teacher", handler: teacher.overview },
    { method: "GET", path: "v1/teacher/courses", kind: "user", role: "teacher", handler: teacher.courses },
    { method: "POST", path: "v1/teacher/courses", kind: "user", role: "teacher", handler: teacher.createCourse },
    { method: "GET", path: "v1/teacher/courses/:courseId", kind: "user", role: "teacher", handler: teacher.course },
    { method: "PATCH", path: "v1/teacher/courses/:courseId", kind: "user", role: "teacher", handler: teacher.saveCourse },
    {
        method: "POST",
        path: "v1/teacher/courses/:courseId/versions",
        kind: "user",
        role: "teacher",
        handler: teacher.createVersion,
    },
    {
        method: "POST",
        path: "v1/teacher/courses/:courseId/submit-review",
        kind: "user",
        role: "teacher",
        handler: teacher.submitCourse,
    },
    { method: "PATCH", path: "v1/teacher/versions/:versionId", kind: "user", role: "teacher", handler: teacher.saveVersion },
    {
        method: "POST",
        path: "v1/teacher/versions/:versionId/lessons",
        kind: "user",
        role: "teacher",
        handler: teacher.saveLesson,
    },
    {
        method: "POST",
        path: "v1/teacher/versions/:versionId/lessons/:lessonId/check",
        kind: "user",
        role: "teacher",
        handler: teacher.saveLessonCheck,
    },
    { method: "POST", path: "v1/teacher/versions/:versionId/tasks", kind: "user", role: "teacher", handler: teacher.saveTask },
    { method: "GET", path: "v1/teacher/classes", kind: "user", role: "teacher", handler: teacher.classes },
    { method: "POST", path: "v1/teacher/offerings", kind: "user", role: "teacher", handler: teacher.createOffering },
    {
        method: "PUT",
        path: "v1/teacher/offerings/:offeringId/rules",
        kind: "user",
        role: "teacher",
        handler: teacher.saveOfferingRules,
    },
    { method: "GET", path: "v1/teacher/grading", kind: "user", role: "teacher", handler: teacher.grading },
    { method: "GET", path: "v1/teacher/grading/:submissionId", kind: "user", role: "teacher", handler: teacher.submission },
    { method: "POST", path: "v1/teacher/grading/:submissionId", kind: "user", role: "teacher", handler: teacher.grade },

    /* ------------------------------------------------------------ 管理 */
    { method: "GET", path: "v1/admin/overview", kind: "user", role: "admin", handler: admin.overview },
    { method: "GET", path: "v1/admin/users", kind: "user", role: "admin", handler: admin.users },
    { method: "PATCH", path: "v1/admin/users/:userId/status", kind: "user", role: "admin", handler: admin.setUserStatus },
    {
        method: "POST",
        path: "v1/admin/users/:userId/password-reset",
        kind: "user",
        role: "admin",
        handler: admin.resetPassword,
    },
    { method: "GET", path: "v1/admin/classes", kind: "user", role: "admin", handler: admin.classes },
    { method: "POST", path: "v1/admin/classes", kind: "user", role: "admin", handler: admin.createClass },
    { method: "PUT", path: "v1/admin/classes/:classId/memberships", kind: "user", role: "admin", handler: admin.setMembership },
    { method: "POST", path: "v1/admin/accounts/csv/preview", kind: "user", role: "admin", handler: admin.previewCsv },
    { method: "POST", path: "v1/admin/accounts/csv/import", kind: "user", role: "admin", handler: admin.importCsv },
    { method: "GET", path: "v1/admin/courses", kind: "user", role: "admin", handler: admin.courses },
    { method: "GET", path: "v1/admin/courses/versions/:versionId", kind: "user", role: "admin", handler: admin.version },
    {
        method: "POST",
        path: "v1/admin/courses/versions/:versionId/review",
        kind: "user",
        role: "admin",
        handler: admin.reviewCourse,
    },
    { method: "PATCH", path: "v1/admin/courses/:courseId/status", kind: "user", role: "admin", handler: admin.setCourseStatus },
    {
        method: "PATCH",
        path: "v1/admin/offerings/:offeringId/status",
        kind: "user",
        role: "admin",
        handler: admin.setOfferingStatus,
    },
    { method: "GET", path: "v1/admin/runtime", kind: "user", role: "admin", handler: admin.runtime },
    { method: "POST", path: "v1/admin/runtime/environments", kind: "user", role: "admin", handler: admin.saveEnvironment },
    { method: "PUT", path: "v1/admin/runtime/settings", kind: "user", role: "admin", handler: admin.updateRuntimeSetting },
    { method: "GET", path: "v1/admin/settings", kind: "user", role: "admin", handler: admin.settings },
];
