import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Card, Txt } from '@/components/ui';
import { formatDateTime, formatMoney } from '@/lib/format';
import { useRefreshAll, useTransactions } from '@/lib/queries';
import { colors, radius, space } from '@/lib/theme';

export default function Movimientos() {
  const txs = useTransactions();
  const refresh = useRefreshAll();

  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <Txt weight="extrabold" style={s.title}>Movimientos</Txt>
      <FlatList
        data={txs.data ?? []}
        keyExtractor={(t) => t.id}
        contentContainerStyle={{ padding: space.md, paddingBottom: 120, width: '100%', maxWidth: 680, alignSelf: 'center' }}
        refreshControl={<RefreshControl refreshing={txs.isRefetching} onRefresh={() => { void refresh(); }} tintColor={colors.primary} />}
        ListEmptyComponent={
          !txs.isLoading ? (
            <View style={s.emptyWrap}>
              <View style={s.emptyIcon}>
                <Ionicons name="receipt-outline" size={28} color={colors.primary} />
              </View>
              <Txt weight="bold" style={s.emptyTitle}>Sin movimientos todavía</Txt>
              <Txt style={s.empty}>Acá vas a ver tus cargas de saldo y estacionamientos.</Txt>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => {
          const credit = item.amount_cents >= 0;
          return (
            <Card style={s.item}>
              <View style={[s.icon, { backgroundColor: credit ? colors.successSoft : colors.primarySoft }]}>
                <Ionicons name={credit ? 'arrow-down' : 'car-outline'} size={20} color={credit ? colors.success : colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt weight="semibold" style={s.desc}>{item.description ?? (credit ? 'Carga de saldo' : 'Estacionamiento')}</Txt>
                <Txt style={s.date}>{formatDateTime(item.created_at)}</Txt>
              </View>
              <Txt weight="extrabold" style={[s.amount, { color: credit ? colors.success : colors.text }]}>
                {formatMoney(item.amount_cents, { sign: true })}
              </Txt>
            </Card>
          );
        }}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  title: { fontSize: 26, color: colors.text, paddingHorizontal: space.md, paddingTop: space.md },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: space.sm, padding: 14 },
  icon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  desc: { fontSize: 15, color: colors.text },
  date: { fontSize: 12, color: colors.muted, marginTop: 2 },
  amount: { fontSize: 16 },
  emptyWrap: { alignItems: 'center', marginTop: space.xl * 2, gap: space.sm },
  emptyIcon: { width: 64, height: 64, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: space.sm },
  emptyTitle: { fontSize: 17, color: colors.text },
  empty: { textAlign: 'center', color: colors.muted, maxWidth: 260 },
});
