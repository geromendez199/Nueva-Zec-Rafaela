// Identidad Nueva ZEC Rafaela.
// Raíz: identidad pública de Rafaela (violeta + amarillo, tipografía Montserrat).
// Motivo propio: la pintura del número en el CORDÓN. Amarillo = pintura; violeta = marca.
export const colors = {
  primary: '#8E2E86', // violeta Rafaela
  primaryDark: '#4A1A47',
  primarySoft: '#F3E7F2',
  accent: '#F7B500', // amarillo "pintura de cordón" (texto OSCURO encima)
  accentSoft: '#FFF3CF',
  onAccent: '#2A2530',
  asphalt: '#2A2530', // asfalto cálido (near-black con tinte violeta)
  concrete: '#E8E3DE', // concreto del cordón
  concreteDark: '#CFC8C1',
  bg: '#FBF9FB',
  card: '#FFFFFF',
  text: '#241F28',
  muted: '#6B6472',
  border: '#ECE6EC',
  success: '#1B8F6A',
  successSoft: '#E4F6EF',
  danger: '#C93B45',
  dangerSoft: '#FCE9EA',
  white: '#FFFFFF',
};

export const gradients = {
  pass: ['#A6379C', '#8E2E86', '#5E2459'] as const,
  asphalt: ['#35303C', '#2A2530'] as const,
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
