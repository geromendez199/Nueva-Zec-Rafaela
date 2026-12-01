import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { Button, ErrorText, Field, Header, Screen, Txt } from '@/components/ui';
import { isValidPlate, normalizePlate } from '@/lib/format';
import { useAddVehicle, useProfile, useUpdateProfile } from '@/lib/queries';
import { useAuth } from '@/lib/auth';
import { colors, space } from '@/lib/theme';

export default function Onboarding() {
  const profile = useProfile();
  const { signOut } = useAuth();
  const update = useUpdateProfile();
  const addVehicle = useAddVehicle();

  const [name, setName] = useState(profile.data?.full_name ?? '');
  const [dni, setDni] = useState('');
  const [phone, setPhone] = useState('');
  const [plate, setPlate] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    if (name.trim().length < 3) return setError('Ingresá tu nombre completo');
    if (!/^\d{7,8}$/.test(dni)) return setError('El DNI debe tener 7 u 8 números');
    if (!/^\d{8,13}$/.test(phone)) return setError('Ingresá un teléfono válido (sólo números)');
    if (!isValidPlate(plate)) return setError('La patente no es válida (ej: AB123CD o ABC123)');
    try {
      await addVehicle.mutateAsync({ plate: normalizePlate(plate) });
      await update.mutateAsync({ full_name: name.trim(), dni, phone, onboarded: true });
    } catch (e: any) {
      setError(e?.message ?? 'No pudimos guardar tus datos');
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Header title="Completá tus datos" closeIcon="close" onClose={signOut} />
        <View style={{ padding: space.md }}>
          <Txt style={{ color: colors.muted, fontSize: 15, marginBottom: space.lg, lineHeight: 22 }}>
            Los necesitamos para asociar tus estacionamientos a tu vehículo.
          </Txt>
          <Field label="Nombre y apellido" value={name} onChangeText={setName} autoCapitalize="words" textContentType="name" />
          <Field label="DNI" value={dni} onChangeText={(v) => setDni(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={8} />
          <Field label="Teléfono" value={phone} onChangeText={(v) => setPhone(v.replace(/\D/g, ''))} keyboardType="phone-pad" placeholder="3492xxxxxx" maxLength={13} />
          <Field label="Patente de tu vehículo" value={plate} onChangeText={(v) => setPlate(normalizePlate(v))} autoCapitalize="characters" autoCorrect={false} placeholder="AB123CD" />
          <ErrorText>{error}</ErrorText>
          <Button label="Continuar" onPress={submit} loading={update.isPending || addVehicle.isPending} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
