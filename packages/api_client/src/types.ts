/**
 * ZENTRIX API v1 契约。
 *
 * 这份文件是 apps/api 与所有调用方（三个 web app、以后的桌面端）共享的唯一定义。
 * 修改任何一个 DTO 都意味着破坏性变更，请同步更新 docs/dev/system-api/api-surface.md。
 */

export const API_VERSION = "v1";

export type AppKey = "student" | "teacher" | "admin" | "console";
export type Role = "student" | "teacher" | "admin" | "console";
export type AccountStatus = "active" | "disabled";

export type ErrorCode =
    | "invalid_request"
    | "invalid_credentials"
    | "unauthorized"
    | "forbidden"
    | "wrong_role"
    | "password_change_required"
    | "not_found"
    | "conflict"
    | "pending"
    | "unavailable"
    | "has_errors"
    | "partial_import"
    | "rate_limited"
    | "internal";

export interface ApiErrorBody {
    error: { code: ErrorCode; message: string };
}

/** 通用行类型：直接来自 Postgres 的列，保持宽松以免与迁移漂移。 */
export type Row = Record<string, unknown>;

/* ------------------------------------------------------------------ 身份 */

export interface Profile {
    user_id: string;
    username: string;
    display_name: string;
    email: string | null;
    contact_email: string | null;
    avatar_url: string | null;
    account_mode: AccountMode;
    role: Role;
    roles: Role[];
    status: AccountStatus;
    must_change_password: boolean;
    created_at: string;
}

export interface RegisterRequest {
    mode: AccountMode;
    username: string;
    displayName: string;
    password: string;
    /** 仅开放账户需要；统一账户不填，由后台维护 @app.zentrix。 */
    email?: string | null;
    /** 仅统一账户需要（注册 Key）；开放账户不能填写。 */
    registrationKey?: string | null;
}

export interface RegisterResult {
    status: "verification_sent" | "active";
    message: string;
}

export interface Session {
    accessToken: string;
    refreshToken: string;
    /** 绝对过期时间（Unix 毫秒） */
    expiresAt: number;
}

export type AccountMode = "unified" | "open";

export interface LoginRequest {
    /** 统一账户填用户名；开放账户填注册邮箱。 */
    username: string;
    password: string;
    /** 省略时不校验角色，由主站登录后按账号角色选择子站。 */
    app?: AppKey;
    /** unified=统一账户（@app.zentrix 合成邮箱）；open=开放账户（真实邮箱）。 */
    mode?: AccountMode;
}

export interface LoginResult {
    session: Session;
    profile: Profile;
}

export interface ChangePasswordRequest {
    password: string;
    /** Supabase 开启 secure password change 时必填。 */
    currentPassword?: string;
}

/* ------------------------------------------------------------- Notebook */

export interface NotebookCell {
    id: string;
    cell_type: "code" | "markdown";
    metadata: Record<string, unknown>;
    source: string | string[];
    outputs?: unknown[];
    execution_count?: number | null;
}

export interface NotebookDocument {
    cells: NotebookCell[];
    metadata: Record<string, unknown>;
    nbformat: number;
    nbformat_minor: number;
    [key: string]: unknown;
}

export type SaveNotebookRequest = {
    offeringId: string;
    taskId: string;
    document: unknown;
    expectedRevision: number;
};

export type SaveNotebookResult =
    { status: "saved"; revision: number } | { status: "conflict" | "unavailable" | "invalid" | "failed" };

export interface RunRequest {
    offeringId: string;
    taskId: string;
    revision: number;
    document: unknown;
    cellIndex: number | null;
}

export interface RunOutput {
    index: number;
    stdout: string;
    stderr: string;
    failed: boolean;
}

export type RunStatus =
    | { status: "queued" }
    | { status: "running" }
    | { status: "unknown" }
    | { status: "completed"; outputs: RunOutput[] }
    | { status: "failed"; outputs: RunOutput[] }
    | { status: "timeout"; reason: string }
    | { status: "resource_limit"; reason: string }
    | { status: "system_failure"; reason: string };

export type RunRequestResult =
    | { status: "queued"; runId: string; revision: number }
    | { status: "unavailable" | "error"; runId?: never; revision?: number };

export type SubmitNotebookRequest = {
    offeringId: string;
    taskId: string;
    revision: number;
    document: unknown;
};

export type SubmitNotebookResult = { status: "queued" | "pending" | "unavailable" | "error" };

/* ---------------------------------------------------------------- 学员 */

export interface StudentCourseSummary {
    offeringId: string;
    offeringName: string;
    classId: string;
    className: string;
    versionId: string;
    versionTitle: string;
    versionNumber: number;
    timezone: string;
    offeringStatus: string;
    readOnly: boolean;
    requiredLessons: number;
    completedLessons: number;
    progress: number;
}

export interface StudentTaskSummary {
    taskId: string;
    taskSlug: string;
    title: string;
    required: boolean;
    offeringId: string;
    offeringName: string;
    timezone: string;
    availableFrom: string | null;
    dueAt: string | null;
}

export interface StudentFeedbackSummary {
    id: string;
    score: number;
    decision: string;
    feedback: string;
    createdAt: string;
    offeringId: string;
    offeringName: string;
    taskSlug: string;
    taskTitle: string;
}

export interface StudentOverview {
    courses: StudentCourseSummary[];
    upcomingTasks: StudentTaskSummary[];
    feedback: StudentFeedbackSummary[];
}

export interface StudentCourseList {
    courses: StudentCourseSummary[];
}

export interface StudentLessonOutline {
    lessonId: string;
    slug: string;
    title: string;
    position: number;
    required: boolean;
    isOpen: boolean;
    opensAt: string | null;
    prerequisitesRemaining: number;
    completed: boolean;
}

export interface StudentTaskOutline {
    taskId: string;
    slug: string;
    title: string;
    required: boolean;
    isOpen: boolean;
    opensAt: string | null;
    dueAt: string | null;
}

export interface StudentCourseDetail {
    readOnly: boolean;
    offeringId: string;
    offeringName: string;
    className: string;
    timezone: string;
    versionTitle: string;
    versionDescription: string;
    versionNumber: number;
    /** 必修课时完成度，与 StudentCourseSummary.progress 口径一致。 */
    progress: number;
    /** 全部课时完成度，包含选修课时。 */
    overallProgress: number;
    lessons: StudentLessonOutline[];
    tasks: StudentTaskOutline[];
}

export interface StudentLessonFile {
    name: string;
    url: string;
}

export type LessonCheckQuestionKind = "single_choice" | "multiple_choice" | "boolean" | "python";

export interface LessonCheckQuestion {
    id: string;
    kind: LessonCheckQuestionKind;
    promptMarkdown: string;
    options: { id: string; label: string }[];
    points: number;
    position: number;
}

export type LessonCheckAnswers = Record<string, string | string[] | boolean>;

export interface StudentLessonDetail {
    readOnly: boolean;
    offeringId: string;
    offeringName: string;
    className: string;
    courseTitle: string;
    timezone: string;
    lesson: { id: string; slug: string; title: string; position: number; required: boolean };
    isOpen: boolean;
    opensAt: string | null;
    prerequisitesRemaining: number;
    completedAt: string | null;
    contentMarkdown: string;
    files: StudentLessonFile[];
    check: null | {
        id: string;
        title: string;
        passingScore: number;
        hasProgrammingQuestion: boolean;
        /** 编程题判定需要隔离执行器；为 false 时只能展示代码题但不能提交判分。 */
        executionAvailable: boolean;
        questions: LessonCheckQuestion[];
    };
}

export interface StudentTaskDetail {
    readOnly: boolean;
    offeringId: string;
    offeringName: string;
    className: string;
    courseTitle: string;
    timezone: string;
    task: {
        id: string;
        slug: string;
        title: string;
        required: boolean;
        position: number;
        instructionsMarkdown: string;
        availableFrom: string | null;
        dueAt: string | null;
    };
    isOpen: boolean;
    workspace: { document: NotebookDocument; revision: number } | null;
    executionAvailable: boolean;
    hasPendingSubmission: boolean;
    submissions: { id: string; status: string; createdAt: string }[];
    testRuns: {
        id: string;
        submissionId: string;
        status: string;
        score: number | null;
        publicResult: unknown;
        createdAt: string;
    }[];
    feedback: { id: string; submissionId: string; score: number; decision: string; feedback: string; createdAt: string }[];
}

export interface StudentClassList {
    classes: { id: string; name: string; timezone: string; status: string; assignedAt: string }[];
}

export interface LessonCheckRequest {
    offeringId: string;
    checkId: string;
    answers: LessonCheckAnswers;
    /** 含编程题时必须提供已完成的判分运行。 */
    runId?: string | null;
}

export interface LessonCheckResult {
    score: number;
    passed: boolean;
}

/** 仅提交编程题答案（questionId → 代码），由执行器判分。 */
export interface LessonCheckRunRequest {
    offeringId: string;
    checkId: string;
    answers: Record<string, string>;
}

export type LessonCheckRunRequestResult = { status: "queued"; runId: string } | { status: "pending" | "unavailable" | "error" };

export interface LessonCheckQuestionResult {
    questionId: string;
    /** 该题测试用例得分（0–100）。 */
    score: number;
    publicTests: { name: string; passed: boolean }[];
}

export type LessonCheckRunStatus =
    | { status: "queued" | "running" | "unknown" }
    | { status: "completed"; questions: LessonCheckQuestionResult[] }
    | {
          status: "timeout" | "resource_limit" | "system_failure";
          questions: LessonCheckQuestionResult[];
          reason?: string;
      };

/* ---------------------------------------------------------------- 教师 */

export interface TeacherMetrics {
    assignedClasses: number;
    students: number;
    toReview: number;
}

export interface TeacherOverview {
    metrics: TeacherMetrics;
    pending: {
        submissionId: string;
        taskTitle: string;
        studentName: string;
        offeringName: string;
        timezone: string;
        createdAt: string;
        testStatus: string | null;
    }[];
    platformFailures: {
        submissionId: string;
        taskTitle: string;
        studentName: string;
        offeringName: string;
        timezone: string;
        createdAt: string;
    }[];
    classes: { id: string; name: string; status: string }[];
}

export interface TeacherCourseSummary {
    id: string;
    slug: string;
    title: string;
    summary: string;
    status: string;
    updatedAt: string;
}

export interface TeacherCourseList {
    courses: TeacherCourseSummary[];
}

export interface TeacherLesson {
    id: string;
    slug: string;
    title: string;
    contentMarkdown: string;
    position: number;
    required: boolean;
    availableFrom: string | null;
    check: null | {
        id: string;
        title: string;
        passingScore: number;
        questions: {
            id: string;
            kind: string;
            promptMarkdown: string;
            options: { id: string; label: string }[];
            points: number;
            position: number;
            correctAnswer: unknown;
            /** 仅编程题使用；io/pytest 用例由执行器判分。 */
            testConfig: unknown;
        }[];
    };
}

export interface TeacherTask {
    id: string;
    slug: string;
    title: string;
    instructionsMarkdown: string;
    required: boolean;
    position: number;
    environmentKey: string | null;
    notebookTemplate: unknown;
    testConfig: unknown;
    gradingRubric: unknown;
    availableFrom: string | null;
    dueAt: string | null;
    autoTestWeight: number;
    manualWeight: number;
    passingScore: number;
    minimumAutoScore: number | null;
    minimumManualScore: number | null;
}

export interface TeacherCourseVersionSummary {
    id: string;
    versionNumber: number;
    status: string;
    title: string;
    description: string;
    createdAt: string;
    publishedAt: string | null;
}

export interface TeacherCourseVersionList {
    versions: TeacherCourseVersionSummary[];
}

export interface TeacherCourseDetail {
    course: { id: string; slug: string; title: string; summary: string; status: string };
    version: { id: string; versionNumber: number; status: string; title: string; description: string };
    lessons: TeacherLesson[];
    tasks: TeacherTask[];
    validation: { hasRequiredLesson: boolean; hasAllChecks: boolean; hasRequiredTask: boolean };
}

export type TeacherWorkspaceTarget =
    { workspaceType: "personal"; organizationId: null } | { workspaceType: "organization"; organizationId: string };

export type TeacherWorkspace = TeacherWorkspaceTarget & { name: string; canCreate: boolean };
export type TeacherCreateClassRequest = TeacherWorkspaceTarget & { name: string; timezone: string };

export interface TeacherClassList {
    classes: {
        id: string;
        workspaceType: "legacy" | "personal" | "organization";
        organizationId: string | null;
        personalOwnerId: string | null;
        name: string;
        timezone: string;
        status: string;
        memberCount: number;
        offerings: {
            id: string;
            name: string;
            timezone: string;
            versionId: string;
            versionTitle: string;
            versionNumber: number;
            lessons: { lessonId: string; slug: string; title: string; opensAt: string | null }[];
            tasks: { taskId: string; slug: string; title: string; availableFrom: string | null; dueAt: string | null }[];
        }[];
        learners: { studentId: string; name: string; done: number; total: number; percent: number; drafts: number }[];
    }[];
    assignableVersions: { id: string; title: string; versionNumber: number; courseTitle: string }[];
}

export interface TeacherGradingList {
    submissions: {
        submissionId: string;
        taskTitle: string;
        taskSlug: string;
        studentName: string;
        offeringName: string;
        timezone: string;
        status: string;
        createdAt: string;
        testStatus: string | null;
        decision: string | null;
    }[];
}

export interface TeacherSubmissionDetail {
    submissionId: string;
    status: string;
    environmentKey: string;
    createdAt: string;
    offeringId: string;
    offeringName: string;
    timezone: string;
    studentName: string;
    task: {
        id: string;
        title: string;
        slug: string;
        instructionsMarkdown: string;
        autoTestWeight: number;
        manualWeight: number;
        passingScore: number;
        gradingRubric: unknown;
    };
    cells: { id: string; cellType: "code" | "markdown"; source: string }[];
    testRuns: { id: string; status: string; score: number | null; publicResult: unknown; createdAt: string }[];
    grades: {
        id: string;
        score: number;
        feedback: string;
        decision: string;
        reason: string | null;
        rubric: unknown;
        createdAt: string;
    }[];
}

/* ---------------------------------------------------------------- 管理 */

export interface AdminOverview {
    metrics: { students: number; teachers: number; classes: number; review: number };
    services: { name: string; status: "healthy" | "degraded" | "offline" | "unavailable"; note: string }[];
    activeTests: number;
    queue: { id: string; status: string; offeringName: string | null; createdAt: string }[];
    recentEvents: AuditEvent[];
}

export interface AuditEvent {
    id: string;
    actorId: string | null;
    actorName: string | null;
    action: string;
    objectType: string;
    objectId: string | null;
    result: string;
    reason: string | null;
    createdAt: string;
}

export interface AdminUserList {
    users: {
        userId: string;
        username: string;
        displayName: string;
        role: Role;
        roles: Role[];
        status: AccountStatus;
        createdAt: string;
    }[];
    students: { userId: string; name: string }[];
    teachers: { userId: string; name: string }[];
    pagination?: Pagination;
    roleCounts?: Record<Role, number>;
}

export interface AdminClassMember {
    userId: string;
    username: string;
    displayName: string;
    role: "student" | "teacher";
    assignedAt: string;
}

export interface Pagination {
    page: number;
    pageSize: number;
    total: number;
}

export interface AdminCreationTeacher {
    userId: string;
    name: string;
    organizations: { id: string; name: string }[];
}

export interface AdminClassList {
    creationTeachers?: AdminCreationTeacher[];
    classes: {
        id: string;
        name: string;
        timezone: string;
        status: string;
        createdAt: string;
        workspaceType: "legacy" | "personal" | "organization";
        workspaceName: string | null;
        personalOwnerId: string | null;
        organizationId: string | null;
        studentIds: string[];
        teacherIds: string[];
        members: AdminClassMember[];
    }[];
    pagination?: Pagination;
}

export interface AdminClassQuery {
    classId?: string;
    includeCreationTeachers?: boolean;
    page?: number;
    pageSize?: number;
}

export interface AdminUserQuery {
    query?: string;
    role?: Role;
    page?: number;
    pageSize?: number;
}

export interface AdminOrganizationQuery {
    organizationId?: string;
    page?: number;
    pageSize?: number;
    requestPage?: number;
    requestPageSize?: number;
}

export interface AdminSubscriptionQuery {
    page?: number;
    pageSize?: number;
    orderPage?: number;
    orderPageSize?: number;
}

export interface AdminCourseQuery {
    page?: number;
    pageSize?: number;
    reviewPage?: number;
    reviewPageSize?: number;
}

export interface AdminCourseList {
    pagination?: Pagination;
    reviewPagination?: Pagination;
    reviewQueue: {
        versionId: string;
        courseId: string;
        courseTitle: string;
        versionNumber: number;
        ownerName: string;
        createdAt: string;
    }[];
    courses: {
        courseId: string;
        title: string;
        slug: string;
        status: string;
        versionId: string;
        versionNumber: number;
        versionStatus: string;
        versionTitle: string;
        ownerName: string;
        createdAt: string;
        offeringCount: number;
    }[];
}

export interface AdminVersionDetail {
    course: { id: string; title: string; slug: string; status: string };
    version: {
        id: string;
        versionNumber: number;
        status: string;
        title: string;
        description: string;
        ownerName: string;
        createdAt: string;
        publishedAt: string | null;
    };
    lessons: {
        id: string;
        title: string;
        slug: string;
        position: number;
        required: boolean;
        availableFrom: string | null;
        contentMarkdown: string;
        check: null | {
            id: string;
            title: string;
            passingScore: number;
            questions: {
                id: string;
                kind: string;
                promptMarkdown: string;
                options: { id: string; label: string }[];
                points: number;
                position: number;
                correctAnswer: unknown;
                testConfig: unknown;
            }[];
        };
    }[];
    tasks: {
        id: string;
        title: string;
        slug: string;
        instructionsMarkdown: string;
        position: number;
        required: boolean;
        environmentKey: string | null;
        notebookTemplate: unknown;
        testConfig: unknown;
        gradingRubric: unknown;
        availableFrom: string | null;
        dueAt: string | null;
    }[];
    offerings: { id: string; name: string; className: string; timezone: string; status: string }[];
    events: AuditEvent[];
}

export interface AdminRuntime {
    environments: {
        environmentKey: string;
        displayName: string;
        category: string;
        pythonVersion: string;
        imageDigest: string;
        dependencyLock: unknown;
        status: string;
        createdAt: string;
        retiredAt: string | null;
    }[];
    nodes: {
        nodeKey: string;
        displayName: string;
        status: string;
        cpuUsed: number | null;
        cpuCapacity: number | null;
        memoryUsedMib: number | null;
        memoryCapacityMib: number | null;
        activeSessions: number | null;
        activeTests: number | null;
        securityAttested: boolean;
        lastHeartbeatAt: string | null;
    }[];
    queue: { id: string; status: string; offeringName: string | null; createdAt: string }[];
    settings: { key: string; value: unknown; description: string | null; updatedAt: string }[];
    jobLimit: number;
}

export interface AdminSettings {
    settings: { key: string; value: unknown; description: string | null; updatedBy: string | null; updatedAt: string }[];
    events: AuditEvent[];
}

/* ---------------------------------------------------------------- 订阅 */

export type SubscriptionStatus = "trial" | "active" | "paused" | "expired" | "cancelled";
export type BillingCycle = "monthly" | "yearly" | "manual";
export type SubscriptionSource = "manual" | "provider" | "legacy" | "trial";

export interface Plan {
    code: string;
    name: string;
    tier: "standard" | "pro";
    priceMonthlyCents: number | null;
    priceYearlyCents: number | null;
    currency: string;
    seatLimit: number | null;
    features: string[];
    isPublic: boolean;
}

export interface Entitlement {
    planCode: string | null;
    planName: string | null;
    status: SubscriptionStatus | "unsubscribed" | "unavailable";
    billingCycle: BillingCycle;
    source: SubscriptionSource;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    seatLimit: number | null;
    seatsUsed: number;
    seatStatsUnavailable?: boolean;
    daysRemaining: number | null;
    features: string[];
    readOnly: boolean;
    subscriptionId: string | null;
    pauseReason: "manual" | "org" | null;
}

export interface AccountWorkspace {
    id: string;
    kind: "personal" | "organization" | "platform";
    name: string;
    portals: AppKey[];
    entitlement: Entitlement | null;
    isManager: boolean;
}

export interface EntitlementResult {
    entitlement: Entitlement;
}

export interface PaymentOrder {
    id: string;
    userId: string;
    username?: string;
    planCode: string;
    planName?: string;
    billingCycle: BillingCycle;
    provider: string;
    externalOrderId: string | null;
    amountCents: number;
    currency: string;
    status: "pending" | "paid" | "cancelled";
    createdAt: string;
    paidAt: string | null;
    instructions?: string | null;
    checkoutUrl?: string | null;
}

export interface CreateSubscriptionOrderRequest {
    planCode: string;
    billingCycle: "monthly" | "yearly";
}

export interface CreateSubscriptionOrderResult {
    order: PaymentOrder;
    instructions: string | null;
    checkoutUrl: string | null;
}

export interface MyOrdersResult {
    orders: PaymentOrder[];
}

export interface AdminSubscriptionRow {
    id: string;
    ownerType: "account" | "organization";
    ownerId: string;
    ownerName: string | null;
    ownerUsername: string | null;
    planCode: string;
    planName: string;
    status: SubscriptionStatus;
    storedStatus: SubscriptionStatus;
    billingCycle: BillingCycle;
    source: SubscriptionSource;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    pausedRemainingDays: number | null;
    readOnly: boolean;
    createdAt: string;
}

export interface AdminSubscriptions {
    plans: Plan[];
    users: { userId: string; username: string; displayName: string; role: Role; status: AccountStatus }[];
    subscriptions: AdminSubscriptionRow[];
    orders: PaymentOrder[];
    pagination?: Pagination;
    orderPagination?: Pagination;
}

export interface GrantSubscriptionRequest {
    userId?: string;
    organizationId?: string;
    planCode: string;
    billingCycle: BillingCycle;
    currentPeriodEnd?: string | null;
    reason: string;
}

export interface UpdateSubscriptionRequest {
    action: "cancel" | "resume" | "pause" | "expire";
    reason: string;
}

export interface TeacherRegistrationKey {
    id: string;
    classId: string;
    className: string;
    code: string;
    maxUses: number;
    usedCount: number;
    expiresAt: string | null;
    revokedAt: string | null;
    createdAt: string;
}

export interface TeacherRegistrationKeyList {
    keys: TeacherRegistrationKey[];
}

export interface CreateRegistrationKeyRequest {
    classId: string;
    maxUses: number;
    expiresAt?: string | null;
}

export interface CreateRegistrationKeyResult {
    keyId: string;
    code: string;
}

export interface UpdateUserRolesRequest {
    roles: Role[];
    reason: string;
}

export interface AdminOrganizationRow {
    id: string;
    name: string;
    seatLimit: number | null;
    billingContact: string;
    createdAt: string;
    seatsUsed: number;
    subscription: {
        planCode: string;
        planName: string;
        status: SubscriptionStatus;
        storedStatus: SubscriptionStatus;
        billingCycle: BillingCycle;
        currentPeriodEnd: string | null;
        readOnly: boolean;
    } | null;
    members: { userId: string; username: string; displayName: string; role: Role; status: AccountStatus; isManager: boolean }[];
}

export interface AdminOrganizations {
    organizations: AdminOrganizationRow[];
    plans: Plan[];
    users: { userId: string; username: string; displayName: string; role: Role; status: AccountStatus }[];
    requests: OrgRequestView[];
    pagination?: Pagination;
    requestPagination?: Pagination;
}

export interface UpsertOrganizationRequest {
    organizationId?: string | null;
    name: string;
    seatLimit: number | null;
    billingContact: string;
    reason: string;
}

export interface SetOrganizationMemberRequest {
    userId: string;
    assign: boolean;
    reason: string;
}

export interface SetOrganizationManagerRequest {
    userId: string;
    isManager: boolean;
    reason: string;
}

export type OrganizationRequestKind = "seat_purchase" | "invoice";
export type OrganizationRequestStatus = "pending" | "approved" | "rejected";

export interface OrgRequestView {
    id: string;
    organizationId: string;
    kind: OrganizationRequestKind;
    requestedSeatLimit: number | null;
    invoiceTitle: string | null;
    taxId: string | null;
    contactEmail: string | null;
    note: string;
    status: OrganizationRequestStatus;
    resolutionNote: string | null;
    requestedByName: string | null;
    handledAt: string | null;
    createdAt: string;
}

export interface CreateOrgRequestInput {
    organizationId: string;
    kind: OrganizationRequestKind;
    requestedSeatLimit: number | null;
    invoiceTitle: string | null;
    taxId: string | null;
    contactEmail: string | null;
    note: string;
}

export interface ResolveOrganizationRequestInput {
    approve: boolean;
    note: string | null;
}

export interface OrganizationWorkbenchQuery {
    organizationId?: string;
    memberPage?: number;
    memberQuery?: string;
}

export interface OrganizationWorkbench {
    organizations: { id: string; name: string; isManager: boolean }[];
    memberPagination: { page: number; pageSize: number; total: number; query: string };
    organization: {
        id: string;
        name: string;
        seatLimit: number | null;
        billingContact: string;
        seatsUsed: number;
        planCode: string | null;
        planName: string | null;
        status: SubscriptionStatus | null;
        currentPeriodEnd: string | null;
        readOnly: boolean;
    } | null;
    isManager: boolean;
    members: {
        userId: string;
        username: string;
        displayName: string;
        role: Role;
        status: AccountStatus;
        isManager: boolean;
    }[];
    requests: OrgRequestView[];
}

export interface PendingRoleActivation {
    role: "student" | "teacher";
    detail: string;
    confirmation?: string;
    previewUnavailable?: boolean;
}

export interface RolesOverview {
    activeRoles: Role[];
    pendingRoles: PendingRoleActivation[];
}

export interface ActivateRoleRequest {
    role: "student" | "teacher";
    confirmation?: string;
}

export interface ActivateRoleResult {
    status: "activated";
    role: Role;
    /** Teacher only: expiry of a newly issued trial; null when reusing the existing grant. */
    trialExpiresAt?: string | null;
}

/* ------------------------------------------------------------ 写操作入参 */

export interface CreateCourseRequest {
    slug: string;
    title: string;
    summary: string;
}

export interface SaveCourseRequest {
    title: string;
    slug: string;
    summary: string;
    versionTitle: string;
    description: string;
}

export interface SaveVersionRequest {
    title: string;
    description: string;
}

export interface SaveLessonRequest {
    lessonId: string | null;
    slug: string;
    title: string;
    contentMarkdown: string;
    position: number;
    required: boolean;
    availableFrom: string | null;
}

export interface SaveLessonCheckRequest {
    lessonId: string;
    title: string;
    passingScore: number;
    questions: unknown[];
}

export interface SaveTaskRequest {
    taskId: string | null;
    slug: string;
    title: string;
    instructionsMarkdown: string;
    position: number;
    environmentKey: string;
    required: boolean;
    notebookTemplate: unknown;
    testConfig: unknown;
    gradingRubric: unknown;
    availableFrom: string | null;
    dueAt: string | null;
    autoTestWeight: number;
    manualWeight: number;
    passingScore: number;
    minimumAutoScore: number | null;
    minimumManualScore: number | null;
}

export interface CreateOfferingRequest {
    classId: string;
    versionId: string;
    name: string;
    timezone: string;
}

export interface SaveOfferingRulesRequest {
    lessonRules: unknown[];
    taskRules: unknown[];
}

export interface GradeSubmissionRequest {
    rubric: Record<string, unknown>;
    manualScore: number;
    feedback: string;
    decision: "passed" | "needs_revision";
    reason: string | null;
}

export type CreateClassRequest = TeacherCreateClassRequest & { teacherId: string };

export interface CreateClassResult {
    status: "ok";
    classId?: string;
}

export interface SetMembershipRequest {
    role: "student" | "teacher";
    userId: string;
    assign: boolean;
    reason: string;
}

export interface SetAccountStatusRequest {
    status: AccountStatus;
    reason: string;
}

export interface CreateUserRequest {
    mode?: AccountMode;
    username: string;
    displayName: string;
    email?: string | null;
    role: "student" | "teacher" | "admin";
    organizationId?: string | null;
}

export interface CreateUserResult {
    userId: string;
    mode: AccountMode;
    username: string;
    displayName: string;
    email: string | null;
    role: "student" | "teacher" | "admin";
    organizationId: string | null;
    temporaryPassword: string;
}

export interface CsvPreviewResult {
    rows: {
        rowNumber: number;
        mode: AccountMode;
        username: string;
        displayName: string;
        email: string | null;
        role: string;
        organizationId: string | null;
        error: string | null;
    }[];
}

export interface CsvImportResult {
    imported: number;
    credentials: {
        mode: AccountMode;
        username: string;
        displayName: string;
        email: string | null;
        role: string;
        organizationId: string | null;
        password: string;
    }[];
    rows?: CsvPreviewResult["rows"];
    error?: "invalid-csv" | "has-errors" | "partial-import";
}

export interface ReviewCourseRequest {
    action: "approve" | "return";
    reason: string | null;
}

export interface SetStatusRequest {
    status: string;
    reason: string;
}

export interface SaveEnvironmentRequest {
    environmentKey: string;
    displayName: string;
    category: "python_basic" | "data_analysis";
    pythonVersion: string;
    imageDigest: string;
    dependencyLock: string;
}

export interface SetEnvironmentStatusRequest {
    status: "active" | "unverified" | "retired";
    reason: string;
}

export interface UpdateRuntimeSettingRequest {
    key: string;
    value: unknown;
    reason: string;
}
