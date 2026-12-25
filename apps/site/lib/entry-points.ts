const fallbackPorts = {
    student: 8401,
    teacher: 8402,
    moderator: 8403,
} as const;

type EntryKey = keyof typeof fallbackPorts;

const configured: Record<EntryKey, string | undefined> = {
    student: process.env.NEXT_PUBLIC_STUDENT_URL,
    teacher: process.env.NEXT_PUBLIC_TEACHER_URL,
    moderator: process.env.NEXT_PUBLIC_MODERATOR_URL,
};

function resolveBase(key: EntryKey): string {
    const value = configured[key]?.trim();
    const base = value && value.length > 0 ? value : `http://localhost:${fallbackPorts[key]}`;
    return base.replace(/\/+$/, "");
}

/** Base URLs of the three apps. Override with NEXT_PUBLIC_*_URL; localhost ports are the fallback. */
export const entryPoints = {
    student: resolveBase("student"),
    teacher: resolveBase("teacher"),
    moderator: resolveBase("moderator"),
} satisfies Record<EntryKey, string>;

/**
 * Where the "免费注册试用" button lands: the site unified signup page by default.
 * Set NEXT_PUBLIC_SIGNUP_URL to override with another hosted signup flow.
 */
export const signupUrl = process.env.NEXT_PUBLIC_SIGNUP_URL?.trim() || "/auth/register?mode=open";

export const contactEmails = ["1913532130@qq.com", "jim.lin@nexora-studios.tech"] as const;
