import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown, FadeOut, Layout } from 'react-native-reanimated';
import { Button, Card, ErrorText, Field, Header, PlateBadge, Screen, Txt } from '@/components/ui';
import { isValidPlate, normalizePlate } from '@/lib/format';
import { useAddVehicle, useDeleteVehicle, useVehicles } from '@/lib/queries';
import { colors, radius, space } from '@/lib/theme';

export default function Vehicles() {
  const vehicles = useVehicles();
  const add = useAddVehicle();
  const del = useDeleteVehicle();
  const [plate, setPlate] = useState('');
  const [alias, setAlias] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    if (!isValidPlate(plate)) return setError('Patente inválida (ej: AB123CD o ABC123)');
    try {
      await add.mutateAsync({ plate: normalizePlate(plate), alias: alias.trim() });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setPlate('');
      setAlias('');
    } catch (e: any) {
      setError(e?.message ?? 'No se pudo agregar');
    }
  };

  const remove = (id: string, p: string) =>
    Alert.alert('Eliminar vehículo', `¿Quitar la patente ${p}?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => del.mutate(id) },
    ]);

  return (
    <Screen scroll={false}>
      <Header title="Mis vehículos" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={s.body}>
          <Card>
            <Txt weight="bold" style={s.cardTitle}>Agregar vehículo</Txt>
            <Field label="Patente" value={plate} onChangeText={(v) => setPlate(normalizePlate(v))} autoCapitalize="characters" autoCorrect={false} placeholder="AB123CD" />
            <Field label="Alias (opcional)" value={alias} onChangeText={setAlias} placeholder="Ej: Auto de casa" maxLength={24} />
            <ErrorText>{error}</ErrorText>
            <Button label="Agregar" icon="add" onPress={submit} loading={add.isPending} />
          </Card>

          <Txt weight="semibold" style={s.listLabel}>Cargados</Txt>
          {vehicles.data?.length === 0 && (
            <Txt style={s.empty}>Todavía no cargaste vehículos.</Txt>
          )}
          {vehicles.data?.map((v) => (
            <Animated.View key={v.id} entering={FadeInDown} exiting={FadeOut} layout={Layout} style={s.item}>
              <View style={{ gap: 4 }}>
                <PlateBadge plate={v.plate} small />
                {v.alias ? <Txt style={s.alias}>{v.alias}</Txt> : null}
              </View>
              <Pressable onPress={() => remove(v.id, v.plate)} hitSlop={10} style={s.trash} accessibilityLabel={`Eliminar ${v.plate}`}>
                <Ionicons name="trash-outline" size={20} color={colors.danger} />
              </Pressable>
            </Animated.View>
          ))}
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const s = StyleSheet.create({
  body: { flex: 1, padding: space.md },
  cardTitle: { fontSize: 16, marginBottom: space.md },
  listLabel: { fontSize: 14, color: colors.muted, marginBottom: space.sm, marginTop: space.sm },
  empty: { color: colors.muted, textAlign: 'center', marginTop: space.lg },
  item: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: space.md, marginBottom: space.sm },
  alias: { color: colors.muted, fontSize: 13 },
  trash: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.dangerSoft, alignItems: 'center', justifyContent: 'center' },
});
