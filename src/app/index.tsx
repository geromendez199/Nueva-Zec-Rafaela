import { ActivityIndicator, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { useProfile } from '@/lib/queries';
import { colors } from '@/lib/theme';

// Punto de entrada: decide a dónde va cada quien según sesión y rol.
export default function Index() {
  const { session, loading } = useAuth();
  const profile = useProfile();

  if (loading || (session && profile.isLoading)) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent }}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  if (!session) return <Redirect href="/login" />;

  const role = profile.data?.role;
  if (role === 'admin') return <Redirect href="/admin" />;
  if (role === 'inspector') return <Redirect href="/inspector" />;
  if (!profile.data?.onboarded) return <Redirect href="/onboarding" />;
  return <Redirect href="/inicio" />;
}
