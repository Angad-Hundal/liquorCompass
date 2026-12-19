import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { StyleSheet } from 'react-native';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';
import { FONT_FAMILY } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

interface Props {
  size: number;
  headingUnwrapped: SharedValue<number>;
  dimmed?: boolean;
}

const TICKS = [0, 45, 90, 135, 180, 225, 270, 315] as const;

export function CompassDial({ size, headingUnwrapped, dimmed = false }: Props) {
  const { colors } = useTheme();

  const dialStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-headingUnwrapped.value}deg` }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.layer,
        { width: size, height: size, opacity: dimmed ? 0.5 : 1 },
        dialStyle,
      ]}
    >
      <Svg width={size} height={size} viewBox="0 0 300 300">
        <Circle
          cx="150"
          cy="150"
          r="140"
          fill={colors.dial}
          stroke={colors.ink}
          strokeWidth="5"
        />
        <Circle
          cx="150"
          cy="150"
          r="116"
          fill="none"
          stroke={colors.ink}
          strokeWidth="2"
          strokeDasharray="6 6"
        />
        {TICKS.map((deg) => {
          const rad = ((deg - 90) * Math.PI) / 180;
          const major = deg % 90 === 0;
          const outer = 140;
          const inner = major ? 127 : 131;
          return (
            <Line
              key={deg}
              x1={150 + Math.cos(rad) * inner}
              y1={150 + Math.sin(rad) * inner}
              x2={150 + Math.cos(rad) * outer}
              y2={150 + Math.sin(rad) * outer}
              stroke={colors.ink}
              strokeWidth={major ? 3.5 : 2}
              strokeLinecap="round"
            />
          );
        })}
        <SvgText
          x="150"
          y="40"
          fill={colors.ink}
          fontFamily={FONT_FAMILY.display}
          fontSize="29"
          textAnchor="middle"
        >
          N
        </SvgText>
        <SvgText
          x="268"
          y="161"
          fill={colors.ink}
          fontFamily={FONT_FAMILY.display}
          fontSize="29"
          textAnchor="middle"
        >
          E
        </SvgText>
        <SvgText
          x="150"
          y="280"
          fill={colors.ink}
          fontFamily={FONT_FAMILY.display}
          fontSize="29"
          textAnchor="middle"
        >
          S
        </SvgText>
        <SvgText
          x="32"
          y="161"
          fill={colors.ink}
          fontFamily={FONT_FAMILY.display}
          fontSize="29"
          textAnchor="middle"
        >
          W
        </SvgText>
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
