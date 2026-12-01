import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as AppleAuthentication from 'expo-apple-authentication';
import Svg, { Path, Rect, Text as SvgText } from 'react-native-svg';
import { useAuth } from '@/lib/auth';
import { Txt } from '@/components/ui';
import { colors, font, radius, space } from '@/lib/theme';

function Brand() {
  // Marca propia: el nº pintado en el cordón. Guiño a los 4 colores del isotipo de Rafaela.
  return (
    <View style={{ alignItems: 'center', gap: 14 }}>
      <Svg width={150} height={104} viewBox="0 0 150 104">
        <Rect x="4" y="64" width="142" height="36" rx="7" fill="rgba(0,0,0,0.08)" />
        <Path d="M22 46 C20 37 29 34 38 35 L116 34 C125 33 131 40 129 49 L130 54 C131 63 122 67 113 66 L37 67 C28 68 22 61 23 52 Z" fill="none" stroke={colors.primary} strokeWidth={6} strokeLinecap="round" />
        <SvgText x="75" y="59" fontSize="32" fontFamily={font.black} fill={colors.primary} textAnchor="middle" letterSpacing="3">ZEC</SvgText>
      </Svg>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={[s.dot, { backgroundColor: colors.teal }]} />
        <View style={[s.dot, { backgroundColor: colors.petalYellow }]} />
        <View style={[s.dot, { backgroundColor: colors.petalGreen }]} />
        <View style={[s.dot, { backgroundColor: colors.petalRed }]} />
      </View>
    </View>
  );
}

export default function Login() {
  const { signInWithGoogle, signInWithApple, signInWithEmail, appleAvailable } = useAuth();
  const [busy, setBusy] = useState(false);
  const [emailMode, setEmailMode] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e: any) {
      Alert.alert('No pudimos iniciar sesión', e?.message ?? 'Probá de nuevo en unos segundos.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={s.root}>
      <View style={s.top}>
        <Brand />
        <Txt weight="black" style={s.title}>Nueva ZEC{'\n'}Rafaela</Txt>
        <Txt weight="medium" style={s.subtitle}>Estacioná en la ciudad y pagá solo por el tiempo que usás.</Txt>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.bottom}>
          {emailMode ? (
            <>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="Email"
                placeholderTextColor="#9A8B52"
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                style={s.input}
              />
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Contraseña"
                placeholderTextColor="#9A8B52"
                secureTextEntry
                style={s.input}
              />
              <Pressable
                style={({ pressed }) => [s.primary, { opacity: busy ? 0.5 : pressed ? 0.9 : 1 }]}
                disabled={busy}
                onPress={() => run(() => signInWithEmail(email, password))}
              >
                <Txt weight="bold" style={s.primaryText}>Ingresar</Txt>
              </Pressable>
              <Pressable onPress={() => setEmailMode(false)} hitSlop={8}>
                <Txt weight="semibold" style={s.switchText}>Volver</Txt>
              </Pressable>
            </>
          ) : (
            <>
              <Pressable
                style={({ pressed }) => [s.google, { opacity: busy ? 0.5 : pressed ? 0.9 : 1 }]}
                disabled={busy}
                onPress={() => run(signInWithGoogle)}
                accessibilityRole="button"
              >
                <Ionicons name="logo-google" size={20} color={colors.text} />
                <Txt weight="bold" style={s.googleText}>Continuar con Google</Txt>
              </Pressable>

              {appleAvailable && (
                <AppleAuthentication.AppleAuthenticationButton
                  buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                  buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                  cornerRadius={radius.pill}
                  style={s.apple}
                  onPress={() => !busy && run(signInWithApple)}
                />
              )}

              <Pressable onPress={() => setEmailMode(true)} hitSlop={8}>
                <Txt weight="semibold" style={s.switchText}>Ingresar con email (staff)</Txt>
              </Pressable>

              <Txt style={s.legal}>Al continuar aceptás los Términos y la Política de Privacidad.</Txt>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.accent, justifyContent: 'space-between' },
  dot: { width: 12, height: 12, borderRadius: 6 },
  top: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg, gap: space.md },
  title: { color: colors.primary, fontSize: 40, lineHeight: 44, textAlign: 'center', marginTop: space.md },
  subtitle: { color: '#6B5A1E', fontSize: 16, textAlign: 'center', lineHeight: 23, maxWidth: 300 },
  bottom: { padding: space.lg, gap: space.md },
  google: { height: 56, borderRadius: radius.pill, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  googleText: { fontSize: 17, color: colors.text },
  apple: { height: 56, width: '100%' },
  input: { height: 54, borderRadius: radius.md, backgroundColor: colors.white, paddingHorizontal: 16, fontSize: 16, fontFamily: font.medium, color: colors.text },
  primary: { height: 56, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: colors.white, fontSize: 17 },
  switchText: { color: colors.primary, fontSize: 14, textAlign: 'center', paddingVertical: 6 },
  legal: { color: '#7A6A33', fontSize: 12, textAlign: 'center', marginTop: space.sm },
});
