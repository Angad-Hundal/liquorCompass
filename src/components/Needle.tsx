import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from '@/theme/useTheme';

export type NeedleMode = 'pointing' | 'arrived' | 'hidden' | 'desert';

interface Props {
  size: number;
  headingUnwrapped: SharedValue<number>;
  bearingUnwrapped: SharedValue<number>;
  mode: NeedleMode;
}

export function Needle({ size, headingUnwrapped, bearingUnwrapped, mode }: Props) {
  const { colors } = useTheme();

  const needleStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${bearingUnwrapped.value - headingUnwrapped.value}deg` }],
  }));

  if (mode === 'hidden') return null;

  if (mode === 'desert') {
    return (
      <View pointerEvents="none" style={[styles.layer, { width: size, height: size }]}>
        <Svg width={size} height={size} viewBox="0 0 300 300">
          <Circle cx="150" cy="150" r="8" fill={colors.inkMuted} />
          <Circle cx="150" cy="150" r="22" fill="none" stroke={colors.inkMuted} strokeWidth="2" strokeDasharray="4 6" />
        </Svg>
      </View>
    );
  }

  if (mode === 'arrived') {
    return (
      <View pointerEvents="none" style={[styles.layer, { width: size, height: size }]}>
        <Svg width={size} height={size} viewBox="0 0 300 300">
          <Circle cx="150" cy="150" r="46" fill={colors.panel} stroke={colors.red} strokeWidth="4" strokeDasharray="8 6" />
          <Path
            d="M126 126 L174 174 M174 126 L126 174"
            stroke={colors.red}
            strokeWidth="12"
            strokeLinecap="round"
          />
        </Svg>
      </View>
    );
  }

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.layer, { width: size, height: size }, needleStyle]}
    >
      <Svg width={size} height={size} viewBox="0 0 300 300">
        <Path
          d="M150 150 L137 150 L150 56 L163 150 Z"
          fill={colors.red}
          stroke={colors.ink}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <Path
          d="M150 150 L140 200 L160 200 Z"
          fill={colors.ink}
        />
        <Path
          d="M140 38 L160 58 M160 38 L140 58"
          stroke={colors.red}
          strokeWidth="6"
          strokeLinecap="round"
        />
        <Circle
          cx="150"
          cy="150"
          r="9"
          fill={colors.gold}
          stroke={colors.ink}
          strokeWidth="3"
        />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
