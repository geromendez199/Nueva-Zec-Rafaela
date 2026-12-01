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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { colors, font, radius, space } from '@/lib/theme';

export function Txt({ style, weight = 'regular', ...props }: TextProps & { weight?: keyof typeof font }) {
  return <Text {...props} style={[{ fontFamily: font[weight], color: colors.text }, style]} />;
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
  return (
    <SafeAreaView style={s.screen} edges={edges}>
      {scroll ? (
        <ScrollView contentContainerStyle={[s.scrollContent, style]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={[s.flex, style]}>{children}</View>
      )}
    </SafeAreaView>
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
      <View style={s.headerBtn} />
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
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
  const bg = { primary: colors.primary, accent: colors.accent, danger: colors.danger, outline: 'transparent', ghost: 'transparent' }[variant];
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
        variant === 'outline' && { borderWidth: 1.5, borderColor: colors.primary },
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
  screen: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { padding: space.md, paddingBottom: space.xl * 2, width: '100%', maxWidth: 680, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md, paddingVertical: space.sm },
  headerBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.md, borderWidth: 1, borderColor: colors.border, marginBottom: space.md },
  btn: { height: 56, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg },
  btnLabel: { fontSize: 17 },
  fieldLabel: { fontSize: 13, color: colors.muted, marginBottom: 6 },
  input: { height: 54, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.white, paddingHorizontal: 14, fontSize: 17, color: colors.text },
  fieldError: { color: colors.danger, fontSize: 13, marginTop: 4 },
  plate: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.white, borderWidth: 2, borderColor: colors.text, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6, alignSelf: 'flex-start' },
  plateDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },
  plateText: { fontSize: 18, letterSpacing: 2, color: colors.text },
  errorText: { color: colors.danger, fontSize: 14, marginBottom: space.sm, textAlign: 'center' },
});
