import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import * as AppleAuthentication from 'expo-apple-authentication';
import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from './supabase';

WebBrowser.maybeCompleteAuthSession();

type AuthContextValue = {
  session: Session | null;
  loading: boolean;
  appleAvailable: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithApple: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signInCitizen: (dni: string, password: string) => Promise<void>;
  registerCitizen: (data: { dni: string; password: string; fullName: string; phone: string; plate: string }) => Promise<void>;
  signInWithCode: (code: string) => Promise<void>;
  signOut: () => Promise<void>;
};

/** Extrae el mensaje que devuelve la Edge Function (cuerpo JSON con `error`). */
async function readFunctionError(error: unknown): Promise<string> {
  const fallback = 'No pudimos crear la cuenta. Intentá de nuevo.';
  const context = (error as { context?: Response }).context;
  try {
    const body = (await context?.json()) as { error?: string } | undefined;
    return body?.error ?? fallback;
  } catch {
    return fallback;
  }
}

export const citizenEmail = (dni: string) => `dni${dni.replace(/\D/g, '')}@ciudadano.zec`;
export const codeEmail = (code: string) => `${code.trim().toLowerCase().replace(/[^a-z0-9]/g, '')}@verificador.zec`;

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [appleAvailable, setAppleAvailable] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (Platform.OS === 'ios') AppleAuthentication.isAvailableAsync().then(setAppleAvailable);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const redirectTo = Linking.createURL('auth-callback');
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo, skipBrowserRedirect: true },
    });
    if (error || !data.url) throw error ?? new Error('No se pudo iniciar sesión con Google');

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== 'success') return; // el usuario canceló

    const code = Linking.parse(result.url).queryParams?.code;
    if (typeof code !== 'string') throw new Error('Respuesta de Google inválida');
    const { error: exErr } = await supabase.auth.exchangeCodeForSession(code);
    if (exErr) throw exErr;
  }, []);

  const signInWithApple = useCallback(async () => {
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      if (!credential.identityToken) throw new Error('Apple no devolvió identidad');
      const { error } = await supabase.auth.signInWithIdToken({
        provider: 'apple',
        token: credential.identityToken,
      });
      if (error) throw error;

      // Apple sólo entrega el nombre la PRIMERA vez: lo guardamos ahora.
      const name = [credential.fullName?.givenName, credential.fullName?.familyName].filter(Boolean).join(' ');
      if (name) {
        const { data } = await supabase.auth.getUser();
        if (data.user) await supabase.from('profiles').update({ full_name: name }).eq('id', data.user.id).is('full_name', null);
      }
    } catch (e: any) {
      if (e?.code === 'ERR_REQUEST_CANCELED') return;
      throw e;
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error('Email o contraseña incorrectos');
  }, []);

  const signInCitizen = useCallback(async (dni: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: citizenEmail(dni), password });
    if (error) throw new Error('DNI o contraseña incorrectos');
  }, []);

  const registerCitizen = useCallback(
    async (data: { dni: string; password: string; fullName: string; phone: string; plate: string }) => {
      // El alta pasa por la Edge Function: aplica el límite de intentos por IP antes de crear la cuenta.
      const { error } = await supabase.functions.invoke('register-citizen', {
        body: {
          dni: data.dni,
          password: data.password,
          fullName: data.fullName,
          phone: data.phone,
          plate: data.plate,
        },
      });
      if (error) throw new Error(await readFunctionError(error));
      const { error: signInErr } = await supabase.auth.signInWithPassword({ email: citizenEmail(data.dni), password: data.password });
      if (signInErr) throw new Error('Cuenta creada, pero no pudimos iniciar sesión. Probá ingresar con tu DNI.');
    },
    []
  );

  const signInWithCode = useCallback(async (code: string) => {
    const c = code.trim().toUpperCase();
    const { error } = await supabase.auth.signInWithPassword({ email: codeEmail(c), password: c });
    if (error) throw new Error('Código inválido o deshabilitado');
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    queryClient.clear();
  }, [queryClient]);

  const value = useMemo(
    () => ({ session, loading, appleAvailable, signInWithGoogle, signInWithApple, signInWithEmail, signInCitizen, registerCitizen, signInWithCode, signOut }),
    [session, loading, appleAvailable, signInWithGoogle, signInWithApple, signInWithEmail, signInCitizen, registerCitizen, signInWithCode, signOut]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return ctx;
}
