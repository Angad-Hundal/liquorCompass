import Svg, { Circle, Line, Path } from 'react-native-svg';
import { useTheme } from '@/theme/useTheme';

export function CompassRose({ size = 120 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" accessibilityLabel="Compass rose">
      <Circle cx="60" cy="60" r="52" fill={colors.dial} stroke={colors.ink} strokeWidth="4" />
      <Path d="M60 15 69 54 105 60 69 66 60 105 51 66 15 60 51 54Z" fill={colors.ink} />
      <Path d="M60 15 60 105 105 60 15 60Z" fill={colors.red} />
      <Line x1="60" y1="12" x2="60" y2="108" stroke={colors.ink} strokeWidth="2" />
      <Line x1="12" y1="60" x2="108" y2="60" stroke={colors.ink} strokeWidth="2" />
      <Circle cx="60" cy="60" r="6" fill={colors.gold} stroke={colors.ink} strokeWidth="2" />
    </Svg>
  );
}
