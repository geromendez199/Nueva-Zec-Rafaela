import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Tabs, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, glass } from '@/lib/theme';

function CenterButton() {
  return (
    <View style={s.centerWrap} pointerEvents="box-none">
      {/* Es una pestaña del tablist de Tabs: su rol debe ser "tab" para que la barra sea válida. */}
      <Pressable
        accessibilityRole="tab"
        accessibilityLabel="Estacionar"
        onPress={() => router.push('/parking')}
        style={({ pressed }) => [s.center, pressed && { transform: [{ scale: 0.96 }] }]}
      >
        <Ionicons name="car-sport" size={30} color={colors.onAccent} />
      </Pressable>
    </View>
  );
}

// Barra flotante de vidrio: blur + borde luminoso. En pantallas anchas se centra con ancho máximo.
function GlassBar() {
  return (
    <View style={s.barClip}>
      <BlurView intensity={70} tint="light" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: glass.fill }]} />
    </View>
  );
}

export default function TabsLayout() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const side = Math.max(16, (width - 520) / 2);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontWeight: '700', fontSize: 11 },
        tabBarBackground: () => <GlassBar />,
        tabBarStyle: {
          position: 'absolute',
          left: side,
          right: side,
          bottom: Math.max(insets.bottom, 12),
          height: 64,
          paddingTop: 6,
          paddingBottom: 6,
          borderRadius: 32,
          borderTopWidth: 0,
          backgroundColor: 'transparent',
          elevation: 0,
          shadowColor: glass.shadow,
          shadowOpacity: 0.18,
          shadowRadius: 22,
          shadowOffset: { width: 0, height: 10 },
        },
      }}
    >
      <Tabs.Screen
        name="inicio"
        options={{ title: 'Inicio', tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" size={size} color={(color as string) ?? colors.muted} /> }}
      />
      <Tabs.Screen name="estacionar" options={{ title: '', tabBarButton: () => <CenterButton /> }} />
      <Tabs.Screen
        name="movimientos"
        options={{ title: 'Movimientos', tabBarIcon: ({ color, size }) => <Ionicons name="receipt-outline" size={size} color={(color as string) ?? colors.muted} /> }}
      />
    </Tabs>
  );
}

const s = StyleSheet.create({
  barClip: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 32, overflow: 'hidden', borderWidth: 1, borderColor: glass.border },
  centerWrap: { flex: 1, alignItems: 'center' },
  center: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -26,
    borderWidth: 4,
    borderColor: glass.border,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
});
