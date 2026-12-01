// Identidad Nueva ZEC Rafaela — alineada a la marca oficial del Gobierno de Rafaela:
// amarillo #FBB600, gris carbón del wordmark, y los colores del isotipo (teal, verde, rojo, azul).
// Estrategia: carbón como color de marca (superficies/CTA, alto contraste), amarillo como
// acento vivo (como el ícono de Rafaela), blanco para tarjetas. Motivo propio: el nº pintado en el cordón.
export const colors = {
  primary: '#2E2B2E', // gris carbón (wordmark Rafaela)
  primaryDark: '#1A181A',
  primarySoft: '#F0EDEA',
  accent: '#FBB600', // amarillo Rafaela (texto OSCURO encima)
  accentSoft: '#FFF3CF',
  onAccent: '#2A2520',
  asphalt: '#2A2530',
  concrete: '#E8E3DE',
  concreteDark: '#CFC8C1',
  bg: '#F8F6F2', // blanco cálido
  card: '#FFFFFF',
  text: '#2E2B2E',
  muted: '#6E6A66',
  border: '#EAE5DF',
  success: '#2E9E4B', // verde del isotipo
  successSoft: '#E6F5E9',
  danger: '#EF5342', // rojo del isotipo
  dangerSoft: '#FDEBE9',
  white: '#FFFFFF',
  // Acentos del isotipo de Rafaela
  teal: '#0E6E7E',
  blue: '#00598C',
  petalYellow: '#F4C20D',
  petalGreen: '#2E9E4B',
  petalRed: '#EF5342',
};

export const gradients = {
  pass: ['#3A3540', '#2A2530', '#1A181A'] as const, // credencial carbón
  asphalt: ['#35303C', '#2A2530'] as const,
  amber: ['#FFC62E', '#FBB600'] as const,
};

export const radius = { sm: 10, md: 16, lg: 22, xl: 28, pill: 999 };
export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };

export const font = {
  regular: 'Montserrat_400Regular',
  medium: 'Montserrat_500Medium',
  semibold: 'Montserrat_600SemiBold',
  bold: 'Montserrat_700Bold',
  extrabold: 'Montserrat_800ExtraBold',
  black: 'Montserrat_900Black',
};
