import { Redirect } from 'expo-router';

// Android abre este deep link al volver de Google; la sesión la procesa auth.tsx.
export default function AuthCallback() {
  return <Redirect href="/" />;
}
