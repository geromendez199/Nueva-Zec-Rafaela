import { AppState, Platform } from 'react-native';
import { createClient, type SupportedStorage } from '@supabase/supabase-js';
import { missingSupabaseEnv } from '@/lib/env';

// En nativo necesitamos un storage persistente; expo-sqlite instala un `localStorage`.
// En web el navegador ya tiene window.localStorage, así que no importamos el shim
// (hacerlo rompía el bundle web y dejaba la pantalla en blanco).
if (Platform.OS !== 'web') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('expo-sqlite/localStorage/install');
}

// Las variables se leen literales para que Expo las incruste en el bundle.
const env = {
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
};

export const missingEnv = missingSupabaseEnv(env);
export const supabaseConfigured = missingEnv.length === 0;

// Sin configuración no lanzamos excepción al importar (eso dejaba la web en blanco).
// Usamos un destino inválido y RootLayout muestra un aviso en lugar de la app: no hay llamadas.
const supabaseUrl = env.EXPO_PUBLIC_SUPABASE_URL?.trim() || 'https://not-configured.invalid';
const supabasePublishableKey = env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || 'not-configured';

const storage: SupportedStorage | undefined =
  Platform.OS === 'web'
    ? typeof window !== 'undefined'
      ? (window.localStorage as unknown as SupportedStorage)
      : undefined
    : ((globalThis as unknown as { localStorage: SupportedStorage }).localStorage);

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    storage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    flowType: 'pkce',
  },
});

// El refresco de token sólo corre con la app en primer plano (no aplica en web).
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
