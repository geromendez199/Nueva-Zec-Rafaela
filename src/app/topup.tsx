import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import * as Haptics from 'expo-haptics';
import { Button, Txt, Field } from '@/components/ui';
import { createTopup, useConfig } from '@/lib/queries';
import { formatMoney } from '@/lib/format';
import { colors, font, radius, space } from '@/lib/theme';

const PRESETS = [100000, 200000, 500000, 1000000]; // centavos: $1.000 / $2.000 / $5.000 / $10.000

export default function Topup() {
  const config = useConfig();
  const [amount, setAmount] = useState<number>(PRESETS[1]);
  const [custom, setCustom] = useState('');
  const [loading, setLoading] = useState(false);

  const min = config.data?.min_topup_cents ?? 50000;
  const max = config.data?.max_topup_cents ?? 5000000;
  const customCents = custom ? Math.round(parseFloat(custom) * 100) : 0;
  const finalCents = custom ? customCents : amount;
  const valid = finalCents >= min && finalCents <= max;

  const pay = async () => {
    if (!valid) return Alert.alert('Monto inválido', `Cargá entre ${formatMoney(min)} y ${formatMoney(max)}.`);
    setLoading(true);
    try {
      const url = await createTopup(finalCents);
      await WebBrowser.openBrowserAsync(url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET });
      router.back(); // el saldo se acredita por webhook + realtime
    } catch (e: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('No se pudo iniciar el pago', e?.message ?? 'Probá de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <View style={s.topBar}>
        <View style={{ width: 40 }} />
        <Txt weight="bold" style={s.title}>Cargar saldo</Txt>
        <Pressable onPress={() => router.back()} hitSlop={12} style={s.close} accessibilityLabel="Cerrar">
          <Ionicons name="close" size={22} color={colors.text} />
        </Pressable>
      </View>

      <View style={s.content}>
        <Txt style={s.preview}>{formatMoney(finalCents)}</Txt>
        <Txt style={s.previewSub}>Elegí un monto o escribí el tuyo</Txt>

        <View style={s.grid}>
          {PRESETS.map((p) => {
            const sel = !custom && p === amount;
            return (
              <Pressable
                key={p}
                onPress={() => { setCustom(''); setAmount(p); Haptics.selectionAsync(); }}
                style={[s.chip, sel && s.chipSel]}
              >
                <Txt weight="bold" style={[s.chipText, sel && s.chipTextSel]}>{formatMoney(p)}</Txt>
              </Pressable>
            );
          })}
        </View>

        <Field
          label="Otro monto"
          value={custom}
          onChangeText={(v) => setCustom(v.replace(/[^\d]/g, ''))}
          keyboardType="number-pad"
          placeholder="Ej: 3000"
        />

        <View style={s.mpRow}>
          <Ionicons name="shield-checkmark-outline" size={18} color={colors.success} />
          <Txt style={s.mpText}>Pago seguro con Mercado Pago (débito, crédito o dinero en cuenta).</Txt>
        </View>
      </View>

      <View style={s.footer}>
        <Button
          label={loading ? 'Abriendo pago…' : `Pagar ${formatMoney(finalCents)}`}
          onPress={pay}
          loading={loading}
          disabled={!valid}
        />
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md, paddingVertical: space.sm },
  title: { fontSize: 20 },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  content: { flex: 1, padding: space.md },
  preview: { textAlign: 'center', fontSize: 44, color: colors.primary, fontFamily: font.black, marginTop: space.lg },
  previewSub: { textAlign: 'center', color: colors.muted, marginBottom: space.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.md },
  chip: { flexGrow: 1, flexBasis: '45%', paddingVertical: 18, borderRadius: radius.md, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.white, alignItems: 'center' },
  chipSel: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  chipText: { fontSize: 18, color: colors.text },
  chipTextSel: { color: colors.primary },
  mpRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.successSoft, padding: space.md, borderRadius: radius.md },
  mpText: { flex: 1, color: '#13664C', fontSize: 13 },
  footer: { padding: space.md, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card },
});
