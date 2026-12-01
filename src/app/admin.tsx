import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, Header, Screen, Txt, PlateBadge } from '@/components/ui';
import { useAdminInfractions, useAdminUsers, useSetRole, useUpdateInfractionStatus } from '@/lib/queries';
import { formatDateTime } from '@/lib/format';
import { colors, radius, space } from '@/lib/theme';
import type { AdminUser } from '@/lib/types';

const ROLE_LABEL: Record<string, string> = { admin: 'Admin', inspector: 'Verificador', user: 'Vecino' };
const ROLE_COLOR: Record<string, string> = { admin: colors.primary, inspector: colors.teal, user: colors.muted };

export default function Admin() {
  const [tab, setTab] = useState<'infracciones' | 'usuarios'>('infracciones');
  return (
    <Screen scroll={false}>
      <Header title="Panel administrador" />
      <View style={s.tabs}>
        {(['infracciones', 'usuarios'] as const).map((t) => (
          <Pressable key={t} onPress={() => setTab(t)} style={[s.tab, tab === t && s.tabOn]}>
            <Txt weight="bold" style={[s.tabText, tab === t && s.tabTextOn]}>
              {t === 'infracciones' ? 'Infracciones' : 'Verificadores'}
            </Txt>
          </Pressable>
        ))}
      </View>
      {tab === 'infracciones' ? <Infracciones /> : <Usuarios />}
    </Screen>
  );
}

function Infracciones() {
  const infractions = useAdminInfractions();
  const update = useUpdateInfractionStatus();

  if (infractions.isLoading) return <Loader />;

  const markSent = (id: string) => update.mutate({ id, status: 'enviada' });

  return (
    <ScrollView contentContainerStyle={s.list} showsVerticalScrollIndicator={false}>
      {infractions.data?.length === 0 && <Empty icon="shield-checkmark-outline" text="No hay infracciones registradas." />}
      {infractions.data?.map((i) => (
        <Card key={i.id} style={s.item}>
          <View style={s.itemHead}>
            <PlateBadge plate={i.plate} small />
            <View style={[s.badge, i.status === 'enviada' ? s.badgeSent : i.status === 'anulada' ? s.badgeVoid : s.badgePend]}>
              <Txt weight="bold" style={s.badgeText}>{i.status.toUpperCase()}</Txt>
            </View>
          </View>
          <Txt style={s.meta}>{formatDateTime(i.created_at)}{i.box_code ? ` · box ${i.box_code}` : ''}</Txt>
          <Txt style={s.meta}>Verificó: {i.inspector_name ?? 'Inspector'}</Txt>
          {i.observations ? <Txt style={s.obs}>“{i.observations}”</Txt> : null}
          {i.had_active_session ? <Txt style={s.warn}>⚠ Tenía sesión activa al registrarse</Txt> : null}
          {i.status === 'pendiente' && (
            <View style={s.actions}>
              <Pressable style={s.actSent} onPress={() => markSent(i.id)}>
                <Ionicons name="paper-plane-outline" size={16} color={colors.white} />
                <Txt weight="bold" style={s.actSentText}>Marcar enviada a guardas</Txt>
              </Pressable>
              <Pressable style={s.actVoid} onPress={() => Alert.alert('Anular', '¿Anular esta infracción?', [{ text: 'No' }, { text: 'Sí', onPress: () => update.mutate({ id: i.id, status: 'anulada' }) }])}>
                <Ionicons name="close" size={18} color={colors.danger} />
              </Pressable>
            </View>
          )}
        </Card>
      ))}
    </ScrollView>
  );
}

function Usuarios() {
  const users = useAdminUsers();
  const setRole = useSetRole();

  if (users.isLoading) return <Loader />;

  const change = (u: AdminUser, role: 'user' | 'inspector' | 'admin') =>
    setRole.mutate({ email: u.email, role }, { onError: (e) => Alert.alert('Error', e.message) });

  return (
    <ScrollView contentContainerStyle={s.list} showsVerticalScrollIndicator={false}>
      <Txt style={s.hint}>Habilitá verificadores: tocá “Verificador” en la persona que controla los autos.</Txt>
      {users.data?.map((u) => (
        <Card key={u.id} style={s.userItem}>
          <View style={{ flex: 1 }}>
            <Txt weight="semibold" style={s.userName}>{u.full_name ?? 'Sin nombre'}</Txt>
            <Txt style={s.userEmail}>{u.email}</Txt>
          </View>
          <View style={s.roleBtns}>
            {(['user', 'inspector', 'admin'] as const).map((r) => {
              const on = u.role === r;
              return (
                <Pressable key={r} onPress={() => change(u, r)} style={[s.roleBtn, on && { backgroundColor: ROLE_COLOR[r], borderColor: ROLE_COLOR[r] }]}>
                  <Txt weight="semibold" style={[s.roleBtnText, on && { color: colors.white }]}>{ROLE_LABEL[r]}</Txt>
                </Pressable>
              );
            })}
          </View>
        </Card>
      ))}
    </ScrollView>
  );
}

const Loader = () => <View style={s.center}><ActivityIndicator color={colors.primary} /></View>;
const Empty = ({ icon, text }: { icon: any; text: string }) => (
  <View style={s.center}>
    <Ionicons name={icon} size={44} color={colors.muted} />
    <Txt style={{ color: colors.muted, marginTop: space.sm, textAlign: 'center' }}>{text}</Txt>
  </View>
);

const s = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: space.md, marginBottom: space.sm },
  tab: { flex: 1, paddingVertical: 12, borderRadius: radius.pill, backgroundColor: colors.primarySoft, alignItems: 'center' },
  tabOn: { backgroundColor: colors.primary },
  tabText: { color: colors.muted, fontSize: 14 },
  tabTextOn: { color: colors.white },
  list: { padding: space.md, paddingBottom: 60 },
  hint: { color: colors.muted, fontSize: 13, marginBottom: space.md },
  item: { gap: 6 },
  itemHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  meta: { color: colors.muted, fontSize: 13 },
  obs: { color: colors.text, fontSize: 14, fontStyle: 'italic', marginTop: 4 },
  warn: { color: colors.danger, fontSize: 12, marginTop: 4 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  badgePend: { backgroundColor: colors.accentSoft },
  badgeSent: { backgroundColor: colors.successSoft },
  badgeVoid: { backgroundColor: colors.border },
  badgeText: { fontSize: 11, color: colors.text },
  actions: { flexDirection: 'row', gap: 8, marginTop: space.sm, alignItems: 'center' },
  actSent: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, paddingVertical: 12, borderRadius: radius.pill },
  actSentText: { color: colors.white, fontSize: 14 },
  actVoid: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.dangerSoft, alignItems: 'center', justifyContent: 'center' },
  userItem: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  userName: { fontSize: 15 },
  userEmail: { color: colors.muted, fontSize: 12 },
  roleBtns: { gap: 4 },
  roleBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  roleBtnText: { fontSize: 11, color: colors.muted },
  center: { padding: space.xl, alignItems: 'center', justifyContent: 'center' },
});
