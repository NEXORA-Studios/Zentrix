export const MAX_CONCURRENT_EXECUTION_JOBS = 8;

export function resolveExecutionJobLimit(settingValue: unknown): number {
    if (!settingValue || typeof settingValue !== "object" || Array.isArray(settingValue)) {
        return MAX_CONCURRENT_EXECUTION_JOBS;
    }

    const value = (settingValue as { value?: unknown }).value;
    if (typeof value !== "number" || !Number.isInteger(value) || value < 1) {
        return MAX_CONCURRENT_EXECUTION_JOBS;
    }

    return Math.min(value, MAX_CONCURRENT_EXECUTION_JOBS);
}
