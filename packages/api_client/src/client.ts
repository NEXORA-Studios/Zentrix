import { workspaceApiPath } from "@zentrix/package-api_client/workspace-path";
import type {
    AccountWorkspace,
    ActivateRoleRequest,
    ActivateRoleResult,
    AdminClassList,
    AdminClassQuery,
    AdminCourseQuery,
    AdminOrganizationQuery,
    AdminSubscriptionQuery,
    AdminUserQuery,
    AdminCourseList,
    AdminOrganizations,
    AdminOverview,
    AdminRuntime,
    AdminSettings,
    AdminSubscriptions,
    AdminUserList,
    AdminVersionDetail,
    AppKey,
    ChangePasswordRequest,
    CreateClassRequest,
    CreateClassResult,
    CreateCourseRequest,
    CreateOfferingRequest,
    CreateOrgRequestInput,
    CreateRegistrationKeyRequest,
    CreateRegistrationKeyResult,
    CreateSubscriptionOrderRequest,
    CreateSubscriptionOrderResult,
    CreateUserRequest,
    CreateUserResult,
    CsvImportResult,
    CsvPreviewResult,
    EntitlementResult,
    ErrorCode,
    GradeSubmissionRequest,
    GrantSubscriptionRequest,
    LessonCheckRequest,
    LessonCheckResult,
    LessonCheckRunRequest,
    LessonCheckRunRequestResult,
    LessonCheckRunStatus,
    LoginRequest,
    LoginResult,
    MyOrdersResult,
    OrganizationWorkbench,
    OrganizationWorkbenchQuery,
    Plan,
    Profile,
    RegisterRequest,
    RegisterResult,
    ResolveOrganizationRequestInput,
    ReviewCourseRequest,
    RolesOverview,
    SetOrganizationManagerRequest,
    SetOrganizationMemberRequest,
    RunRequest,
    RunRequestResult,
    RunStatus,
    SaveCourseRequest,
    SaveEnvironmentRequest,
    SaveLessonCheckRequest,
    SaveLessonRequest,
    SaveNotebookRequest,
    SaveNotebookResult,
    SaveOfferingRulesRequest,
    SaveTaskRequest,
    SaveVersionRequest,
    Session,
    SetAccountStatusRequest,
    SetEnvironmentStatusRequest,
    SetMembershipRequest,
    SetStatusRequest,
    StudentClassList,
    StudentCourseDetail,
    StudentCourseList,
    StudentLessonDetail,
    StudentOverview,
    StudentTaskDetail,
    SubmitNotebookRequest,
    SubmitNotebookResult,
    TeacherClassList,
    TeacherWorkspace,
    TeacherCreateClassRequest,
    TeacherCourseDetail,
    TeacherCourseVersionList,
    TeacherCourseList,
    TeacherGradingList,
    TeacherOverview,
    TeacherRegistrationKeyList,
    TeacherSubmissionDetail,
    UpdateRuntimeSettingRequest,
    UpdateSubscriptionRequest,
    UpdateUserRolesRequest,
    UpsertOrganizationRequest,
} from "./types";

export class ApiClientError extends Error {
    readonly code: ErrorCode;
    readonly status: number;

    constructor(code: ErrorCode, status: number, message?: string) {
        super(message ?? code);
        this.name = "ApiClientError";
        this.code = code;
        this.status = status;
    }

    /** 网络层失败（无响应）时也走这里，便于调用方统一 catch。 */
    static from(status: number, body: unknown): ApiClientError {
        const code = (body as { error?: { code?: ErrorCode } } | null)?.error?.code;
        const message = (body as { error?: { message?: string } } | null)?.error?.message;
        if (code) return new ApiClientError(code, status, message);
        if (status === 401) return new ApiClientError("unauthorized", status, message);
        if (status === 403) return new ApiClientError("forbidden", status, message);
        if (status === 404) return new ApiClientError("not_found", status, message);
        if (status === 429) return new ApiClientError("rate_limited", status, message);
        if (status >= 400 && status < 500) return new ApiClientError("invalid_request", status, message);
        return new ApiClientError("internal", status, message);
    }
}

export interface ApiClientOptions {
    baseUrl: string;
    /** 返回当前 access token；登录/刷新等公开端点可以忽略。 */
    getToken?: () => string | null | Promise<string | null>;
    /** 收到 401 时尝试换一次新 token；返回 null 表示放弃（仍按 401 抛出）。 */
    onUnauthorized?: () => Promise<string | null>;
    fetchImpl?: typeof fetch;
}

export interface RequestOptions {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    body?: unknown;
    formData?: FormData;
    token?: string | null;
    signal?: AbortSignal;
}

const trimBase = (value: string) => value.replace(/\/+$/, "");

function organizationWorkbenchPath(organizationId?: string) {
    if (organizationId === undefined) return "/v1/organization/workbench";
    const path = workspaceApiPath("/organization/workbench", `org:${organizationId}`);
    if (!path.startsWith("/v1/workspace/")) throw new TypeError("Invalid organization workspace");
    return path;
}

export function createApiClient({ baseUrl, getToken, onUnauthorized, fetchImpl }: ApiClientOptions) {
    const base = trimBase(baseUrl);
    const doFetch = fetchImpl ?? fetch;

    async function request<T>(path: string, options: RequestOptions = {}, retried = false): Promise<T> {
        const token = options.token !== undefined ? options.token : await getToken?.();
        const headers: Record<string, string> = { accept: "application/json" };
        if (options.body !== undefined && options.formData === undefined) headers["content-type"] = "application/json";
        if (token) headers.authorization = `Bearer ${token}`;

        let response: Response;
        try {
            response = await doFetch(`${base}${path}`, {
                method: options.method ?? "GET",
                headers,
                body:
                    options.formData !== undefined
                        ? options.formData
                        : options.body === undefined
                          ? undefined
                          : JSON.stringify(options.body),
                signal: options.signal,
                cache: "no-store",
            });
        } catch (error) {
            throw new ApiClientError("unavailable", 0, error instanceof Error ? error.message : "network error");
        }

        if (response.status === 401 && !retried && onUnauthorized) {
            const next = await onUnauthorized();
            if (next) return request<T>(path, { ...options, token: next }, true);
        }

        if (response.status === 204) return undefined as T;
        const text = await response.text();
        const payload = text ? (JSON.parse(text) as unknown) : null;
        if (!response.ok) throw ApiClientError.from(response.status, payload);
        return payload as T;
    }

    const auth = {
        login: (body: LoginRequest) => request<LoginResult>("/v1/auth/login", { method: "POST", body, token: null }),
        register: (body: RegisterRequest) =>
            request<RegisterResult>("/v1/auth/register", { method: "POST", body, token: null }),
        resendConfirmation: (body: { email: string }) =>
            request<{ status: "ok"; message: string }>("/v1/auth/resend-confirmation", {
                method: "POST",
                body,
                token: null,
            }),
        verifyEmail: (body: { email: string; token: string }) =>
            request<{ status: "ok"; message: string }>("/v1/auth/verify-email", {
                method: "POST",
                body,
                token: null,
            }),
        refresh: (refreshToken: string) =>
            request<{ session: Session }>("/v1/auth/refresh", { method: "POST", body: { refreshToken }, token: null }),
        logout: () => request<void>("/v1/auth/logout", { method: "POST" }),
        workspaces: () => request<{ workspaces: AccountWorkspace[] }>("/v1/auth/workspaces"),
        me: () => request<{ profile: Profile }>("/v1/auth/me"),
        updateProfile: (formData: FormData) => request<{ profile: Profile }>("/v1/auth/profile", { method: "PATCH", formData }),
        changePassword: (body: ChangePasswordRequest) =>
            request<{ status: "ok" }>("/v1/auth/password", { method: "POST", body }),
    };

    const student = {
        overview: () => request<StudentOverview>("/v1/student/overview"),
        courses: () => request<StudentCourseList>("/v1/student/courses"),
        course: (offeringId: string) => request<StudentCourseDetail>(`/v1/student/courses/${encodeURIComponent(offeringId)}`),
        lesson: (offeringId: string, lessonSlug: string) =>
            request<StudentLessonDetail>(
                `/v1/student/courses/${encodeURIComponent(offeringId)}/lessons/${encodeURIComponent(lessonSlug)}`
            ),
        task: (offeringId: string, taskSlug: string) =>
            request<StudentTaskDetail>(
                `/v1/student/courses/${encodeURIComponent(offeringId)}/tasks/${encodeURIComponent(taskSlug)}`
            ),
        classes: () => request<StudentClassList>("/v1/student/classes"),
        saveNotebook: (body: SaveNotebookRequest) =>
            request<SaveNotebookResult>("/v1/student/notebook", { method: "PUT", body }),
        requestRun: (body: RunRequest) => request<RunRequestResult>("/v1/student/notebook/run", { method: "POST", body }),
        runStatus: (runId: string) => request<RunStatus>(`/v1/student/notebook/run/${encodeURIComponent(runId)}`),
        submitNotebook: (body: SubmitNotebookRequest) =>
            request<SubmitNotebookResult>("/v1/student/notebook/submit", { method: "POST", body }),
        submitLessonCheck: (body: LessonCheckRequest) =>
            request<LessonCheckResult>("/v1/student/lesson-check", { method: "POST", body }),
        requestLessonCheckRun: (body: LessonCheckRunRequest) =>
            request<LessonCheckRunRequestResult>("/v1/student/lesson-check/run", { method: "POST", body }),
        lessonCheckRunStatus: (runId: string) =>
            request<LessonCheckRunStatus>(`/v1/student/lesson-check/run/${encodeURIComponent(runId)}`),
    };

    const teacher = {
        overview: () => request<TeacherOverview>("/v1/teacher/overview"),
        courses: () => request<TeacherCourseList>("/v1/teacher/courses"),
        createCourse: (body: CreateCourseRequest) =>
            request<{ courseId: string }>("/v1/teacher/courses", { method: "POST", body }),
        course: (courseId: string, versionId?: string) =>
            request<TeacherCourseDetail>(
                `/v1/teacher/courses/${encodeURIComponent(courseId)}${versionId ? `?versionId=${encodeURIComponent(versionId)}` : ""}`
            ),
        courseVersions: (courseId: string) =>
            request<TeacherCourseVersionList>(`/v1/teacher/courses/${encodeURIComponent(courseId)}/versions`),
        saveCourse: (courseId: string, body: SaveCourseRequest) =>
            request<{ status: "ok" }>(`/v1/teacher/courses/${encodeURIComponent(courseId)}`, { method: "PATCH", body }),
        submitCourse: (courseId: string) =>
            request<{ status: "ok" }>(`/v1/teacher/courses/${encodeURIComponent(courseId)}/submit-review`, {
                method: "POST",
            }),
        createVersion: (courseId: string, body: SaveVersionRequest) =>
            request<{ versionId: string }>(`/v1/teacher/courses/${encodeURIComponent(courseId)}/versions`, {
                method: "POST",
                body,
            }),
        saveVersion: (versionId: string, body: SaveVersionRequest) =>
            request<{ status: "ok" }>(`/v1/teacher/versions/${encodeURIComponent(versionId)}`, {
                method: "PATCH",
                body,
            }),
        saveLesson: (versionId: string, body: SaveLessonRequest) =>
            request<{ status: "ok" }>(`/v1/teacher/versions/${encodeURIComponent(versionId)}/lessons`, {
                method: "POST",
                body,
            }),
        saveLessonCheck: (versionId: string, body: SaveLessonCheckRequest) =>
            request<{ status: "ok" }>(
                `/v1/teacher/versions/${encodeURIComponent(versionId)}/lessons/${encodeURIComponent(body.lessonId)}/check`,
                { method: "POST", body }
            ),
        saveTask: (versionId: string, body: SaveTaskRequest) =>
            request<{ status: "ok" }>(`/v1/teacher/versions/${encodeURIComponent(versionId)}/tasks`, {
                method: "POST",
                body,
            }),
        workspaces: () => request<{ workspaces: TeacherWorkspace[] }>("/v1/teacher/workspaces"),
        createClass: (body: TeacherCreateClassRequest) =>
            request<{ classId: string }>("/v1/teacher/classes", { method: "POST", body }),
        classes: () => request<TeacherClassList>("/v1/teacher/classes"),
        createOffering: (body: CreateOfferingRequest) =>
            request<{ status: "ok" }>("/v1/teacher/offerings", { method: "POST", body }),
        saveOfferingRules: (offeringId: string, body: SaveOfferingRulesRequest) =>
            request<{ status: "ok" }>(`/v1/teacher/offerings/${encodeURIComponent(offeringId)}/rules`, {
                method: "PUT",
                body,
            }),
        grading: () => request<TeacherGradingList>("/v1/teacher/grading"),
        submission: (submissionId: string) =>
            request<TeacherSubmissionDetail>(`/v1/teacher/grading/${encodeURIComponent(submissionId)}`),
        grade: (submissionId: string, body: GradeSubmissionRequest) =>
            request<{ status: "ok" }>(`/v1/teacher/grading/${encodeURIComponent(submissionId)}`, {
                method: "POST",
                body,
            }),
        registrationKeys: () => request<TeacherRegistrationKeyList>("/v1/teacher/registration-keys"),
        createRegistrationKey: (body: CreateRegistrationKeyRequest) =>
            request<CreateRegistrationKeyResult>("/v1/teacher/registration-keys", { method: "POST", body }),
        revokeRegistrationKey: (keyId: string) =>
            request<{ status: "ok" }>(`/v1/teacher/registration-keys/${encodeURIComponent(keyId)}/revoke`, {
                method: "POST",
            }),
    };

    const admin = {
        overview: () => request<AdminOverview>("/v1/admin/overview"),
        users: (query: AdminUserQuery = {}) => {
            const params = new URLSearchParams();
            if (query.query) params.set("q", query.query);
            if (query.role) params.set("role", query.role);
            if (query.page !== undefined) params.set("page", String(query.page));
            if (query.pageSize !== undefined) params.set("pageSize", String(query.pageSize));
            return request<AdminUserList>(`/v1/admin/users${params.size ? `?${params}` : ""}`);
        },
        createUser: (body: CreateUserRequest) => request<CreateUserResult>("/v1/admin/users", { method: "POST", body }),
        setUserStatus: (userId: string, body: SetAccountStatusRequest) =>
            request<{ status: "ok" }>(`/v1/admin/users/${encodeURIComponent(userId)}/status`, {
                method: "PATCH",
                body,
            }),
        resetPassword: (userId: string, body: { reason: string }) =>
            request<{ temporaryPassword: string }>(`/v1/admin/users/${encodeURIComponent(userId)}/password-reset`, {
                method: "POST",
                body,
            }),
        classes: (query: AdminClassQuery = {}) => {
            const params = new URLSearchParams();
            if (query.classId) params.set("classId", query.classId);
            if (query.includeCreationTeachers) params.set("includeCreationTeachers", "true");
            if (query.page !== undefined) params.set("page", String(query.page));
            if (query.pageSize !== undefined) params.set("pageSize", String(query.pageSize));
            return request<AdminClassList>(`/v1/admin/classes${params.size ? `?${params}` : ""}`);
        },
        createClass: (body: CreateClassRequest) =>
            request<CreateClassResult>("/v1/admin/classes", { method: "POST", body }),
        setMembership: (classId: string, body: SetMembershipRequest) =>
            request<{ status: "ok" }>(`/v1/admin/classes/${encodeURIComponent(classId)}/memberships`, {
                method: "PUT",
                body,
            }),
        previewCsv: (csvText: string) =>
            request<CsvPreviewResult>("/v1/admin/accounts/csv/preview", { method: "POST", body: { csvText } }),
        importCsv: (csvText: string) =>
            request<CsvImportResult>("/v1/admin/accounts/csv/import", { method: "POST", body: { csvText } }),
        courses: (query: AdminCourseQuery = {}) => {
            const params = new URLSearchParams();
            if (query.page !== undefined) params.set("page", String(query.page));
            if (query.pageSize !== undefined) params.set("pageSize", String(query.pageSize));
            if (query.reviewPage !== undefined) params.set("reviewPage", String(query.reviewPage));
            if (query.reviewPageSize !== undefined) params.set("reviewPageSize", String(query.reviewPageSize));
            return request<AdminCourseList>(`/v1/admin/courses${params.size ? `?${params}` : ""}`);
        },
        version: (versionId: string) =>
            request<AdminVersionDetail>(`/v1/admin/courses/versions/${encodeURIComponent(versionId)}`),
        reviewCourse: (versionId: string, body: ReviewCourseRequest) =>
            request<{ status: "ok" }>(`/v1/admin/courses/versions/${encodeURIComponent(versionId)}/review`, {
                method: "POST",
                body,
            }),
        setCourseStatus: (courseId: string, body: SetStatusRequest) =>
            request<{ status: "ok" }>(`/v1/admin/courses/${encodeURIComponent(courseId)}/status`, {
                method: "PATCH",
                body,
            }),
        setOfferingStatus: (offeringId: string, body: SetStatusRequest) =>
            request<{ status: "ok" }>(`/v1/admin/offerings/${encodeURIComponent(offeringId)}/status`, {
                method: "PATCH",
                body,
            }),
        runtime: () => request<AdminRuntime>("/v1/admin/runtime"),
        saveEnvironment: (body: SaveEnvironmentRequest) =>
            request<{ status: "ok" }>("/v1/admin/runtime/environments", { method: "POST", body }),
        updateRuntimeSetting: (body: UpdateRuntimeSettingRequest) =>
            request<{ status: "ok" }>("/v1/admin/runtime/settings", { method: "PUT", body }),
        setEnvironmentStatus: (environmentKey: string, body: SetEnvironmentStatusRequest) =>
            request<{ status: "ok" }>(`/v1/admin/runtime/environments/${encodeURIComponent(environmentKey)}/status`, {
                method: "PATCH",
                body,
            }),
        settings: () => request<AdminSettings>("/v1/admin/settings"),
        subscriptions: (query: AdminSubscriptionQuery = {}) => {
            const params = new URLSearchParams();
            if (query.page !== undefined) params.set("page", String(query.page));
            if (query.pageSize !== undefined) params.set("pageSize", String(query.pageSize));
            if (query.orderPage !== undefined) params.set("orderPage", String(query.orderPage));
            if (query.orderPageSize !== undefined) params.set("orderPageSize", String(query.orderPageSize));
            return request<AdminSubscriptions>(`/v1/admin/subscriptions${params.size ? `?${params}` : ""}`);
        },
        grantSubscription: (body: GrantSubscriptionRequest) =>
            request<{ status: "ok"; subscriptionId: string }>("/v1/admin/subscriptions", { method: "POST", body }),
        updateSubscription: (subscriptionId: string, body: UpdateSubscriptionRequest) =>
            request<{ status: "ok" }>(`/v1/admin/subscriptions/${encodeURIComponent(subscriptionId)}`, {
                method: "PATCH",
                body,
            }),
        confirmOrder: (orderId: string, body: { reason: string }) =>
            request<{ status: "ok" }>(`/v1/admin/orders/${encodeURIComponent(orderId)}/confirm`, {
                method: "POST",
                body,
            }),
        cancelOrder: (orderId: string, body: { reason: string }) =>
            request<{ status: "ok" }>(`/v1/admin/orders/${encodeURIComponent(orderId)}/cancel`, {
                method: "POST",
                body,
            }),
        updateUserRoles: (userId: string, body: UpdateUserRolesRequest) =>
            request<{ status: "ok" }>(`/v1/admin/users/${encodeURIComponent(userId)}/roles`, {
                method: "PATCH",
                body,
            }),
        organizations: (query: AdminOrganizationQuery = {}) => {
            const params = new URLSearchParams();
            if (query.organizationId) params.set("organizationId", query.organizationId);
            if (query.page !== undefined) params.set("page", String(query.page));
            if (query.pageSize !== undefined) params.set("pageSize", String(query.pageSize));
            if (query.requestPage !== undefined) params.set("requestPage", String(query.requestPage));
            if (query.requestPageSize !== undefined) params.set("requestPageSize", String(query.requestPageSize));
            return request<AdminOrganizations>(`/v1/admin/organizations${params.size ? `?${params}` : ""}`);
        },
        saveOrganization: (body: UpsertOrganizationRequest) =>
            request<{ status: "ok"; organizationId: string }>("/v1/admin/organizations", { method: "POST", body }),
        setOrganizationMember: (organizationId: string, body: SetOrganizationMemberRequest) =>
            request<{ status: "ok" }>(`/v1/admin/organizations/${encodeURIComponent(organizationId)}/members`, {
                method: "PUT",
                body,
            }),
        setOrganizationManager: (organizationId: string, body: SetOrganizationManagerRequest) =>
            request<{ status: "ok" }>(`/v1/admin/organizations/${encodeURIComponent(organizationId)}/managers`, {
                method: "PUT",
                body,
            }),
        resolveOrganizationRequest: (requestId: string, body: ResolveOrganizationRequestInput) =>
            request<{ status: "ok" }>(`/v1/admin/organizations/requests/${encodeURIComponent(requestId)}/resolve`, {
                method: "POST",
                body,
            }),
    };

    const roles = {
        me: () => request<RolesOverview>("/v1/roles/me"),
        activate: (body: ActivateRoleRequest) => request<ActivateRoleResult>("/v1/roles/activate", { method: "POST", body }),
    };

    const organization = {
        workbench: ({ organizationId, memberPage, memberQuery }: OrganizationWorkbenchQuery = {}) => {
            const params = new URLSearchParams();
            if (memberPage !== undefined) params.set("memberPage", String(memberPage));
            if (memberQuery) params.set("memberQuery", memberQuery);
            const path = organizationWorkbenchPath(organizationId);
            return request<OrganizationWorkbench>(`${path}${params.size ? `?${params}` : ""}`);
        },
        createRequest: (body: CreateOrgRequestInput) =>
            request<{ status: "ok"; requestId: string }>(`${organizationWorkbenchPath(body.organizationId)}/requests`, {
                method: "POST",
                body,
            }),
    };

    const subscriptions = {
        plans: () => request<{ plans: Plan[] }>("/v1/subscriptions/plans"),
        me: () => request<EntitlementResult>("/v1/entitlements/me"),
        orders: () => request<MyOrdersResult>("/v1/subscriptions/orders"),
        createOrder: (body: CreateSubscriptionOrderRequest) =>
            request<CreateSubscriptionOrderResult>("/v1/subscriptions/orders", { method: "POST", body }),
    };

    return { request, auth, roles, organization, student, teacher, admin, subscriptions };
}

export type ApiClient = ReturnType<typeof createApiClient>;
export type { AppKey };
