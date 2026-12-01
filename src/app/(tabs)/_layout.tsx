import { Pressable, StyleSheet, View } from 'react-native';
import { Tabs, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/lib/theme';

function CenterButton() {
  return (
    <View style={s.centerWrap} pointerEvents="box-none">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Estacionar"
        onPress={() => router.push('/parking')}
        style={({ pressed }) => [s.center, pressed && { transform: [{ scale: 0.96 }] }]}
      >
        <Ionicons name="car-sport" size={30} color={colors.onAccent} />
      </Pressable>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontWeight: '700', fontSize: 11 },
        tabBarStyle: { height: 64, paddingTop: 6, borderTopColor: colors.border, backgroundColor: colors.white },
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
  centerWrap: { flex: 1, alignItems: 'center' },
  center: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -26,
    borderWidth: 5,
    borderColor: colors.bg,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});
