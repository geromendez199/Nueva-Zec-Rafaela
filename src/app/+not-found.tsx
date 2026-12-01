import { View, StyleSheet } from 'react-native';
import { Link, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Txt } from '@/components/ui';
import { colors, space } from '@/lib/theme';

export default function NotFound() {
  return (
    <>
      <Stack.Screen options={{ title: 'No encontrado' }} />
      <View style={s.root}>
        <Ionicons name="trail-sign-outline" size={56} color={colors.primary} />
        <Txt weight="bold" style={s.title}>Esta pantalla no existe</Txt>
        <Link href="/" style={s.link}>
          <Txt weight="semibold" style={{ color: colors.primary }}>Volver al inicio</Txt>
        </Link>
      </View>
    </>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.lg, gap: space.md, backgroundColor: colors.bg },
  title: { fontSize: 20, color: colors.text },
  link: { marginTop: space.sm },
});
