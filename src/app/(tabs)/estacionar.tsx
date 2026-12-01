import { Redirect } from 'expo-router';

// El botón central abre el modal /parking; esta ruta existe sólo para ocupar el lugar en la barra.
export default function EstacionarTab() {
  return <Redirect href="/" />;
}
