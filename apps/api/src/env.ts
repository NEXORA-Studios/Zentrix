function required(name: string): string {
    const value = process.env[name];
    if (!value) throw new Error(`Missing required environment variable: ${name}`);
    return value;
}

function firstOf(...names: string[]): string | null {
    for (const name of names) {
        const value = process.env[name];
        if (value) return value;
    }
    return null;
}

export const supabaseUrl = () => readSupabaseConfig().url ?? required("NEXT_PUBLIC_SUPABASE_URL");
export const supabaseAnonKey = () => readSupabaseConfig().publishableKey ?? required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
export const supabaseServiceRoleKey = () => readSupabaseConfig().serviceRoleKey ?? required("SUPABASE_SERVICE_ROLE_KEY");

/** 便于本地直接复用现有 .env.local（NEXT_PUBLIC_* 命名）。 */
export function readSupabaseConfig() {
    return {
        url: firstOf("SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL"),
        publishableKey: firstOf("SUPABASE_PUBLISHABLE_KEY", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
        serviceRoleKey: firstOf("SUPABASE_SERVICE_ROLE_KEY"),
    };
}

export const isConfigured = () => {
    const config = readSupabaseConfig();
    return Boolean(config.url && config.publishableKey && config.serviceRoleKey);
};
