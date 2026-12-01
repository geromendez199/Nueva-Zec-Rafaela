import { Redirect } from 'expo-router';

// El botón central abre el modal /parking; esta ruta ocupa el lugar en la barra.
export default function EstacionarTab() {
  return <Redirect href="/inicio" />;
}
