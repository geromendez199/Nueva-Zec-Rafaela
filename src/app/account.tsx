import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Card, Header, Screen, Txt } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useProfile } from '@/lib/queries';
import { colors, space } from '@/lib/theme';

type Row = { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; danger?: boolean };

export default function Account() {
  const { signOut, session } = useAuth();
  const profile = useProfile();

  const rows: Row[] = [
    { icon: 'person-outline', label: 'Editar mis datos', onPress: () => router.push('/edit-profile') },
    { icon: 'car-outline', label: 'Mis vehículos', onPress: () => router.push('/vehicles') },
    { icon: 'receipt-outline', label: 'Movimientos', onPress: () => router.push('/movimientos') },
    { icon: 'help-circle-outline', label: 'Ayuda y contacto', onPress: () => Linking.openURL('https://www.rafaela.gob.ar') },
  ];

  const confirmSignOut = () =>
    Alert.alert('Cerrar sesión', '¿Querés salir de tu cuenta?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Salir', style: 'destructive', onPress: signOut },
    ]);

  return (
    <Screen>
      <Header title="Mi cuenta" />
      <View style={s.body}>
        <Card style={s.profile}>
          <View style={s.avatar}>
            <Txt weight="black" style={s.avatarText}>
              {(profile.data?.full_name ?? '?').trim().charAt(0).toUpperCase()}
            </Txt>
          </View>
          <View style={{ flex: 1 }}>
            <Txt weight="bold" style={s.name}>{profile.data?.full_name ?? 'Vecino/a'}</Txt>
            <Txt style={s.email}>{session?.user.email ?? ''}</Txt>
            {profile.data?.dni ? <Txt style={s.email}>DNI {profile.data.dni}</Txt> : null}
          </View>
          <Pressable onPress={() => router.push('/edit-profile')} hitSlop={12} style={s.editBtn} accessibilityRole="button" accessibilityLabel="Editar mis datos">
            <Ionicons name="create-outline" size={20} color={colors.primary} />
          </Pressable>
        </Card>

        <Card style={{ padding: 0, overflow: 'hidden' }}>
          {rows.map((r, i) => (
            <Pressable key={r.label} onPress={r.onPress} style={[s.row, i < rows.length - 1 && s.rowBorder]}>
              <Ionicons name={r.icon} size={22} color={colors.primary} />
              <Txt weight="medium" style={s.rowLabel}>{r.label}</Txt>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          ))}
        </Card>

        <Pressable onPress={confirmSignOut} style={s.signOut}>
          <Ionicons name="log-out-outline" size={20} color={colors.danger} />
          <Txt weight="semibold" style={s.signOutText}>Cerrar sesión</Txt>
        </Pressable>

        <Txt style={s.version}>Nueva ZEC Rafaela · v1.0.0</Txt>
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  body: { padding: space.md },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.white, fontSize: 24 },
  name: { fontSize: 18 },
  email: { color: colors.muted, fontSize: 13, marginTop: 1 },
  editBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: space.md },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  rowLabel: { flex: 1, fontSize: 16, color: colors.text },
  signOut: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: space.md, marginTop: space.sm },
  signOutText: { color: colors.danger, fontSize: 16 },
  version: { textAlign: 'center', color: colors.muted, fontSize: 12, marginTop: space.md },
});
