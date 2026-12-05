import { useEffect, useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Button, Card, PlateBadge, Screen, Txt } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { getCoords, mapsUrl, takeEvidencePhoto, uploadEvidence, type Coords } from '@/lib/evidence';
import { useCancelInfraction, useMyInfractions, useProfile, useReportInfraction, type MyInfraction } from '@/lib/queries';
import { isValidPlate, normalizePlate, formatTime, formatDateTime } from '@/lib/format';
import { colors, font, radius, space } from '@/lib/theme';

type Tab = 'plate' | 'box' | 'mine';
type PlateRes = {
  plate: string; active: boolean; box_code: string | null; started_at: string | null; auto_end_at: string | null;
  last_ended_at: string | null; last_end_reason: string | null; recent_infractions: number; last_infraction_at: string | null;
};
type BoxRes = { box_code: string; zone: string | null; exists_box: boolean; occupied: boolean; plate: string | null; started_at: string | null; auto_end_at: string | null };

const END_LABEL: Record<string, string> = { manual: 'finalizó', auto_timer: 'cortó por tiempo', no_balance: 'cortó sin saldo', max_time: 'cortó por tiempo máximo' };
const ago = (iso: string) => Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
const first = <T,>(d: unknown): T | undefined => (Array.isArray(d) ? d[0] : d) as T | undefined;

export default function Inspector() {
  const { signOut } = useAuth();
  const profile = useProfile();
  const mine = useMyInfractions();
  const [tab, setTab] = useState<Tab>('plate');
  const today = (mine.data ?? []).filter((i) => i.status !== 'anulada' && new Date(i.created_at).toDateString() === new Date().toDateString()).length;

  return (
    <Screen>
      <View style={s.topBar}>
        <View style={{ flex: 1 }}>
          <Txt weight="extrabold" style={s.topTitle}>Verificación</Txt>
          <Txt style={s.topSub}>{profile.data?.full_name ?? 'Personal de control'} · hoy {today} infracción{today === 1 ? '' : 'es'}</Txt>
        </View>
        {/* Cierre de sesión directo: sin diálogo que pueda fallar según la plataforma. */}
        <Pressable onPress={() => { signOut(); }} hitSlop={10} style={s.logout} accessibilityRole="button" accessibilityLabel="Cerrar sesión">
          <Ionicons name="log-out-outline" size={20} color={colors.danger} />
          <Txt weight="bold" style={s.logoutText}>Salir</Txt>
        </Pressable>
      </View>

      <View style={s.tabs} accessibilityRole="tablist">
        {([['plate', 'Patente', 'car-outline'], ['box', 'Box', 'grid-outline'], ['mine', 'Mis infracciones', 'document-text-outline']] as const).map(([k, label, icon]) => (
          <Pressable key={k} onPress={() => setTab(k)} style={[s.tab, tab === k && s.tabOn]} accessibilityRole="tab">
            <Ionicons name={icon} size={16} color={tab === k ? colors.white : colors.text} />
            <Txt weight="bold" style={[s.tabText, tab === k && { color: colors.white }]} numberOfLines={1}>{label}</Txt>
          </Pressable>
        ))}
      </View>

      {tab === 'plate' && <PlateCheck />}
      {tab === 'box' && <BoxCheck onPlate={() => setTab('plate')} />}
      {tab === 'mine' && <Mine list={mine.data} loading={mine.isLoading} error={mine.isError ? (mine.error as Error).message : null} />}
    </Screen>
  );
}

function PlateCheck() {
  const [plate, setPlate] = useState('');
  const [loading, setLoading] = useState(false);
  const [res, setRes] = useState<PlateRes | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [obs, setObs] = useState('');
  const [box, setBox] = useState('');
  const [reported, setReported] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [photo, setPhoto] = useState<string | null>(null);
  const [coords, setCoords] = useState<Coords | null>(null);
  const [locating, setLocating] = useState(false);
  const [sending, setSending] = useState(false);
  const { session } = useAuth();
  const report = useReportInfraction();

  const run = async (raw: string) => {
    const p = normalizePlate(raw);
    setError(null); setRes(null); setReported(false); setObs(''); setPhoto(null); setCoords(null);
    if (!isValidPlate(p)) return setError('Patente inválida');
    setPlate(p); setLoading(true);
    try {
      const { data, error } = await supabase.rpc('check_plate', { p_plate: p });
      if (error) throw error;
      const row = first<PlateRes>(data);
      if (!row) throw new Error('Sin respuesta');
      setRes({ ...row, plate: p });
      setBox(row.box_code ?? '');
      if (!row.active && row.recent_infractions === 0) locate();
      setRecent((r) => [p, ...r.filter((x) => x !== p)].slice(0, 6));
      Haptics.notificationAsync(row.active ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(() => {});
    } catch (e: any) {
      setError(e?.message ?? 'No se pudo verificar');
    } finally {
      setLoading(false);
    }
  };

  const locate = async () => {
    setLocating(true);
    setCoords(await getCoords());
    setLocating(false);
  };

  const addPhoto = async () => {
    try {
      const uri = await takeEvidencePhoto();
      if (uri) setPhoto(uri);
    } catch (e: any) {
      Alert.alert('Foto', e?.message ?? 'No se pudo abrir la cámara');
    }
  };

  const submit = async () => {
    setSending(true);
    try {
      const photoPath = photo && session ? await uploadEvidence(photo, session.user.id) : undefined;
      const pos = coords ?? (await getCoords());
      await report.mutateAsync({ plate: res!.plate, boxCode: box.trim() || undefined, observations: obs.trim() || undefined, lat: pos?.lat, lng: pos?.lng, photoPath });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setReported(true);
    } catch (e: any) {
      Alert.alert('No se pudo registrar', e?.message ?? 'Intentá de nuevo');
    } finally {
      setSending(false);
    }
  };

  const canFine = !!res && !res.active && !reported && res.recent_infractions === 0;

  return (
    <View style={s.body}>
      <Txt style={s.help}>Ingresá una patente para ver si tiene estacionamiento vigente.</Txt>
      <TextInput
        value={plate}
        onChangeText={(v) => { setPlate(normalizePlate(v)); setRes(null); setReported(false); setError(null); }}
        onSubmitEditing={() => run(plate)}
        autoCapitalize="characters" autoCorrect={false} placeholder="AB123CD" placeholderTextColor={colors.concreteDark}
        style={s.plateInput} returnKeyType="search" accessibilityLabel="Patente"
      />
      <Button label="Verificar" icon="search" onPress={() => run(plate)} loading={loading} disabled={!plate} />
      {recent.length > 0 && (
        <View style={s.chips}>
          {recent.map((r) => (
            <Pressable key={r} onPress={() => run(r)} style={s.chip}><Txt weight="bold" style={s.chipText}>{r}</Txt></Pressable>
          ))}
        </View>
      )}
      {error ? <Txt style={s.error}>{error}</Txt> : null}

      {res && (
        <View style={[s.result, res.active ? s.ok : s.no]}>
          <Ionicons name={res.active ? 'checkmark-circle' : 'alert-circle'} size={52} color={res.active ? colors.success : colors.danger} />
          <Txt weight="black" style={[s.resultTitle, { color: res.active ? colors.success : colors.danger }]}>{res.active ? 'ESTÁ PAGANDO' : 'NO ESTÁ PAGANDO'}</Txt>
          <PlateBadge plate={res.plate} />
          {res.active ? (
            <Txt style={s.resultMeta}>Box {res.box_code} · desde {res.started_at ? formatTime(res.started_at) : '—'}{res.auto_end_at ? ` · corta ${formatTime(res.auto_end_at)}` : ''}</Txt>
          ) : res.last_ended_at ? (
            <Txt style={s.resultMeta}>Su estacionamiento {END_LABEL[res.last_end_reason ?? ''] ?? 'finalizó'} hace {ago(res.last_ended_at)} min. Evaluá antes de multar.</Txt>
          ) : null}
        </View>
      )}

      {res && !res.active && res.recent_infractions > 0 && !reported && (
        <View style={s.warn}>
          <Ionicons name="alert-circle-outline" size={22} color={colors.danger} />
          <Txt weight="semibold" style={{ color: colors.text, flex: 1 }}>
            Ya tiene {res.recent_infractions} infracción{res.recent_infractions === 1 ? '' : 'es'} en las últimas 24 h{res.last_infraction_at ? ` (última hace ${ago(res.last_infraction_at)} min)` : ''}. Se bloquea cargar otra durante 60 min.
          </Txt>
        </View>
      )}

      {canFine && (
        <Card style={{ marginTop: space.md }}>
          <Txt weight="bold" style={s.formTitle}>Registrar infracción</Txt>
          <TextInput value={box} onChangeText={(v) => setBox(v.replace(/\D/g, '').slice(0, 4))} placeholder="Box (opcional)" placeholderTextColor={colors.muted} style={s.boxInput} keyboardType="number-pad" accessibilityLabel="Box" />
          <TextInput value={obs} onChangeText={setObs} placeholder="Observaciones (opcional): lugar, detalle del vehículo…" placeholderTextColor={colors.muted} style={s.obs} multiline maxLength={500} accessibilityLabel="Observaciones" />
          <View style={s.evRow}>
            <Pressable onPress={addPhoto} style={s.evBtn} accessibilityRole="button" accessibilityLabel="Sacar foto de evidencia">
              <Ionicons name="camera-outline" size={20} color={colors.text} />
              <Txt weight="bold" style={s.evText}>{photo ? 'Cambiar foto' : 'Sacar foto'}</Txt>
            </Pressable>
            <Pressable onPress={locate} style={s.evBtn} accessibilityRole="button" accessibilityLabel="Actualizar ubicación">
              <Ionicons name={coords ? 'location' : 'location-outline'} size={20} color={coords ? colors.success : colors.text} />
              <Txt weight="bold" style={s.evText}>{locating ? 'Ubicando…' : coords ? 'Ubicación lista' : 'Sin ubicación'}</Txt>
            </Pressable>
          </View>
          {photo ? <Image source={{ uri: photo }} style={s.preview} accessibilityLabel="Vista previa de la foto" /> : null}
          <Button label="Registrar auto sin pago" variant="danger" icon="document-text-outline" onPress={submit} loading={sending} />
        </Card>
      )}

      {reported && (
        <View style={s.done}>
          <Ionicons name="checkmark-done-circle" size={24} color={colors.success} />
          <Txt weight="semibold" style={{ color: colors.success, flex: 1 }}>Infracción registrada. Si te equivocaste, anulala en “Mis infracciones” dentro de 15 minutos.</Txt>
        </View>
      )}
    </View>
  );
}

function BoxCheck({ onPlate }: { onPlate: () => void }) {
  const [box, setBox] = useState('');
  const [res, setRes] = useState<BoxRes | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setError(null); setRes(null); setLoading(true);
    try {
      const { data, error } = await supabase.rpc('check_box', { p_box: box });
      if (error) throw error;
      setRes(first<BoxRes>(data) ?? null);
    } catch (e: any) {
      setError(e?.message ?? 'No se pudo consultar');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={s.body}>
      <Txt style={s.help}>Ingresá el número de box para ver qué patente lo ocupa.</Txt>
      <TextInput value={box} onChangeText={(v) => { setBox(v.replace(/\D/g, '').slice(0, 4)); setRes(null); }} onSubmitEditing={run} placeholder="0001" placeholderTextColor={colors.concreteDark} style={s.plateInput} keyboardType="number-pad" maxLength={4} accessibilityLabel="Número de box" />
      <Button label="Consultar box" icon="search" onPress={run} loading={loading} disabled={!box} />
      {error ? <Txt style={s.error}>{error}</Txt> : null}
      {res && !res.exists_box && <View style={[s.result, s.no]}><Ionicons name="help-circle" size={44} color={colors.danger} /><Txt weight="black" style={[s.resultTitle, { color: colors.danger }]}>EL BOX NO EXISTE</Txt></View>}
      {res && res.exists_box && !res.occupied && <View style={[s.result, s.no]}><Ionicons name="remove-circle" size={44} color={colors.muted} /><Txt weight="black" style={[s.resultTitle, { color: colors.text }]}>BOX {res.box_code} LIBRE</Txt><Txt style={s.resultMeta}>Nadie está pagando este box{res.zone ? ` · ${res.zone}` : ''}.</Txt></View>}
      {res && res.occupied && res.plate && (
        <View style={[s.result, s.ok]}>
          <Ionicons name="checkmark-circle" size={44} color={colors.success} />
          <Txt weight="black" style={[s.resultTitle, { color: colors.success }]}>BOX {res.box_code} OCUPADO</Txt>
          <PlateBadge plate={res.plate} />
          <Txt style={s.resultMeta}>Desde {res.started_at ? formatTime(res.started_at) : '—'}{res.auto_end_at ? ` · corta ${formatTime(res.auto_end_at)}` : ''}</Txt>
          <Txt style={[s.resultMeta, { textDecorationLine: 'underline' }]} onPress={onPlate}>Verificar otras patentes</Txt>
        </View>
      )}
    </View>
  );
}

const STATUS: Record<MyInfraction['status'], { label: string; bg: string }> = {
  pendiente: { label: 'PENDIENTE', bg: '#B45309' },
  enviada: { label: 'ENVIADA', bg: colors.success },
  anulada: { label: 'ANULADA', bg: colors.muted },
};

function Mine({ list, loading, error }: { list?: MyInfraction[]; loading: boolean; error: string | null }) {
  const cancel = useCancelInfraction();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  if (loading) return <Txt style={s.help}>Cargando…</Txt>;
  if (error) return <Txt style={s.error}>No pudimos cargar tus infracciones. {error}</Txt>;
  const counts = { pendiente: 0, enviada: 0, anulada: 0 };
  (list ?? []).forEach((i) => { counts[i.status]++; });
  const canCancel = (i: MyInfraction) => i.status === 'pendiente' && now - new Date(i.created_at).getTime() < 15 * 60000;
  const askCancel = (i: MyInfraction) =>
    Alert.alert('Anular infracción', `¿Anular la infracción de ${i.plate}?`, [
      { text: 'No', style: 'cancel' },
      { text: 'Anular', style: 'destructive', onPress: () => cancel.mutate(i.id, { onError: (e) => Alert.alert('No se pudo anular', e.message) }) },
    ]);

  return (
    <View style={s.body}>
      <View style={s.stats}>
        {(['pendiente', 'enviada', 'anulada'] as const).map((k) => (
          <Card key={k} style={s.stat}><Txt weight="black" style={s.statNum}>{counts[k]}</Txt><Txt style={s.statLabel}>{k === 'pendiente' ? 'Pendientes' : k === 'enviada' ? 'Enviadas' : 'Anuladas'}</Txt></Card>
        ))}
      </View>
      {(list ?? []).length === 0 && <Txt style={s.help}>Todavía no registraste infracciones.</Txt>}
      {(list ?? []).map((i) => (
        <Card key={i.id} style={{ gap: 6, marginBottom: space.sm }}>
          <View style={s.rowBetween}>
            <PlateBadge plate={i.plate} small />
            <View style={[s.badge, { backgroundColor: STATUS[i.status].bg }]}><Txt weight="bold" style={s.badgeText}>{STATUS[i.status].label}</Txt></View>
          </View>
          <Txt style={s.resultMeta}>{formatDateTime(i.created_at)}{i.box_code ? ` · box ${i.box_code}` : ''}</Txt>
          {i.observations ? <Txt style={{ color: colors.text }}>{i.observations}</Txt> : null}
          <View style={s.evRow}>
            {i.photo_path ? <Txt style={s.resultMeta}>📷 con foto</Txt> : null}
            {i.lat != null && i.lng != null ? <Txt style={[s.resultMeta, { textDecorationLine: 'underline' }]} onPress={() => Linking.openURL(mapsUrl(i.lat!, i.lng!))}>📍 ver en el mapa</Txt> : null}
          </View>
          {canCancel(i) && <Button label="Anular (error mío)" variant="outline" icon="close-circle-outline" onPress={() => askCancel(i)} loading={cancel.isPending && cancel.variables === i.id} />}
        </Card>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: space.sm },
  topTitle: { fontSize: 22, color: colors.text },
  topSub: { fontSize: 13, color: colors.muted },
  logout: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: colors.dangerSoft },
  logoutText: { color: colors.dangerText, fontSize: 14 },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: space.sm },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11, paddingHorizontal: 6, borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  tabOn: { backgroundColor: colors.primary },
  tabText: { fontSize: 13, color: colors.text },
  body: { paddingTop: space.sm },
  help: { color: colors.muted, marginBottom: space.lg, fontSize: 15 },
  plateInput: { fontFamily: font.extrabold, fontSize: 32, letterSpacing: 6, textAlign: 'center', borderWidth: 2, borderColor: colors.text, borderRadius: radius.md, paddingVertical: 16, color: colors.text, backgroundColor: colors.white, marginBottom: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: space.md },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  chipText: { fontSize: 13, letterSpacing: 1, color: colors.text },
  error: { color: colors.danger, textAlign: 'center', marginTop: space.md },
  result: { alignItems: 'center', borderRadius: radius.xl, padding: space.xl, marginTop: space.lg, borderWidth: 2, gap: 6 },
  ok: { backgroundColor: colors.successSoft, borderColor: colors.success },
  no: { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
  resultTitle: { fontSize: 22, marginTop: space.sm, letterSpacing: 1 },
  resultMeta: { color: colors.muted, textAlign: 'center', fontSize: 14 },
  warn: { flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: colors.dangerSoft, borderRadius: radius.md, padding: space.md, marginTop: space.md },
  formTitle: { fontSize: 16, marginBottom: space.sm },
  boxInput: { borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md, padding: 12, fontSize: 16, fontFamily: font.regular, color: colors.text, backgroundColor: colors.white, marginBottom: space.sm },
  obs: { minHeight: 80, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md, padding: 12, fontSize: 15, fontFamily: font.regular, color: colors.text, backgroundColor: colors.white, textAlignVertical: 'top', marginBottom: space.md },
  done: { flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: colors.successSoft, borderRadius: radius.md, padding: space.md, marginTop: space.md },
  stats: { flexDirection: 'row', gap: 8, marginBottom: space.md },
  stat: { flex: 1, alignItems: 'center', paddingVertical: space.sm },
  statNum: { fontSize: 24, color: colors.text },
  statLabel: { fontSize: 12, color: colors.muted },
  evRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: space.sm },
  evBtn: { flex: 1, minWidth: 130, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: radius.md, backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.border },
  evText: { fontSize: 13, color: colors.text },
  preview: { width: '100%', height: 180, borderRadius: radius.md, marginBottom: space.md, backgroundColor: colors.concrete },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  badgeText: { color: colors.white, fontSize: 11 },
});
