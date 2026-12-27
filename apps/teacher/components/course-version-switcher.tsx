"use client";

import { useRouter } from "next/navigation";

import type { TeacherCourseVersionSummary } from "@zentrix/package-api_client/types";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@zentrix/package-shadcn_ui/components/select";
import { courseStatusLabel } from "@/lib/format";

export function CourseVersionSwitcher({
    courseId,
    currentVersionId,
    versions,
}: {
    courseId: string;
    currentVersionId: string;
    versions: TeacherCourseVersionSummary[];
}) {
    const router = useRouter();

    return (
        <Select
            items={versions.map((version) => ({
                value: version.id,
                label: `第 ${version.versionNumber} 版 · ${version.title} · ${courseStatusLabel(version.status).label}`,
            }))}
            onValueChange={(value) => {
                if (typeof value === "string") router.push(`/portal/courses/${courseId}/${value}`);
            }}
            value={currentVersionId}>
            <SelectTrigger aria-label="选择预览版本" className="min-h-11 w-full min-w-0" id="course-preview-version">
                <SelectValue className="min-w-0 truncate" placeholder="选择版本" />
            </SelectTrigger>
            <SelectContent align="end" alignItemWithTrigger={false}>
                <SelectGroup>
                    {versions.map((version) => (
                        <SelectItem key={version.id} value={version.id}>
                            第 {version.versionNumber} 版 · {version.title} · {courseStatusLabel(version.status).label}
                        </SelectItem>
                    ))}
                </SelectGroup>
            </SelectContent>
        </Select>
    );
}
