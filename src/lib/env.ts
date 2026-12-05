/** Variables públicas que la app necesita para hablar con Supabase. */
export const SUPABASE_ENV_VARS = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY'] as const;

/** Nombres de las variables que faltan o están vacías. Lista vacía = configuración completa. */
export function missingSupabaseEnv(env: Record<string, string | undefined>): string[] {
  return SUPABASE_ENV_VARS.filter((name) => !env[name]?.trim());
}
