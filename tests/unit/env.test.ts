import { describe, expect, it } from 'vitest';
import { missingSupabaseEnv, SUPABASE_ENV_VARS } from '@/lib/env';

describe('missingSupabaseEnv', () => {
  const full = {
    EXPO_PUBLIC_SUPABASE_URL: 'https://proyecto.supabase.co',
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_xxx',
  };

  it('configuración completa no reporta faltantes', () => {
    expect(missingSupabaseEnv(full)).toEqual([]);
  });

  it('reporta la URL cuando no existe', () => {
    expect(missingSupabaseEnv({ EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: full.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY })).toEqual([
      'EXPO_PUBLIC_SUPABASE_URL',
    ]);
  });

  it('un valor vacío o sólo espacios cuenta como faltante', () => {
    expect(missingSupabaseEnv({ ...full, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '   ' })).toEqual([
      'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    ]);
  });

  it('sin ninguna variable reporta las dos, en el orden declarado', () => {
    expect(missingSupabaseEnv({})).toEqual([...SUPABASE_ENV_VARS]);
  });
});
