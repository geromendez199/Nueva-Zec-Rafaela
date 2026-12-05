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
  card: 'rgba(255,255,255,0.62)', // vidrio esmerilado: se ve el fondo a través
  text: '#2E2B2E',
  muted: '#6E6A66',
  border: 'rgba(60,48,36,0.10)',
  success: '#2E9E4B', // verde del isotipo
  successSoft: '#E6F5E9',
  danger: '#EF5342', // rojo del isotipo
  dangerText: '#B42318', // rojo para TEXTO sobre fondos claros (contraste ≥ 4.5:1 sobre dangerSoft)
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

// Liquid Glass: paneles translúcidos con blur, borde luminoso y brillo especular sobre un fondo vivo.
export const glass = {
  fill: 'rgba(255,255,255,0.50)',
  fillStrong: 'rgba(255,255,255,0.72)',
  border: 'rgba(255,255,255,0.85)',
  shadow: '#2A2038',
  intensity: 55,
};

// Fondo a pantalla completa (sin huecos en blanco): degradado cálido + manchas del isotipo.
export const backdrop = {
  base: ['#FFF3D1', '#F1F5F4', '#DCE9F7'] as const,
  blobs: [
    { color: '#FBB600', size: 360, top: -120, left: -110, opacity: 0.6 },
    { color: '#0E6E7E', size: 320, top: 260, right: -140, opacity: 0.34 },
    { color: '#EF5342', size: 280, bottom: -90, left: -60, opacity: 0.3 },
  ],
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
