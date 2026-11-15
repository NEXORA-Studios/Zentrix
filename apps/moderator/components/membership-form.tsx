"use client";

import { useActionState } from "react";
import { setMembershipAction } from "@/app/actions/administration";

type Copy = (typeof import("@/lib/messages").messages)["zh-CN"];
type Person = { user_id: string; username: string; display_name: string };

export function MembershipForm({
    classId,
    students,
    teachers,
    currentStudentIds,
    currentTeacherIds,
    copy,
}: {
    classId: string;
    students: Person[];
    teachers: Person[];
    currentStudentIds: string[];
    currentTeacherIds: string[];
    copy: Copy;
}) {
    const [state, action, pending] = useActionState(setMembershipAction, {} as { status?: "saved" | "error" });
    const [assignState, assignAction, assignPending] = useActionState(
        setMembershipAction,
        {} as { status?: "saved" | "error" }
    );
    return (
        <div className="mt-4 grid gap-x-8 gap-y-6 xl:grid-cols-2">
            <section aria-labelledby={`students-${classId}`} className="min-w-0">
                <h3 className="mb-2 text-sm font-semibold" id={`students-${classId}`}>
                    {copy.users.assignStudent}
                </h3>
                {currentStudentIds.map((userId) => {
                    const person = students.find((item) => item.user_id === userId);
                    if (!person) return null;
                    return (
                        <form
                            action={action}
                            className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-2"
                            key={userId}>
                            <input name="classId" type="hidden" value={classId} />
                            <input name="userId" type="hidden" value={userId} />
                            <input name="role" type="hidden" value="student" />
                            <input name="assign" type="hidden" value="false" />
                            <span className="text-sm">
                                {person.display_name} <span className="text-muted-foreground">{person.username}</span>
                            </span>
                            <span className="flex items-center gap-2">
                                <input
                                    aria-label={copy.users.reason}
                                    className="min-h-9 w-32 rounded-md border border-input bg-background px-2 text-xs"
                                    maxLength={500}
                                    name="reason"
                                    placeholder={copy.users.reason}
                                    required
                                />
                                <button
                                    className="min-h-9 rounded-md px-2 text-sm font-semibold text-destructive hover:bg-destructive/5"
                                    disabled={pending}
                                    type="submit">
                                    {copy.users.remove}
                                </button>
                            </span>
                        </form>
                    );
                })}
                <form
                    action={assignAction}
                    className="mt-3 grid gap-2 border-t border-border pt-3 sm:grid-cols-[minmax(10rem,1fr)_minmax(8rem,1fr)_auto]">
                    <input name="classId" type="hidden" value={classId} />
                    <input name="role" type="hidden" value="student" />
                    <input name="assign" type="hidden" value="true" />
                    <label className="sr-only" htmlFor={`student-select-${classId}`}>
                        {copy.users.assignStudent}
                    </label>
                    <select
                        className="min-h-10 min-w-0 rounded-md border border-input bg-background px-2 text-sm"
                        defaultValue=""
                        id={`student-select-${classId}`}
                        name="userId"
                        required>
                        <option disabled value="">
                            {copy.users.assignStudent}
                        </option>
                        {students
                            .filter((person) => !currentStudentIds.includes(person.user_id))
                            .map((person) => (
                                <option key={person.user_id} value={person.user_id}>
                                    {person.display_name} · {person.username}
                                </option>
                            ))}
                    </select>
                    <input
                        aria-label={copy.users.reason}
                        className="min-h-10 min-w-0 rounded-md border border-input bg-background px-2 text-sm"
                        maxLength={500}
                        name="reason"
                        placeholder={copy.users.reason}
                        required
                    />
                    <button
                        className="min-h-10 rounded-md border border-border bg-card px-3 text-sm font-semibold hover:bg-muted disabled:opacity-60"
                        disabled={assignPending}
                        type="submit">
                        {copy.users.assignStudent}
                    </button>
                </form>
                {state.status === "error" || assignState.status === "error" ? (
                    <p className="mt-2 text-sm text-destructive" role="alert">
                        {copy.common.failed}
                    </p>
                ) : null}
            </section>
            <section aria-labelledby={`teachers-${classId}`} className="min-w-0">
                <h3 className="mb-2 text-sm font-semibold" id={`teachers-${classId}`}>
                    {copy.users.assignTeacher}
                </h3>
                {currentTeacherIds.map((userId) => {
                    const person = teachers.find((item) => item.user_id === userId);
                    if (!person) return null;
                    return (
                        <form
                            action={action}
                            className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-2"
                            key={userId}>
                            <input name="classId" type="hidden" value={classId} />
                            <input name="userId" type="hidden" value={userId} />
                            <input name="role" type="hidden" value="teacher" />
                            <input name="assign" type="hidden" value="false" />
                            <span className="text-sm">
                                {person.display_name} <span className="text-muted-foreground">{person.username}</span>
                            </span>
                            <span className="flex items-center gap-2">
                                <input
                                    aria-label={copy.users.reason}
                                    className="min-h-9 w-32 rounded-md border border-input bg-background px-2 text-xs"
                                    maxLength={500}
                                    name="reason"
                                    placeholder={copy.users.reason}
                                    required
                                />
                                <button
                                    className="min-h-9 rounded-md px-2 text-sm font-semibold text-destructive hover:bg-destructive/5"
                                    disabled={pending}
                                    type="submit">
                                    {copy.users.remove}
                                </button>
                            </span>
                        </form>
                    );
                })}
                <form
                    action={assignAction}
                    className="mt-3 grid gap-2 border-t border-border pt-3 sm:grid-cols-[minmax(10rem,1fr)_minmax(8rem,1fr)_auto]">
                    <input name="classId" type="hidden" value={classId} />
                    <input name="role" type="hidden" value="teacher" />
                    <input name="assign" type="hidden" value="true" />
                    <label className="sr-only" htmlFor={`teacher-select-${classId}`}>
                        {copy.users.assignTeacher}
                    </label>
                    <select
                        className="min-h-10 min-w-0 rounded-md border border-input bg-background px-2 text-sm"
                        defaultValue=""
                        id={`teacher-select-${classId}`}
                        name="userId"
                        required>
                        <option disabled value="">
                            {copy.users.assignTeacher}
                        </option>
                        {teachers
                            .filter((person) => !currentTeacherIds.includes(person.user_id))
                            .map((person) => (
                                <option key={person.user_id} value={person.user_id}>
                                    {person.display_name} · {person.username}
                                </option>
                            ))}
                    </select>
                    <input
                        aria-label={copy.users.reason}
                        className="min-h-10 min-w-0 rounded-md border border-input bg-background px-2 text-sm"
                        maxLength={500}
                        name="reason"
                        placeholder={copy.users.reason}
                        required
                    />
                    <button
                        className="min-h-10 rounded-md border border-border bg-card px-3 text-sm font-semibold hover:bg-muted disabled:opacity-60"
                        disabled={assignPending}
                        type="submit">
                        {copy.users.assignTeacher}
                    </button>
                </form>
                {state.status === "error" || assignState.status === "error" ? (
                    <p className="mt-2 text-sm text-destructive" role="alert">
                        {copy.common.failed}
                    </p>
                ) : null}
            </section>
        </div>
    );
}
