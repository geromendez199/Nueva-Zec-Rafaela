import { Redirect } from 'expo-router';

// Deep link de retorno de Mercado Pago (Android). El saldo se actualiza solo por realtime.
export default function TopupResult() {
  return <Redirect href="/" />;
}
