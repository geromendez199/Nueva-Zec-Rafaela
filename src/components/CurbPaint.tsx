import { useEffect } from 'react';
import { View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop, Text as SvgText, Ellipse } from 'react-native-svg';
import Animated, { useAnimatedProps, useSharedValue, withTiming, Easing } from 'react-native-reanimated';
import { colors, font } from '@/lib/theme';

const AnimatedG = Animated.createAnimatedComponent(G);

/**
 * El cordón de Rafaela con el número de box pintado a mano.
 * El número que el usuario escribe se "pinta" en vivo sobre el concreto.
 * Motivo de identidad propio de la app (en Rafaela el box se pinta en el cordón).
 */
export function CurbPaint({ value, width = 320 }: { value: string; width?: number }) {
  const h = width * 0.66;
  const painted = value.length > 0;

  // Animación: la pintura "aparece" cuando cambia el número.
  const paint = useSharedValue(0);
  useEffect(() => {
    paint.value = 0;
    paint.value = withTiming(painted ? 1 : 0, { duration: 420, easing: Easing.out(Easing.cubic) });
  }, [value, painted, paint]);

  const animatedProps = useAnimatedProps(() => ({ opacity: 0.25 + paint.value * 0.75 }));

  const shown = (value || '0000').padStart(4, '0').slice(-4);

  return (
    <View style={{ width, height: h, alignSelf: 'center' }}>
      <Svg width={width} height={h} viewBox="0 0 320 212">
        <Defs>
          <LinearGradient id="asphalt" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#3A3442" />
            <Stop offset="1" stopColor="#2A2530" />
          </LinearGradient>
          <LinearGradient id="curbTop" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#F2EDE8" />
            <Stop offset="1" stopColor="#E3DCD5" />
          </LinearGradient>
          <LinearGradient id="curbFace" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#D8D0C8" />
            <Stop offset="1" stopColor="#C2B9B0" />
          </LinearGradient>
        </Defs>

        {/* Asfalto */}
        <Rect x="0" y="118" width="320" height="94" fill="url(#asphalt)" />
        {/* línea de carril tenue */}
        <Rect x="18" y="196" width="46" height="6" rx="3" fill="#4A4350" />
        <Rect x="150" y="196" width="46" height="6" rx="3" fill="#4A4350" />
        <Rect x="282" y="196" width="40" height="6" rx="3" fill="#4A4350" />

        {/* Cara del cordón */}
        <Path d="M0 118 L320 118 L320 150 L0 150 Z" fill="url(#curbFace)" />
        {/* Tapa del cordón (perspectiva leve) */}
        <Path d="M0 96 L320 96 L320 118 L0 118 Z" fill="url(#curbTop)" />
        {/* Vereda */}
        <Rect x="0" y="0" width="320" height="96" fill="#EFEBE6" />
        {/* juntas de baldosa */}
        <Rect x="80" y="0" width="2" height="96" fill="#E2DCD5" />
        <Rect x="162" y="0" width="2" height="96" fill="#E2DCD5" />
        <Rect x="244" y="0" width="2" height="96" fill="#E2DCD5" />

        {/* Marco pintado a mano (trazo irregular) */}
        <AnimatedG animatedProps={animatedProps}>
          <Path
            d="M46 30 C44 22 52 18 60 19 L262 17 C271 16 276 23 274 31 L276 70 C277 79 269 84 261 83 L59 85 C50 86 44 80 45 71 Z"
            fill="none"
            stroke={colors.accent}
            strokeWidth={5}
            strokeLinecap="round"
          />
          {/* Número pintado */}
          <SvgText
            x="160"
            y="68"
            fontSize="52"
            fontFamily={font.black}
            fontWeight="900"
            fill={painted ? colors.accent : '#C9B98F'}
            textAnchor="middle"
            letterSpacing="4"
          >
            {shown}
          </SvgText>
          {/* gotita de pintura */}
          <Ellipse cx="236" cy="92" rx="3.4" ry="6.5" fill={colors.accent} opacity={0.9} />
          <Ellipse cx="236" cy="100" rx="2" ry="2" fill={colors.accent} opacity={0.7} />
        </AnimatedG>
      </Svg>
    </View>
  );
}
