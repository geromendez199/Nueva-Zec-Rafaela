import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as AppleAuthentication from 'expo-apple-authentication';
import Svg, { Path, Rect, Text as SvgText } from 'react-native-svg';
import { useAuth } from '@/lib/auth';
import { Txt } from '@/components/ui';
import { colors, font, gradients, radius, space } from '@/lib/theme';

function CurbMark() {
  // Marca: un cordón con "ZEC" pintado — la identidad propia de la app.
  return (
    <Svg width={132} height={96} viewBox="0 0 132 96">
      <Rect x="0" y="60" width="132" height="36" rx="6" fill="rgba(255,255,255,0.12)" />
      <Path d="M18 44 C16 36 24 33 32 34 L104 33 C112 32 117 39 115 47 L116 52 C117 60 109 64 101 63 L31 64 C23 65 17 59 18 51 Z" fill="none" stroke={colors.accent} strokeWidth={5} strokeLinecap="round" />
      <SvgText x="66" y="56" fontSize="30" fontFamily={font.black} fill={colors.accent} textAnchor="middle" letterSpacing="3">ZEC</SvgText>
    </Svg>
  );
}

export default function Login() {
  const { signInWithGoogle, signInWithApple, appleAvailable } = useAuth();
  const [busy, setBusy] = useState(false);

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
    <View style={s.root}>
      <LinearGradient colors={gradients.pass} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={s.safe}>
        <View style={s.top}>
          <CurbMark />
          <Txt weight="black" style={s.title}>Nueva ZEC{'\n'}Rafaela</Txt>
          <Txt style={s.subtitle}>Estacioná en la ciudad y pagá solo por el tiempo que usás.</Txt>
        </View>

        <View style={s.bottom}>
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
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
              cornerRadius={radius.pill}
              style={s.apple}
              onPress={() => !busy && run(signInWithApple)}
            />
          )}

          <Txt style={s.legal}>Al continuar aceptás los Términos y la Política de Privacidad.</Txt>
        </View>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.primary },
  safe: { flex: 1, justifyContent: 'space-between' },
  top: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg, gap: space.md },
  title: { color: colors.white, fontSize: 40, lineHeight: 44, textAlign: 'center', marginTop: space.md },
  subtitle: { color: 'rgba(255,255,255,0.8)', fontSize: 16, textAlign: 'center', lineHeight: 23, maxWidth: 300 },
  bottom: { padding: space.lg, gap: space.md },
  google: { height: 56, borderRadius: radius.pill, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  googleText: { fontSize: 17, color: colors.text },
  apple: { height: 56, width: '100%' },
  legal: { color: 'rgba(255,255,255,0.65)', fontSize: 12, textAlign: 'center', marginTop: space.sm },
});
