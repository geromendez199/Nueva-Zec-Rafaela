import { Alert as RNAlert, Platform, type AlertButton } from 'react-native';

/**
 * Reemplazo de Alert con la misma firma. En react-native-web `Alert.alert` es una función vacía
 * (ni avisos ni confirmaciones), así que en web se usan los diálogos del navegador.
 */
export const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[]) {
    if (Platform.OS !== 'web') return RNAlert.alert(title, message, buttons);

    const text = message ? `${title}\n\n${message}` : title;
    const actions = buttons ?? [];
    if (actions.length < 2) {
      window.alert(text);
      actions[0]?.onPress?.();
      return;
    }
    // Confirmación: aceptar ejecuta la acción principal (la última que no es "cancelar").
    const cancel = actions.find((b) => b.style === 'cancel');
    const primary = actions.filter((b) => b !== cancel).pop();
    if (window.confirm(text)) primary?.onPress?.();
    else cancel?.onPress?.();
  },
};
