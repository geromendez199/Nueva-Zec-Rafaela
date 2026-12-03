import { useEffect, useState } from 'react';
import { Switch, View, StyleSheet } from 'react-native';
import { Alert } from '@/lib/alert';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Button, Txt, PlateBadge } from '@/components/ui';
import { colors, gradients, radius, space } from '@/lib/theme';
import { costCents, elapsedMinutes, formatDuration, formatMoney, formatTime } from '@/lib/format';
import { useConfig, useSetAutoEnd, useStopParking } from '@/lib/queries';
import type { ParkingSession } from '@/lib/types';

/** Reloj para el cronómetro. Arranca en null y se fija en un efecto (render puro). */
function useNow(startedAtIso: string, intervalMs = 1000) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now ?? new Date(startedAtIso).getTime();
}

export function ActiveSessionCard({ session }: { session: ParkingSession }) {
  const now = useNow(session.started_at);
  const stop = useStopParking();
  const setAutoEnd = useSetAutoEnd();
  const config = useConfig();

  const seconds = (now - new Date(session.started_at).getTime()) / 1000;
  const accrued = costCents(elapsedMinutes(session.started_at, now), session.price_per_hour_cents);
  const autoEndMin = config.data?.auto_end_minutes ?? 60;
  const remaining = session.auto_end_at ? (new Date(session.auto_end_at).getTime() - now) / 1000 : null;

  const confirmStop = () =>
    Alert.alert('Finalizar estacionamiento', `Se te cobrarán aproximadamente ${formatMoney(accrued)}.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Finalizar',
        style: 'destructive',
        onPress: () =>
          stop.mutate(session.id, {
            onSuccess: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
            onError: (e) => Alert.alert('No se pudo finalizar', e.message),
          }),
      },
    ]);

  return (
    <View style={s.wrap}>
      <LinearGradient colors={gradients.asphalt} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.top}>
        <View style={s.row}>
          <View style={s.liveWrap}>
            <View style={s.liveDot} />
            <Txt weight="bold" style={s.live}>ESTACIONADO</Txt>
          </View>
          <View style={s.boxTag}>
            <Txt weight="bold" style={s.boxTagText}>BOX {session.box_code}</Txt>
          </View>
        </View>
        <Txt weight="black" style={s.timer}>{formatDuration(seconds)}</Txt>
        <View style={s.metaRow}>
          <PlateBadge plate={session.plate} small />
          <Txt weight="semibold" style={s.accrued}>{formatMoney(accrued)}</Txt>
        </View>
        <Txt style={s.since}>Desde las {formatTime(session.started_at)}</Txt>
      </LinearGradient>

      {/* perforación de ticket */}
      <View style={s.notchRow}>
        <View style={[s.notch, { left: -8 }]} />
        <View style={s.dashed} />
        <View style={[s.notch, { right: -8 }]} />
      </View>

      <View style={s.bottom}>
        <View style={s.autoRow}>
          <View style={{ flex: 1 }}>
            <Txt weight="semibold" style={s.autoTitle}>Fin automático en {autoEndMin >= 60 ? `${autoEndMin / 60} h` : `${autoEndMin} min`}</Txt>
            <Txt style={s.autoSub}>
              {remaining !== null ? `Corta ${formatTime(session.auto_end_at!)} · ${formatDuration(remaining)}` : 'Desactivado · cortás vos'}
            </Txt>
          </View>
          <Switch
            value={session.auto_end_at !== null}
            onValueChange={(enabled) => setAutoEnd.mutate({ sessionId: session.id, enabled }, { onError: (e) => Alert.alert('Error', e.message) })}
            trackColor={{ true: colors.success, false: colors.concreteDark }}
          />
        </View>
        <Button label="Finalizar estacionamiento" variant="danger" onPress={confirmStop} loading={stop.isPending} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { borderRadius: radius.xl, backgroundColor: colors.card, marginBottom: space.md, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  top: { padding: space.lg, paddingBottom: space.md },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  liveWrap: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  liveDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.accent },
  live: { color: colors.accent, fontSize: 12, letterSpacing: 1.5 },
  boxTag: { backgroundColor: 'rgba(255,255,255,0.14)', paddingHorizontal: 12, paddingVertical: 5, borderRadius: radius.pill },
  boxTagText: { color: colors.white, fontSize: 12, letterSpacing: 1 },
  timer: { color: colors.white, fontSize: 54, marginTop: space.sm, fontVariant: ['tabular-nums'] },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.sm },
  accrued: { color: colors.accent, fontSize: 20 },
  since: { color: 'rgba(255,255,255,0.6)', fontSize: 13, marginTop: 6 },
  notchRow: { flexDirection: 'row', alignItems: 'center', height: 16, backgroundColor: colors.asphalt },
  notch: { position: 'absolute', width: 16, height: 16, borderRadius: 8, backgroundColor: colors.bg },
  dashed: { flex: 1, marginHorizontal: 10, borderBottomWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.25)' },
  bottom: { padding: space.md },
  autoRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: radius.md, padding: 14, marginBottom: space.md },
  autoTitle: { color: colors.text, fontSize: 15 },
  autoSub: { color: colors.muted, fontSize: 13, marginTop: 2 },
});
