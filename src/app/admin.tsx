import { useState } from 'react';
import { ActivityIndicator, Image, Linking, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { Ionicons } from '@expo/vector-icons';
import { Card, Txt, PlateBadge, SafeScreen } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import {
  useAdminInfractions, useAdminVerifiers, useCreateVerifier, useDeleteVerifier, useProfile, useRegenCode,
  useSetVerifierActive, useUpdateInfractionStatus, useUpdateVerifier,
} from '@/lib/queries';
import { formatDateTime } from '@/lib/format';
import { evidenceUrl, mapsUrl } from '@/lib/evidence';
import { colors, font, radius, space } from '@/lib/theme';

export default function Admin() {
  const { session, loading } = useAuth();
  const profile = useProfile();

  if (loading || (session && profile.isLoading)) {
    return <View style={s.center}><ActivityIndicator color={colors.primary} /></View>;
  }
  if (!session || profile.data?.role !== 'admin') return <AdminLogin signedButNotAdmin={!!session} />;
  return <AdminPanel />;
}

function AdminLogin({ signedButNotAdmin }: { signedButNotAdmin: boolean }) {
  const { signInWithEmail, signOut } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try { await signInWithEmail(email, password); }
    catch (e: any) { Alert.alert('No se pudo ingresar', e?.message ?? 'Revisá tus datos.'); }
    finally { setBusy(false); }
  };

  return (
    <SafeScreen style={s.loginRoot}>
      <View style={s.loginBox}>
        <Ionicons name="shield-half-outline" size={44} color={colors.accent} />
        <Txt weight="black" style={s.loginTitle}>Panel administrador</Txt>
        <Txt style={s.loginSub}>Nueva ZEC Rafaela</Txt>
        {signedButNotAdmin ? (
          <>
            <Txt style={s.loginErr}>Esta cuenta no tiene acceso de administrador.</Txt>
            <Pressable style={s.loginBtn} onPress={signOut}><Txt weight="bold" style={s.loginBtnText}>Cambiar de cuenta</Txt></Pressable>
          </>
        ) : (
          <>
            <TextInput value={email} onChangeText={setEmail} placeholder="Email" placeholderTextColor={colors.muted} autoCapitalize="none" keyboardType="email-address" style={s.loginInput} />
            <TextInput value={password} onChangeText={setPassword} placeholder="Contraseña" placeholderTextColor={colors.muted} secureTextEntry style={s.loginInput} />
            <Pressable style={[s.loginBtn, { opacity: busy ? 0.5 : 1 }]} disabled={busy} onPress={submit}>
              <Txt weight="bold" style={s.loginBtnText}>{busy ? 'Ingresando…' : 'Ingresar'}</Txt>
            </Pressable>
          </>
        )}
      </View>
    </SafeScreen>
  );
}

function AdminPanel() {
  const { signOut } = useAuth();
  const [tab, setTab] = useState<'infracciones' | 'verificadoras'>('infracciones');
  return (
    <SafeScreen style={s.root} edges={['top']}>
      <View style={s.head}>
        <Txt weight="extrabold" style={s.headTitle}>Panel administrador</Txt>
        <Pressable onPress={signOut} hitSlop={10} style={s.logout}><Ionicons name="log-out-outline" size={20} color={colors.danger} /></Pressable>
      </View>
      <View style={s.tabs}>
        {(['infracciones', 'verificadoras'] as const).map((t) => (
          <Pressable key={t} onPress={() => setTab(t)} style={[s.tab, tab === t && s.tabOn]}>
            <Txt weight="bold" style={[s.tabText, tab === t && s.tabTextOn]}>{t === 'infracciones' ? 'Infracciones' : 'Verificadoras'}</Txt>
          </Pressable>
        ))}
      </View>
      {tab === 'infracciones' ? <Infracciones /> : <Verificadoras />}
    </SafeScreen>
  );
}

function Infracciones() {
  const infractions = useAdminInfractions();
  const update = useUpdateInfractionStatus();
  if (infractions.isLoading) return <Loader />;
  if (infractions.isError) return <Empty icon="alert-circle-outline" text={`No pudimos cargar las infracciones. ${infractions.error.message}`} />;

  return (
    <ScrollView contentContainerStyle={s.list} showsVerticalScrollIndicator={false}>
      {infractions.data?.length === 0 && <Empty icon="shield-checkmark-outline" text="No hay infracciones registradas." />}
      {infractions.data?.map((i) => (
        <Card key={i.id} style={{ gap: 6 }}>
          <View style={s.itemHead}>
            <PlateBadge plate={i.plate} small />
            <View style={[s.badge, i.status === 'enviada' ? s.badgeSent : i.status === 'anulada' ? s.badgeVoid : s.badgePend]}>
              <Txt weight="bold" style={s.badgeText}>{i.status.toUpperCase()}</Txt>
            </View>
          </View>
          <Txt style={s.meta}>{formatDateTime(i.created_at)}{i.box_code ? ` · box ${i.box_code}` : ''}</Txt>
          <Txt style={s.meta}>Verificó: {i.inspector_name ?? '—'}</Txt>
          {i.observations ? <Txt style={s.obs}>“{i.observations}”</Txt> : null}
          {i.had_active_session ? <Txt style={s.warnText}>⚠ Tenía sesión activa al registrarse</Txt> : null}
          <Evidence photoPath={i.photo_path} lat={i.lat} lng={i.lng} />
          {i.status === 'pendiente' && (
            <View style={s.actions}>
              <Pressable style={s.actSent} onPress={() => update.mutate({ id: i.id, status: 'enviada' })}>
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

function Evidence({ photoPath, lat, lng }: { photoPath?: string | null; lat?: number | null; lng?: number | null }) {
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!photoPath && lat == null) return <Txt style={s.meta}>Sin foto ni ubicación</Txt>;
  const show = async () => {
    setBusy(true);
    const u = await evidenceUrl(photoPath!);
    setBusy(false);
    if (u) setUrl(u); else Alert.alert('Foto', 'No se pudo cargar la foto.');
  };
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap' }}>
        {photoPath ? <Txt weight="bold" style={s.link} onPress={url ? () => setUrl(null) : show}>{busy ? 'Cargando…' : url ? '📷 Ocultar foto' : '📷 Ver foto'}</Txt> : null}
        {lat != null && lng != null ? <Txt weight="bold" style={s.link} onPress={() => Linking.openURL(mapsUrl(lat, lng))}>📍 Ver en el mapa</Txt> : null}
      </View>
      {url ? <Image source={{ uri: url }} style={{ width: '100%', height: 260, borderRadius: radius.md, backgroundColor: colors.concrete }} resizeMode="contain" accessibilityLabel="Foto de la infracción" /> : null}
    </View>
  );
}

type Verifier = NonNullable<ReturnType<typeof useAdminVerifiers>['data']>[number];

function Verificadoras() {
  const list = useAdminVerifiers();
  const create = useCreateVerifier();
  const regen = useRegenCode();
  const update = useUpdateVerifier();
  const setActive = useSetVerifierActive();
  const del = useDeleteVerifier();
  const [name, setName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  const saveName = (userId: string) => {
    if (editName.trim().length < 3) return Alert.alert('Nombre', 'Ingresá el nombre de la persona.');
    update.mutate({ userId, fullName: editName.trim() }, {
      onSuccess: () => setEditingId(null),
      onError: (e) => Alert.alert('Error', e.message),
    });
  };

  const toggleActive = (v: Verifier) => {
    const enable = !!v.disabled_at;
    const who = v.full_name ?? 'esta persona';
    Alert.alert(
      enable ? 'Habilitar verificadora' : 'Deshabilitar verificadora',
      enable ? `¿Volver a habilitar a ${who}? Podrá ingresar con su mismo código.` : `${who} no podrá ingresar hasta que la habilites de nuevo.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: enable ? 'Habilitar' : 'Deshabilitar',
          onPress: () => setActive.mutate({ userId: v.id, active: enable }, { onError: (e) => Alert.alert('Error', e.message) }),
        },
      ]
    );
  };

  const remove = (v: Verifier) => {
    const who = v.full_name ?? 'esta persona';
    Alert.alert(
      'Eliminar verificadora',
      `Se borra la cuenta de ${who} y su código. Las infracciones que registró se conservan sin verificadora asignada. No se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Eliminar', style: 'destructive', onPress: () => del.mutate(v.id, { onError: (e) => Alert.alert('Error', e.message) }) },
      ]
    );
  };

  const regenerate = (v: Verifier) =>
    Alert.alert('Regenerar código', 'El código anterior dejará de funcionar. ¿Continuar?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Regenerar', onPress: () => regen.mutate(v.id, { onSuccess: (c) => Alert.alert('Nuevo código', c), onError: (e) => Alert.alert('Error', e.message) }) },
    ]);

  const copy = (code: string) => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(code).then(() => Alert.alert('Copiado', `Código ${code} copiado.`)).catch(() => {});
    } else {
      Alert.alert('Código de acceso', code);
    }
  };

  const add = () => {
    if (name.trim().length < 3) return Alert.alert('Nombre', 'Ingresá el nombre de la persona.');
    create.mutate(name.trim(), {
      onSuccess: (code) => { setName(''); Alert.alert('Verificadora creada', `Código: ${code}\n\nEntregáselo para que ingrese a la app.`); },
      onError: (e) => Alert.alert('Error', e.message),
    });
  };

  if (list.isLoading) return <Loader />;
  if (list.isError) return <Empty icon="alert-circle-outline" text={`No pudimos cargar las verificadoras. ${list.error.message}`} />;

  return (
    <ScrollView contentContainerStyle={s.list} showsVerticalScrollIndicator={false}>
      <Card style={{ gap: space.sm }}>
        <Txt weight="bold" style={{ fontSize: 16 }}>Habilitar persona verificadora</Txt>
        <Txt style={s.meta}>Se genera un código de acceso. La persona ingresa a la app con ese código.</Txt>
        <TextInput value={name} onChangeText={setName} placeholder="Nombre y apellido" placeholderTextColor={colors.muted} style={s.input} autoCapitalize="words" />
        <Pressable style={[s.addBtn, { opacity: create.isPending ? 0.5 : 1 }]} disabled={create.isPending} onPress={add}>
          <Ionicons name="add" size={18} color={colors.white} />
          <Txt weight="bold" style={{ color: colors.white }}>Crear y generar código</Txt>
        </Pressable>
      </Card>

      {list.data?.map((v) => {
        const editing = editingId === v.id;
        const active = !v.disabled_at;
        return (
          <Card key={v.id} style={{ gap: space.sm }}>
            <View style={s.vItem}>
              <View style={{ flex: 1 }}>
                <View style={s.itemHead}>
                  <Txt weight="semibold" style={{ fontSize: 15, flexShrink: 1 }}>{v.full_name ?? 'Sin nombre'}</Txt>
                  <View style={[s.badge, active ? s.badgeSent : s.badgeVoid]}>
                    <Txt weight="semibold" style={s.badgeText}>{active ? 'Activa' : 'Deshabilitada'}</Txt>
                  </View>
                </View>
                <Pressable onPress={() => v.access_code && copy(v.access_code)}>
                  <Txt weight="bold" style={s.code}>{v.access_code ?? '—'}</Txt>
                </Pressable>
              </View>
              <Pressable style={s.regen} onPress={() => regenerate(v)} accessibilityLabel="Regenerar código">
                <Ionicons name="refresh" size={18} color={colors.primary} />
              </Pressable>
            </View>

            {editing ? (
              <View style={{ gap: space.sm }}>
                <TextInput value={editName} onChangeText={setEditName} placeholder="Nombre y apellido" placeholderTextColor={colors.muted} style={s.input} autoCapitalize="words" />
                <View style={s.actions}>
                  <Pressable style={[s.actSent, { opacity: update.isPending ? 0.5 : 1 }]} disabled={update.isPending} onPress={() => saveName(v.id)}>
                    <Txt weight="bold" style={s.actSentText}>Guardar</Txt>
                  </Pressable>
                  <Pressable style={s.regen} onPress={() => setEditingId(null)} accessibilityLabel="Cancelar edición">
                    <Ionicons name="close" size={18} color={colors.primary} />
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={s.actions}>
                <Pressable style={s.regen} onPress={() => { setEditingId(v.id); setEditName(v.full_name ?? ''); }} accessibilityLabel="Editar nombre">
                  <Ionicons name="pencil-outline" size={18} color={colors.primary} />
                </Pressable>
                <Pressable style={s.regen} onPress={() => toggleActive(v)} accessibilityLabel={active ? 'Deshabilitar' : 'Habilitar'}>
                  <Ionicons name={active ? 'ban-outline' : 'checkmark-circle-outline'} size={18} color={colors.primary} />
                </Pressable>
                <View style={{ flex: 1 }} />
                <Pressable style={[s.regen, { backgroundColor: colors.dangerSoft }]} onPress={() => remove(v)} accessibilityLabel="Eliminar verificadora">
                  <Ionicons name="trash-outline" size={18} color={colors.danger} />
                </Pressable>
              </View>
            )}
          </Card>
        );
      })}
    </ScrollView>
  );
}

const Loader = () => <View style={s.center}><ActivityIndicator color={colors.primary} /></View>;
const Empty = ({ icon, text }: { icon: any; text: string }) => (
  <View style={s.center}><Ionicons name={icon} size={44} color={colors.muted} /><Txt style={{ color: colors.muted, marginTop: space.sm, textAlign: 'center' }}>{text}</Txt></View>
);

const s = StyleSheet.create({
  root: { flex: 1 },
  loginRoot: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.lg },
  loginBox: { width: '100%', maxWidth: 380, backgroundColor: colors.card, borderRadius: radius.xl, padding: space.xl, alignItems: 'center', gap: space.sm },
  loginTitle: { fontSize: 22, color: colors.text, marginTop: space.sm },
  loginSub: { color: colors.muted, marginBottom: space.md },
  loginErr: { color: colors.danger, textAlign: 'center', marginVertical: space.sm },
  loginInput: { width: '100%', height: 52, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, paddingHorizontal: 14, fontSize: 16, fontFamily: font.medium, color: colors.text },
  loginBtn: { width: '100%', height: 52, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: space.sm },
  loginBtnText: { color: colors.white, fontSize: 16 },
  head: { width: '100%', maxWidth: 760, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md, paddingTop: space.md },
  headTitle: { fontSize: 22, color: colors.text },
  logout: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.dangerSoft, alignItems: 'center', justifyContent: 'center' },
  link: { color: colors.primary, textDecorationLine: 'underline', fontSize: 14 },
  tabs: { width: '100%', maxWidth: 760, alignSelf: 'center', flexDirection: 'row', gap: 8, padding: space.md },
  tab: { flex: 1, paddingVertical: 12, borderRadius: radius.pill, backgroundColor: colors.primarySoft, alignItems: 'center' },
  tabOn: { backgroundColor: colors.primary },
  tabText: { color: colors.muted, fontSize: 14 },
  tabTextOn: { color: colors.white },
  list: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: space.md, paddingBottom: 60 },
  itemHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  meta: { color: colors.muted, fontSize: 13 },
  obs: { color: colors.text, fontSize: 14, fontStyle: 'italic', marginTop: 4 },
  warnText: { color: colors.danger, fontSize: 12, marginTop: 4 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  badgePend: { backgroundColor: colors.accentSoft },
  badgeSent: { backgroundColor: colors.successSoft },
  badgeVoid: { backgroundColor: colors.border },
  badgeText: { fontSize: 11, color: colors.text },
  actions: { flexDirection: 'row', gap: 8, marginTop: space.sm, alignItems: 'center' },
  actSent: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, paddingVertical: 12, borderRadius: radius.pill },
  actSentText: { color: colors.white, fontSize: 14 },
  actVoid: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.dangerSoft, alignItems: 'center', justifyContent: 'center' },
  input: { height: 52, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, paddingHorizontal: 14, fontSize: 16, fontFamily: font.medium, color: colors.text, backgroundColor: colors.white },
  addBtn: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', height: 50, borderRadius: radius.pill, backgroundColor: colors.primary },
  vItem: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  code: { fontSize: 16, color: colors.accent, letterSpacing: 1, fontFamily: font.bold, marginTop: 2 },
  regen: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, minHeight: 240, padding: space.xl, alignItems: 'center', justifyContent: 'center' },
});
