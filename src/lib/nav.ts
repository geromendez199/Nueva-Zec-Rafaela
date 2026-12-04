import { Keyboard } from 'react-native';
import { router } from 'expo-router';

/** Cierra una pantalla modal/secundaria sin quedar atrapado si no hay historial (deep link, Expo Go, recarga). */
export function closeScreen(fallback: '/inicio' | '/' = '/inicio') {
  Keyboard.dismiss();
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
