import { useState } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Button, Header, Screen, Txt } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { isValidPlate, normalizePlate, formatTime } from '@/lib/format';
import { colors, font, radius, space } from '@/lib/theme';

type Result = { active: boolean; box_code: string | null; started_at: string | null; auto_end_at: string | null; plate: string };

export default function Inspector() {
  const [plate, setPlate] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);

  const check = async () => {
    setError(null);
    setResult(null);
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

  return (
    <Screen>
      <Header title="Modo inspector" />
      <View style={s.body}>
        <Txt style={s.help}>Ingresá una patente para verificar si tiene estacionamiento vigente.</Txt>
        <TextInput
          value={plate}
          onChangeText={(v) => { setPlate(normalizePlate(v)); setResult(null); }}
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
            <Ionicons name={result.active ? 'checkmark-circle' : 'close-circle'} size={56} color={result.active ? colors.success : colors.danger} />
            <Txt weight="black" style={[s.resultTitle, { color: result.active ? colors.success : colors.danger }]}>
              {result.active ? 'VIGENTE' : 'SIN ESTACIONAMIENTO'}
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
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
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
});
