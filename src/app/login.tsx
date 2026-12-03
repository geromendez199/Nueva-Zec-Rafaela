import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Path, Text as SvgText } from 'react-native-svg';
import { useAuth } from '@/lib/auth';
import { Glass, Txt, SafeScreen } from '@/components/ui';
import { colors, font, radius, space } from '@/lib/theme';

type Mode = 'login' | 'register' | 'code';

function Brand({ small }: { small?: boolean }) {
  const w = small ? 108 : 150;
  return (
    <View style={{ alignItems: 'center', gap: small ? 8 : 14 }}>
      <Svg width={w} height={w * 0.5} viewBox="0 18 150 56">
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
  const { signInCitizen, registerCitizen, signInWithCode } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [busy, setBusy] = useState(false);

  // campos
  const [dni, setDni] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [plate, setPlate] = useState('');
  const [code, setCode] = useState('');

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); } catch (e: any) { Alert.alert('Atención', e?.message ?? 'Probá de nuevo.'); } finally { setBusy(false); }
  };

  const doLogin = () => {
    if (!/^\d{7,8}$/.test(dni)) return Alert.alert('DNI inválido', 'Ingresá tu DNI (7 u 8 números).');
    if (password.length < 6) return Alert.alert('Contraseña', 'Mínimo 6 caracteres.');
    run(() => signInCitizen(dni, password));
  };
  const doRegister = () => {
    if (!/^\d{7,8}$/.test(dni)) return Alert.alert('DNI inválido', 'Ingresá tu DNI (7 u 8 números).');
    if (fullName.trim().length < 3) return Alert.alert('Nombre', 'Ingresá tu nombre y apellido.');
    if (!/^\d{8,13}$/.test(phone)) return Alert.alert('Teléfono', 'Ingresá un teléfono válido.');
    const p = plate.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!/^([A-Z]{3}[0-9]{3}|[A-Z]{2}[0-9]{3}[A-Z]{2}|[0-9]{3}[A-Z]{3}|[A-Z][0-9]{3}[A-Z]{3})$/.test(p))
      return Alert.alert('Patente', 'Ingresá una patente válida (ej: AB123CD).');
    if (password.length < 6) return Alert.alert('Contraseña', 'Mínimo 6 caracteres.');
    run(() => registerCitizen({ dni, password, fullName: fullName.trim(), phone, plate: p }));
  };
  const doCode = () => {
    if (code.trim().length < 6) return Alert.alert('Código', 'Ingresá el código que te dio el administrador.');
    run(() => signInWithCode(code));
  };

  return (
    <SafeScreen style={s.root}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={s.header}>
            <Brand small={mode !== 'login'} />
            <Txt weight="black" style={s.title}>Nueva ZEC Rafaela</Txt>
          </View>

          {mode === 'login' && (
            <View style={s.form}><Glass strong style={{ gap: space.md, padding: space.lg }}>
              <Input label="DNI" value={dni} onChangeText={(v) => setDni(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={8} placeholder="Sin puntos" />
              <Input label="Contraseña" value={password} onChangeText={setPassword} secureTextEntry placeholder="Tu contraseña" />
              <Primary label="Ingresar" onPress={doLogin} busy={busy} />
              <Link onPress={() => setMode('register')}>¿No tenés cuenta? Crear una</Link>
              <Link onPress={() => { setMode('code'); }} muted>Soy personal · ingresar con código</Link>
            </Glass></View>
          )}

          {mode === 'register' && (
            <View style={s.form}><Glass strong style={{ gap: space.md, padding: space.lg }}>
              <Input label="DNI" value={dni} onChangeText={(v) => setDni(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={8} />
              <Input label="Nombre y apellido" value={fullName} onChangeText={setFullName} autoCapitalize="words" />
              <Input label="Teléfono" value={phone} onChangeText={(v) => setPhone(v.replace(/\D/g, ''))} keyboardType="phone-pad" maxLength={13} placeholder="3492xxxxxx" />
              <Input label="Patente" value={plate} onChangeText={(v) => setPlate(v.toUpperCase().replace(/[^A-Z0-9]/g, ''))} autoCapitalize="characters" maxLength={7} placeholder="AB123CD" />
              <Input label="Contraseña" value={password} onChangeText={setPassword} secureTextEntry placeholder="Mínimo 6 caracteres" />
              <Primary label="Crear cuenta" onPress={doRegister} busy={busy} />
              <Link onPress={() => setMode('login')}>Ya tengo cuenta</Link>
            </Glass></View>
          )}

          {mode === 'code' && (
            <View style={s.form}><Glass strong style={{ gap: space.md, padding: space.lg }}>
              <Txt style={s.codeHelp}>Ingresá el código que te entregó el administrador para verificar autos.</Txt>
              <Input label="Código de acceso" value={code} onChangeText={(v) => setCode(v.toUpperCase().replace(/[^A-Z0-9]/g, ''))} autoCapitalize="characters" placeholder="ZEC········" />
              <Primary label="Ingresar" onPress={doCode} busy={busy} />
              <Link onPress={() => setMode('login')}>Volver</Link>
            </Glass></View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeScreen>
  );
}

function Input({ label, ...props }: React.ComponentProps<typeof TextInput> & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Txt weight="semibold" style={s.label}>{label}</Txt>
      <TextInput placeholderTextColor="#B59A4A" accessibilityLabel={label} {...props} style={s.input} autoCorrect={false} />
    </View>
  );
}
function Primary({ label, onPress, busy }: { label: string; onPress: () => void; busy: boolean }) {
  return (
    <Pressable style={({ pressed }) => [s.primary, { opacity: busy ? 0.5 : pressed ? 0.9 : 1 }]} disabled={busy} onPress={onPress}>
      <Txt weight="bold" style={s.primaryText}>{busy ? 'Cargando…' : label}</Txt>
    </Pressable>
  );
}
function Link({ children, onPress, muted }: { children: string; onPress: () => void; muted?: boolean }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} style={{ paddingVertical: 8 }}>
      <Txt weight="semibold" style={[s.link, muted && { color: '#7A6A33' }]}>{children}</Txt>
    </Pressable>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: space.lg, gap: space.lg },
  dot: { width: 11, height: 11, borderRadius: 6 },
  header: { alignItems: 'center', gap: space.sm, width: '100%', maxWidth: 440, alignSelf: 'center' },
  title: { color: colors.primary, fontSize: 26, textAlign: 'center' },
  form: { width: '100%', maxWidth: 440, alignSelf: 'center' },
  label: { color: colors.primary, fontSize: 13 },
  input: { height: 54, borderRadius: radius.md, backgroundColor: 'rgba(255,255,255,0.88)', borderWidth: 1.5, borderColor: colors.border, paddingHorizontal: 16, fontSize: 16, fontFamily: font.medium, color: colors.text },
  primary: { height: 56, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  primaryText: { color: colors.white, fontSize: 17 },
  link: { color: colors.primary, fontSize: 14, textAlign: 'center' },
  codeHelp: { color: '#6B5A1E', fontSize: 14, textAlign: 'center' },
});
