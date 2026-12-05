import { useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  useFonts,
  Montserrat_400Regular,
  Montserrat_500Medium,
  Montserrat_600SemiBold,
  Montserrat_700Bold,
  Montserrat_800ExtraBold,
  Montserrat_900Black,
} from '@expo-google-fonts/montserrat';
import { AuthProvider, useAuth } from '@/lib/auth';
import { missingEnv, supabaseConfigured } from '@/lib/supabase';
import { useProfile, useRealtimeSync } from '@/lib/queries';
import { colors } from '@/lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 10_000, refetchOnWindowFocus: true } },
});

// Red de seguridad: ante un error de render mostramos una pantalla amable (no un blanco).
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={eb.root}>
      <Text style={eb.title}>Algo salió mal</Text>
      <Text style={eb.msg}>Tuvimos un problema al mostrar esta pantalla. Probá de nuevo.</Text>
      <Pressable onPress={retry} style={eb.btn}>
        <Text style={eb.btnText}>Reintentar</Text>
      </Pressable>
      {__DEV__ ? <Text style={eb.dev}>{error.message}</Text> : null}
    </View>
  );
}

const eb = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.bg, gap: 10 },
  title: { fontSize: 20, fontWeight: '800', color: colors.text },
  msg: { fontSize: 15, color: colors.muted, textAlign: 'center', maxWidth: 300 },
  btn: { marginTop: 12, backgroundColor: colors.primary, paddingHorizontal: 28, paddingVertical: 14, borderRadius: 999 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  dev: { marginTop: 16, fontSize: 12, color: colors.danger, textAlign: 'center' },
});

// Despliegue sin variables de Supabase: avisamos en vez de mostrar una pantalla en blanco.
function ConfigMissing({ names }: { names: string[] }) {
  return (
    <View style={cfg.root} accessibilityRole="alert">
      <Text style={cfg.title}>La app no está configurada</Text>
      <Text style={cfg.msg}>Falta configurar el acceso a la base de datos. Avisá al equipo técnico.</Text>
      <Text style={cfg.names}>{names.join('\n')}</Text>
    </View>
  );
}

const cfg = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.bg, gap: 10 },
  title: { fontSize: 20, fontWeight: '800', color: colors.text, textAlign: 'center' },
  msg: { fontSize: 15, color: colors.muted, textAlign: 'center', maxWidth: 320 },
  names: { marginTop: 8, fontSize: 12, color: colors.danger, textAlign: 'center' },
});

function Navigator() {
  const { session, loading } = useAuth();
  const profile = useProfile();
  useRealtimeSync();

  const waitingProfile = !!session && profile.isLoading;
  if (loading || waitingProfile) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary }}>
        <ActivityIndicator color={colors.white} size="large" />
      </View>
    );
  }

  const signedIn = !!session;
  const onboarded = !!profile.data?.onboarded;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      {/* Entrada: redirige según sesión y rol */}
      <Stack.Screen name="index" />

      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" />
      </Stack.Protected>

      <Stack.Protected guard={signedIn && !onboarded}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>

      <Stack.Protected guard={signedIn && onboarded}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="parking" options={{ presentation: 'modal' }} />
        <Stack.Screen name="topup" options={{ presentation: 'modal' }} />
        <Stack.Screen name="vehicles" />
        <Stack.Screen name="account" />
        <Stack.Screen name="edit-profile" />
        <Stack.Screen name="inspector" />
      </Stack.Protected>

      {/* El admin entra por la web en /admin (con su propio login). No se usa desde la app. */}
      <Stack.Screen name="admin" />
      <Stack.Screen name="auth-callback" />
      <Stack.Screen name="topup-result" />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Montserrat_400Regular,
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
    Montserrat_800ExtraBold,
    Montserrat_900Black,
  });

  const ready = fontsLoaded || !!fontError;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  // No bloqueamos la app si las fuentes fallan (evita pantalla en blanco en web).
  if (!ready) return null;

  if (!supabaseConfigured) {
    return (
      <SafeAreaProvider>
        <ConfigMissing names={missingEnv} />
      </SafeAreaProvider>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <StatusBar style="dark" />
            <Navigator />
          </AuthProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
