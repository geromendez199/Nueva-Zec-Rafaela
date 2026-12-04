import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { Alert } from '@/lib/alert';
import * as Haptics from 'expo-haptics';
import { Button, Card, ErrorText, Field, Header, Screen, Txt } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useProfile, useUpdateProfile } from '@/lib/queries';
import { closeScreen } from '@/lib/nav';
import { space } from '@/lib/theme';

export default function EditProfile() {
  const { session } = useAuth();
  const profile = useProfile();
  const update = useUpdateProfile();
  const [name, setName] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwBusy, setPwBusy] = useState(false);

  const nameValue = name ?? profile.data?.full_name ?? '';
  const phoneValue = phone ?? profile.data?.phone ?? '';
  const dirty = nameValue.trim() !== (profile.data?.full_name ?? '') || phoneValue !== (profile.data?.phone ?? '');

  const save = async () => {
    setError(null);
    if (nameValue.trim().length < 3) return setError('Ingresá tu nombre y apellido.');
    if (!/^\d{8,13}$/.test(phoneValue)) return setError('Ingresá un teléfono válido (sólo números).');
    try {
      await update.mutateAsync({ full_name: nameValue.trim(), phone: phoneValue });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Alert.alert('Listo', 'Tus datos se actualizaron.', [{ text: 'OK', onPress: () => closeScreen() }]);
    } catch (e: any) {
      setError(e?.message ?? 'No se pudieron guardar los cambios.');
    }
  };

  const changePassword = async () => {
    setPwError(null);
    if (pw.length < 6) return setPwError('Mínimo 6 caracteres.');
    if (pw !== pw2) return setPwError('Las contraseñas no coinciden.');
    setPwBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setPwBusy(false);
    if (error) return setPwError(error.message);
    setPw(''); setPw2('');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    Alert.alert('Listo', 'Tu contraseña se actualizó.');
  };

  return (
    <Screen>
      <Header title="Editar mis datos" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.body}>
        <Card>
          <Field label="Nombre y apellido" value={nameValue} onChangeText={setName} autoCapitalize="words" />
          <Field label="Teléfono" value={phoneValue} onChangeText={(v) => setPhone(v.replace(/\D/g, ''))} keyboardType="phone-pad" maxLength={13} />
          <View style={{ marginBottom: space.md }}>
            <Txt weight="semibold" style={s.label}>DNI (no se puede modificar)</Txt>
            <Txt style={s.readonly}>{profile.data?.dni ?? '—'}</Txt>
          </View>
          <ErrorText>{error}</ErrorText>
          <Button label="Guardar cambios" onPress={save} loading={update.isPending} disabled={!dirty} />
        </Card>

        {session?.user.email?.endsWith('@ciudadano.zec') ? (
          <Card style={{ marginTop: space.md }}>
            <Txt weight="bold" style={s.section}>Cambiar contraseña</Txt>
            <Field label="Nueva contraseña" value={pw} onChangeText={setPw} secureTextEntry placeholder="Mínimo 6 caracteres" />
            <Field label="Repetir contraseña" value={pw2} onChangeText={setPw2} secureTextEntry />
            <ErrorText>{pwError}</ErrorText>
            <Button label="Actualizar contraseña" variant="outline" onPress={changePassword} loading={pwBusy} disabled={!pw} />
          </Card>
        ) : null}
      </KeyboardAvoidingView>
    </Screen>
  );
}

const s = StyleSheet.create({
  body: { padding: space.md },
  label: { fontSize: 14, marginBottom: 4 },
  readonly: { fontSize: 16, opacity: 0.7 },
  section: { fontSize: 16, marginBottom: space.sm },
});
