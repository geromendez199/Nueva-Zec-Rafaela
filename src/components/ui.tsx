import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type ViewStyle,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { backdrop, colors, font, glass, radius, space } from '@/lib/theme';

export function Txt({ style, weight = 'regular', ...props }: TextProps & { weight?: keyof typeof font }) {
  return <Text {...props} style={[{ fontFamily: font[weight], color: colors.text }, style]} />;
}

/** Fondo a pantalla completa: se pinta detrás de todo, así no quedan espacios en blanco en ningún tamaño. */
export function Backdrop() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={backdrop.base} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {backdrop.blobs.map((b, i) => (
        <View
          key={i}
          style={{ position: 'absolute', width: b.size, height: b.size, borderRadius: b.size / 2, backgroundColor: b.color, opacity: b.opacity,
            top: (b as any).top, bottom: (b as any).bottom, left: (b as any).left, right: (b as any).right }}
        />
      ))}
      {/* Difumina las manchas: queda una luz suave en vez de círculos duros. */}
      <BlurView intensity={60} tint="light" style={StyleSheet.absoluteFill} />
    </View>
  );
}

/** Reemplazo directo de SafeAreaView que pinta el fondo Liquid Glass. */
export function SafeScreen({ children, style, edges = ['top'] }: { children: ReactNode; style?: StyleProp<ViewStyle>; edges?: ('top' | 'bottom' | 'left' | 'right')[] }) {
  return (
    <View style={s.flex}>
      <Backdrop />
      <SafeAreaView style={[s.flex, style]} edges={edges}>{children}</SafeAreaView>
    </View>
  );
}

export function Screen({
  children,
  scroll = true,
  style,
  edges = ['top'],
}: {
  children: ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
}) {
  // En pantallas anchas (tablet / web) el contenido crece y respira más; el fondo siempre cubre todo.
  const { width } = useWindowDimensions();
  const pad = width >= 900 ? space.xl : width >= 600 ? space.lg : space.md;
  return (
    <SafeScreen edges={edges}>
      {scroll ? (
        <ScrollView contentContainerStyle={[s.scrollContent, { padding: pad, paddingBottom: space.xl * 2 }, style]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={[s.flex, style]}>{children}</View>
      )}
    </SafeScreen>
  );
}

export function Header({ title, onClose, closeIcon = 'chevron-back' }: { title: string; onClose?: () => void; closeIcon?: 'chevron-back' | 'close' }) {
  return (
    <View style={s.header}>
      <Pressable
        onPress={onClose ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
        hitSlop={12}
        style={s.headerBtn}
        accessibilityLabel="Volver"
      >
        <Ionicons name={closeIcon} size={24} color={colors.text} />
      </Pressable>
      <Txt weight="bold" style={s.headerTitle}>{title}</Txt>
      <View style={s.headerSpacer} />
    </View>
  );
}

/** Panel de vidrio: blur real (iOS/web), relleno translúcido, brillo especular y borde luminoso. */
export function Glass({ children, style, strong, radiusSize = radius.lg }: { children: ReactNode; style?: StyleProp<ViewStyle>; strong?: boolean; radiusSize?: number }) {
  // Los márgenes van afuera (junto a la sombra); el resto del estilo, al contenido.
  const { margin, marginTop, marginBottom, marginHorizontal, marginVertical, marginLeft, marginRight, ...inner } = (StyleSheet.flatten(style) ?? {}) as ViewStyle;
  const outer = { margin, marginTop, marginBottom: marginBottom ?? (margin === undefined && marginVertical === undefined ? space.md : undefined), marginHorizontal, marginVertical, marginLeft, marginRight };
  return (
    <View style={[s.glassShadow, { borderRadius: radiusSize }, outer]}>
      <View style={[s.glassClip, { borderRadius: radiusSize }]}>
        <BlurView intensity={glass.intensity} tint="light" style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: strong ? glass.fillStrong : glass.fill }]} />
        <LinearGradient colors={['rgba(255,255,255,0.55)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 0.7, y: 0.7 }} style={StyleSheet.absoluteFill} pointerEvents="none" />
        <View style={[{ padding: space.md }, inner]}>{children}</View>
      </View>
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <Glass style={style}>{children}</Glass>;
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'accent' | 'outline' | 'danger' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, variant = 'primary', loading, disabled, icon, style }: ButtonProps) {
  const bg = { primary: colors.primary, accent: colors.accent, danger: colors.danger, outline: glass.fillStrong, ghost: 'transparent' }[variant];
  const fg = variant === 'outline' ? colors.primary : variant === 'ghost' ? colors.muted : variant === 'accent' ? colors.onAccent : colors.white;
  const off = disabled || loading;
  const handle = () => {
    if (off) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };
  return (
    <Pressable
      onPress={handle}
      disabled={off}
      accessibilityRole="button"
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, opacity: off ? 0.45 : pressed ? 0.9 : 1, transform: [{ scale: pressed && !off ? 0.985 : 1 }] },
        variant === 'outline' && { borderWidth: 1.5, borderColor: glass.border },
        variant !== 'ghost' && variant !== 'outline' && s.btnShadow,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={20} color={fg} style={{ marginRight: 8 }} />}
          <Txt weight="bold" style={[s.btnLabel, { color: fg }]}>{label}</Txt>
        </>
      )}
    </Pressable>
  );
}

export function Field({ label, error, ...props }: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={{ marginBottom: space.md }}>
      <Txt weight="semibold" style={s.fieldLabel}>{label}</Txt>
      <TextInput
        placeholderTextColor={colors.muted}
        accessibilityLabel={label}
        {...props}
        style={[s.input, { fontFamily: font.medium }, error ? { borderColor: colors.danger } : null, props.style]}
      />
      {error ? <Txt style={s.fieldError}>{error}</Txt> : null}
    </View>
  );
}

export function PlateBadge({ plate, small }: { plate: string; small?: boolean }) {
  return (
    <View style={[s.plate, small && { paddingHorizontal: 10, paddingVertical: 4 }]}>
      <View style={s.plateDot} />
      <Txt weight="extrabold" style={[s.plateText, small && { fontSize: 14 }]}>{plate}</Txt>
    </View>
  );
}

export function ErrorText({ children }: { children?: string | null }) {
  if (!children) return null;
  return <Txt style={s.errorText}>{children}</Txt>;
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  scrollContent: { padding: space.md, paddingBottom: space.xl * 2, width: '100%', maxWidth: 680, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md, paddingVertical: space.sm },
  headerBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: glass.fill, borderWidth: 1, borderColor: glass.border },
  headerSpacer: { width: 40, height: 40 },
  headerTitle: { fontSize: 18 },
  glassShadow: { shadowColor: glass.shadow, shadowOpacity: 0.14, shadowRadius: 24, shadowOffset: { width: 0, height: 10 } },
  glassClip: { overflow: 'hidden', borderWidth: 1, borderColor: glass.border },
  btnShadow: { shadowColor: '#000', shadowOpacity: 0.22, shadowRadius: 14, shadowOffset: { width: 0, height: 8 } },
  btn: { height: 56, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg },
  btnLabel: { fontSize: 17 },
  fieldLabel: { fontSize: 13, color: colors.muted, marginBottom: 6 },
  input: { height: 54, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, backgroundColor: 'rgba(255,255,255,0.88)', paddingHorizontal: 14, fontSize: 17, color: colors.text },
  fieldError: { color: colors.danger, fontSize: 13, marginTop: 4 },
  plate: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.white, borderWidth: 2, borderColor: colors.text, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6, alignSelf: 'flex-start' },
  plateDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },
  plateText: { fontSize: 18, letterSpacing: 2, color: colors.text },
  errorText: { color: colors.danger, fontSize: 14, marginBottom: space.sm, textAlign: 'center' },
});
