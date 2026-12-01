import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import Animated, { FadeIn } from 'react-native-reanimated';
import { ActiveSessionCard } from '@/components/ActiveSessionCard';
import { Card, Txt, PlateBadge } from '@/components/ui';
import { splitMoney, formatMoney } from '@/lib/format';
import { useActiveSession, useConfig, useProfile, useRefreshAll, useVehicles, useWallet } from '@/lib/queries';
import { colors, gradients, radius, space } from '@/lib/theme';

export default function Home() {
  const wallet = useWallet();
  const active = useActiveSession();
  const vehicles = useVehicles();
  const config = useConfig();
  const profile = useProfile();
  const refreshAll = useRefreshAll();
  const [refreshing, setRefreshing] = useState(false);

  const { int, dec } = splitMoney(wallet.data?.balance_cents ?? 0);
  const firstName = profile.data?.full_name?.split(' ')[0] ?? '';

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshAll();
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <ScrollView
        contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.top}>
          <View>
            <Txt style={s.hello}>Hola{firstName ? `, ${firstName}` : ''}</Txt>
            <Txt weight="extrabold" style={s.wordmark}>ZEC Rafaela</Txt>
          </View>
          <Pressable onPress={() => router.push('/account')} hitSlop={12} style={s.avatar} accessibilityLabel="Mi cuenta">
            <Ionicons name="person-outline" size={22} color={colors.primary} />
          </Pressable>
        </View>

        <Animated.View entering={FadeIn.duration(400)}>
          <LinearGradient colors={gradients.pass} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.pass}>
            <View style={s.passHeadRow}>
              <Txt weight="semibold" style={s.passLabel}>SALDO DISPONIBLE</Txt>
              <View style={s.passChip}>
                <View style={s.passChipDot} />
                <Txt weight="bold" style={s.passChipText}>ZEC</Txt>
              </View>
            </View>
            <View style={s.balanceRow}>
              <Txt weight="bold" style={s.currency}>$</Txt>
              <Txt weight="black" style={s.balance}>{int}</Txt>
              <Txt weight="bold" style={s.cents}>{dec}</Txt>
            </View>

            <View style={s.passFooter}>
              {vehicles.data?.[0] ? <PlateBadge plate={vehicles.data[0].plate} small /> : <View />}
              <Pressable onPress={() => router.push('/topup')} style={s.topupBtn} accessibilityLabel="Cargar saldo">
                <Ionicons name="add" size={18} color={colors.onAccent} />
                <Txt weight="bold" style={s.topupText}>Cargar saldo</Txt>
              </Pressable>
            </View>
          </LinearGradient>
        </Animated.View>

        {active.data ? (
          <ActiveSessionCard session={active.data} />
        ) : (
          <Pressable onPress={() => router.push('/parking')}>
            <Card style={s.empty}>
              <View style={s.emptyIcon}>
                <Ionicons name="car-sport" size={28} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt weight="bold" style={s.emptyTitle}>No estás estacionado</Txt>
                <Txt style={s.emptySub}>Tocá para iniciar y pagar por minuto.</Txt>
              </View>
              <Ionicons name="chevron-forward" size={22} color={colors.muted} />
            </Card>
          </Pressable>
        )}

        <Card style={s.info}>
          <View style={s.infoIcon}>
            <Ionicons name="hourglass-outline" size={20} color={colors.onAccent} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt weight="bold" style={s.infoTitle}>Pagás solo por lo que usás</Txt>
            <Txt style={s.infoSub}>
              Se cobra por cada minuto{config.data ? ` · ${formatMoney(config.data.price_per_hour_cents)}/hora` : ''}.
            </Txt>
          </View>
        </Card>

        <View style={s.rowBetween}>
          <Txt weight="extrabold" style={s.sectionTitle}>Mis vehículos</Txt>
          <Pressable onPress={() => router.push('/vehicles')} hitSlop={8}>
            <Txt weight="semibold" style={s.link}>Administrar</Txt>
          </Pressable>
        </View>
        <View style={s.plates}>
          {vehicles.data?.map((v) => <PlateBadge key={v.id} plate={v.plate} />)}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.md, paddingBottom: 120, width: '100%', maxWidth: 680, alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.lg },
  hello: { color: colors.muted, fontSize: 14 },
  wordmark: { fontSize: 24, color: colors.primary },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  pass: { borderRadius: radius.xl, padding: space.lg, marginBottom: space.md, shadowColor: colors.primaryDark, shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  passHeadRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  passLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 12, letterSpacing: 1 },
  passChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill },
  passChipDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },
  passChipText: { color: colors.white, fontSize: 12, letterSpacing: 1 },
  balanceRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: space.md, marginBottom: space.lg },
  currency: { color: colors.white, fontSize: 26, marginTop: 10, marginRight: 4 },
  balance: { color: colors.white, fontSize: 56, lineHeight: 60 },
  cents: { color: 'rgba(255,255,255,0.8)', fontSize: 22, marginTop: 8, marginLeft: 2 },
  passFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  topupBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.accent, paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.pill },
  topupText: { color: colors.onAccent, fontSize: 14 },
  empty: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  emptyIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 16, color: colors.text },
  emptySub: { fontSize: 14, color: colors.muted, marginTop: 2 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.accentSoft, borderColor: colors.accentSoft },
  infoIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  infoTitle: { fontSize: 15, color: colors.onAccent },
  infoSub: { fontSize: 13, color: '#6E5B1E', marginTop: 2 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.sm, marginTop: space.sm },
  sectionTitle: { fontSize: 17, color: colors.text },
  link: { color: colors.primary, fontSize: 14 },
  plates: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
