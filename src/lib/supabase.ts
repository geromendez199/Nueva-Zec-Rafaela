import { AppState, Platform } from 'react-native';
import { createClient, type SupportedStorage } from '@supabase/supabase-js';

// En nativo necesitamos un storage persistente; expo-sqlite instala un `localStorage`.
// En web el navegador ya tiene window.localStorage, así que no importamos el shim
// (hacerlo rompía el bundle web y dejaba la pantalla en blanco).
if (Platform.OS !== 'web') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('expo-sqlite/localStorage/install');
}

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error(
    'Faltan EXPO_PUBLIC_SUPABASE_URL y/o EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Copiá .env.example a .env y completalas.'
  );
}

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
