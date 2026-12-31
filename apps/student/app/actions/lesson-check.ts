"use server";

import { revalidatePath } from "next/cache";
import {
    ApiClientError,
    type LessonCheckAnswers,
    type LessonCheckRunRequestResult,
    type LessonCheckRunStatus,
} from "@zentrix/package-api_client";
import { workspacePath } from "@zentrix/package-api_client/workspace-path";
import { requireStudent } from "@/lib/student-session";

export type CheckState = {
    error?: "failed" | "unavailable";
    result?: { score: number; passed: boolean };
};

export type { LessonCheckRunRequestResult, LessonCheckRunStatus };

function isUnavailable(error: ApiClientError) {
    return error.status === 0 || error.code === "unavailable" || error.status >= 500;
}

/** 提交检测：含编程题时必须携带已完成的判分运行 id。 */
export async function submitCheckAction(
    offeringId: string,
    checkId: string,
    lessonSlug: string,
    answers: LessonCheckAnswers,
    runId: string | null
): Promise<CheckState> {
    const { api, workspace } = await requireStudent();
    try {
        const result = await api.student.submitLessonCheck({ offeringId, checkId, answers, runId });
        revalidatePath(workspacePath(`/courses/${offeringId}/lessons/${encodeURIComponent(lessonSlug)}`, workspace?.id));
        return { result };
    } catch (error) {
        if (error instanceof ApiClientError) {
            return { error: isUnavailable(error) ? "unavailable" : "failed" };
        }
        throw error;
    }
}

/** 把编程题代码送入隔离执行器判分，返回运行 id 供轮询。 */
export async function requestCheckRunAction(
    offeringId: string,
    checkId: string,
    answers: Record<string, string>
): Promise<LessonCheckRunRequestResult> {
    const { api } = await requireStudent();
    try {
        return await api.student.requestLessonCheckRun({ offeringId, checkId, answers });
    } catch (error) {
        if (error instanceof ApiClientError) {
            return { status: isUnavailable(error) ? "unavailable" : "error" };
        }
        throw error;
    }
}

export async function readCheckRunStatusAction(runId: string): Promise<LessonCheckRunStatus> {
    const { api } = await requireStudent();
    try {
        return await api.student.lessonCheckRunStatus(runId);
    } catch (error) {
        if (error instanceof ApiClientError) return { status: "unknown" };
        throw error;
    }
}
