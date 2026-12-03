import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Button, Screen, Txt } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useProfile, useReportInfraction } from '@/lib/queries';
import { isValidPlate, normalizePlate, formatTime } from '@/lib/format';
import { colors, font, radius, space } from '@/lib/theme';

type Result = { active: boolean; box_code: string | null; started_at: string | null; auto_end_at: string | null; plate: string };

export default function Inspector() {
  const { signOut } = useAuth();
  const profile = useProfile();
  const [plate, setPlate] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [obs, setObs] = useState('');
  const [reported, setReported] = useState(false);
  const report = useReportInfraction();

  const reset = () => { setResult(null); setReported(false); setObs(''); setError(null); };

  const check = async () => {
    setError(null); setResult(null); setReported(false);
    if (!isValidPlate(plate)) return setError('Patente inválida');
    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('check_plate', { p_plate: normalizePlate(plate) });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      const res: Result = { plate: normalizePlate(plate), active: !!row?.active, box_code: row?.box_code ?? null, started_at: row?.started_at ?? null, auto_end_at: row?.auto_end_at ?? null };
      setResult(res);
      Haptics.notificationAsync(res.active ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
    } catch (e: any) {
      setError(e?.message ?? 'No se pudo verificar');
    } finally {
      setLoading(false);
    }
  };

  const submitInfraction = () => {
    report.mutate(
      { plate: result!.plate, boxCode: result!.box_code ?? undefined, observations: obs.trim() || undefined },
      {
        onSuccess: () => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); setReported(true); },
        onError: (e) => Alert.alert('No se pudo registrar', e.message),
      }
    );
  };

  return (
    <Screen>
      <View style={s.topBar}>
        <View>
          <Txt weight="extrabold" style={s.topTitle}>Verificación</Txt>
          {profile.data?.full_name ? <Txt style={s.topSub}>{profile.data.full_name}</Txt> : null}
        </View>
        <Pressable
          onPress={() => Alert.alert('Cerrar sesión', '¿Salir?', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Salir', style: 'destructive', onPress: signOut }])}
          hitSlop={10}
          style={s.logout}
          accessibilityLabel="Cerrar sesión"
        >
          <Ionicons name="log-out-outline" size={22} color={colors.danger} />
        </Pressable>
      </View>
      <View style={s.body}>
        <Txt style={s.help}>Ingresá una patente para verificar si tiene estacionamiento vigente.</Txt>
        <TextInput
          value={plate}
          onChangeText={(v) => { setPlate(normalizePlate(v)); reset(); }}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="AB123CD"
          placeholderTextColor={colors.concreteDark}
          style={s.plateInput}
          maxLength={7}
        />
        <Button label="Verificar" icon="search" onPress={check} loading={loading} disabled={!plate} />

        {error ? <Txt style={s.error}>{error}</Txt> : null}

        {result && (
          <View style={[s.result, result.active ? s.ok : s.no]}>
            <Ionicons name={result.active ? 'checkmark-circle' : 'alert-circle'} size={52} color={result.active ? colors.success : colors.danger} />
            <Txt weight="black" style={[s.resultTitle, { color: result.active ? colors.success : colors.danger }]}>
              {result.active ? 'ESTÁ PAGANDO' : 'NO ESTÁ PAGANDO'}
            </Txt>
            <Txt weight="bold" style={s.resultPlate}>{result.plate}</Txt>
            {result.active && (
              <Txt style={s.resultMeta}>
                Box {result.box_code} · desde {result.started_at ? formatTime(result.started_at) : '—'}
                {result.auto_end_at ? ` · corta ${formatTime(result.auto_end_at)}` : ''}
              </Txt>
            )}
          </View>
        )}

        {/* Registrar infracción cuando no paga */}
        {result && !result.active && !reported && (
          <View style={s.form}>
            <Txt weight="bold" style={s.formTitle}>Registrar infracción</Txt>
            <TextInput
              value={obs}
              onChangeText={setObs}
              placeholder="Observaciones (opcional): lugar, detalle del vehículo…"
              placeholderTextColor={colors.muted}
              style={s.obs}
              multiline
            />
            <Button label="Registrar auto sin pago" variant="danger" icon="document-text-outline" onPress={submitInfraction} loading={report.isPending} />
          </View>
        )}

        {reported && (
          <View style={s.done}>
            <Ionicons name="checkmark-done-circle" size={24} color={colors.success} />
            <Txt weight="semibold" style={{ color: colors.success, flex: 1 }}>
              Infracción registrada. Queda en el panel para enviar a los guardas municipales.
            </Txt>
          </View>
        )}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md, paddingVertical: space.sm },
  topTitle: { fontSize: 22, color: colors.text },
  topSub: { fontSize: 13, color: colors.muted },
  logout: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.dangerSoft, alignItems: 'center', justifyContent: 'center' },
  body: { padding: space.md },
  help: { color: colors.muted, marginBottom: space.lg, fontSize: 15 },
  plateInput: { fontFamily: font.extrabold, fontSize: 32, letterSpacing: 6, textAlign: 'center', borderWidth: 2, borderColor: colors.text, borderRadius: radius.md, paddingVertical: 16, color: colors.text, backgroundColor: colors.white, marginBottom: space.md },
  error: { color: colors.danger, textAlign: 'center', marginTop: space.md },
  result: { alignItems: 'center', borderRadius: radius.xl, padding: space.xl, marginTop: space.lg, borderWidth: 2 },
  ok: { backgroundColor: colors.successSoft, borderColor: colors.success },
  no: { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
  resultTitle: { fontSize: 22, marginTop: space.sm, letterSpacing: 1 },
  resultPlate: { fontSize: 20, marginTop: space.sm, letterSpacing: 2 },
  resultMeta: { color: colors.muted, marginTop: space.sm, textAlign: 'center' },
  form: { marginTop: space.md, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space.md },
  formTitle: { fontSize: 16, marginBottom: space.sm },
  obs: { minHeight: 80, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md, padding: 12, fontSize: 15, fontFamily: font.regular, color: colors.text, textAlignVertical: 'top', marginBottom: space.md },
  done: { flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: colors.successSoft, borderRadius: radius.md, padding: space.md, marginTop: space.md },
});
