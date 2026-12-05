import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { CurbPaint } from '@/components/CurbPaint';
import { closeScreen } from '@/lib/nav';
import { Button, Txt, PlateBadge, SafeScreen } from '@/components/ui';
import { useActiveSession, useConfig, useStartParking, useVehicles, useWallet } from '@/lib/queries';
import { formatMoney } from '@/lib/format';
import { colors, radius, space } from '@/lib/theme';

const BOX_LEN = 4;

export default function Parking() {
  const vehicles = useVehicles();
  const wallet = useWallet();
  const config = useConfig();
  const active = useActiveSession();
  const start = useStartParking();

  const [box, setBox] = useState('');
  const [vehicleId, setVehicleId] = useState<string | null>(null);
  const [autoEnd, setAutoEnd] = useState(false);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const selectedVehicle = vehicles.data?.find((v) => v.id === vehicleId) ?? vehicles.data?.[0];
  const minBalance = config.data?.min_balance_to_start_cents ?? 0;
  const lowBalance = (wallet.data?.balance_cents ?? 0) < minBalance;
  const autoEndMin = config.data?.auto_end_minutes ?? 60;

  const canStart = box.length > 0 && !!selectedVehicle && !lowBalance && !active.data;

  const onChange = (v: string) => {
    const digits = v.replace(/\D/g, '').slice(0, BOX_LEN);
    if (digits.length !== box.length) Haptics.selectionAsync();
    setBox(digits);
  };

  const confirm = () => {
    if (active.data) return Alert.alert('Ya estás estacionado', 'Finalizá el estacionamiento activo antes de iniciar otro.');
    if (!selectedVehicle) return Alert.alert('Agregá un vehículo', 'Necesitás al menos una patente cargada.');
    start.mutate(
      { vehicleId: selectedVehicle.id, boxCode: box, autoEnd },
      {
        onSuccess: () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          closeScreen();
        },
        onError: (e) => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          Alert.alert('No se pudo estacionar', e.message);
        },
      }
    );
  };

  return (
    <SafeScreen style={s.root} edges={['top', 'bottom']}>
      <View style={s.topBar}>
        <View style={{ width: 44 }} />
        <Txt weight="bold" style={s.title}>Estacionar</Txt>
        <Pressable onPress={() => closeScreen()} hitSlop={20} style={s.close} accessibilityRole="button" accessibilityLabel="Cerrar">
          <Ionicons name="close" size={22} color={colors.text} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {/* Héroe: el cordón pintado en vivo */}
        <CurbPaint value={box} />
        <Txt style={s.hint}>Mirá el número pintado en el cordón de tu lugar</Txt>

        {/* Entrada del box */}
        <Pressable onPress={() => inputRef.current?.focus()} style={s.cells} accessibilityRole="group" accessibilityLabel="Número de box">
          {Array.from({ length: BOX_LEN }).map((_, i) => {
            const char = box[i];
            const isCursor = i === box.length;
            return (
              <View key={i} style={[s.cell, (char || isCursor) && s.cellActive]}>
                <Txt weight="extrabold" style={s.cellText}>{char ?? ''}</Txt>
              </View>
            );
          })}
        </Pressable>
        <TextInput
          ref={inputRef}
          value={box}
          onChangeText={onChange}
          keyboardType="number-pad"
          autoFocus
          maxLength={BOX_LEN}
          accessibilityLabel="Número de box"
          style={s.hiddenInput}
          caretHidden
        />

        {/* Vehículo */}
        <Txt weight="semibold" style={s.sectionLabel}>Vehículo</Txt>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.vehicles}>
          {vehicles.data?.map((v) => {
            const sel = v.id === (selectedVehicle?.id ?? '');
            return (
              <Pressable key={v.id} onPress={() => { setVehicleId(v.id); Haptics.selectionAsync(); }} style={[s.vChip, sel && s.vChipSel]}>
                <PlateBadge plate={v.plate} small />
              </Pressable>
            );
          })}
          <Pressable onPress={() => router.push('/vehicles')} style={s.vAdd}>
            <Ionicons name="add" size={20} color={colors.primary} />
            <Txt weight="semibold" style={{ color: colors.primary, fontSize: 13 }}>Agregar</Txt>
          </Pressable>
        </ScrollView>

        {/* Fin automático */}
        <Pressable
          onPress={() => { setAutoEnd((a) => !a); Haptics.selectionAsync(); }}
          style={[s.autoRow, autoEnd && s.autoRowOn]}
        >
          <View style={[s.check, autoEnd && s.checkOn]}>
            {autoEnd && <Ionicons name="checkmark" size={16} color={colors.white} />}
          </View>
          <View style={{ flex: 1 }}>
            <Txt weight="semibold" style={s.autoTitle}>Fin automático</Txt>
            <Txt style={s.autoSub}>
              Cortamos solos a los {autoEndMin >= 60 ? `${autoEndMin / 60} h` : `${autoEndMin} min`}. Si no, cortás vos.
            </Txt>
          </View>
          <Ionicons name="timer-outline" size={22} color={autoEnd ? colors.primary : colors.muted} />
        </Pressable>

        {lowBalance && (
          <Animated.View entering={FadeInDown} style={s.warn}>
            <Ionicons name="wallet-outline" size={18} color={colors.danger} />
            <Txt style={s.warnText}>
              Saldo insuficiente (mínimo {formatMoney(minBalance)}). Cargá saldo para estacionar.
            </Txt>
          </Animated.View>
        )}
      </ScrollView>

      <View style={s.footer}>
        {lowBalance ? (
          <Button label="Cargar saldo" icon="add-circle-outline" onPress={() => router.replace('/topup')} />
        ) : (
          <Button label={box ? `Estacionar en box ${box}` : 'Ingresá el número de box'} onPress={confirm} loading={start.isPending} disabled={!canStart} />
        )}
        <Pressable onPress={() => closeScreen()} style={s.cancel} accessibilityRole="button" accessibilityLabel="Cancelar">
          <Txt weight="semibold" style={s.cancelText}>Cancelar</Txt>
        </Pressable>
      </View>
    </SafeScreen>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md, paddingVertical: space.sm },
  title: { fontSize: 20 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  content: { padding: space.md, paddingBottom: space.lg },
  hint: { textAlign: 'center', color: colors.muted, fontSize: 14, marginTop: space.sm, marginBottom: space.lg },
  cells: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  cell: { width: 62, height: 74, borderRadius: radius.md, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  cellActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  cellText: { fontSize: 32, color: colors.text },
  hiddenInput: { position: 'absolute', opacity: 0, height: 1, width: 1 },
  sectionLabel: { fontSize: 14, color: colors.muted, marginTop: space.xl, marginBottom: space.sm },
  vehicles: { gap: 10, paddingVertical: 4, paddingRight: space.md },
  vChip: { padding: 4, borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent' },
  vChipSel: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  vAdd: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 2, borderColor: colors.border, borderStyle: 'dashed' },
  autoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: space.md, borderRadius: radius.lg, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.white, marginTop: space.lg },
  autoRowOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  check: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: colors.concreteDark, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  autoTitle: { fontSize: 16, color: colors.text },
  autoSub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  warn: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.dangerSoft, padding: space.md, borderRadius: radius.md, marginTop: space.md },
  warnText: { flex: 1, color: colors.danger, fontSize: 13 },
  cancel: { alignItems: 'center', justifyContent: 'center', minHeight: 44, marginTop: space.xs },
  cancelText: { color: colors.muted, fontSize: 15 },
  footer: { padding: space.md, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card },
});
