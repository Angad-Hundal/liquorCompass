import { useEffect } from 'react';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import {
  CALIBRATION_WOBBLE_DEG,
  CALIBRATION_WOBBLE_MS,
  LOADING_SPIN_MS,
} from '@/constants/config';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { useTheme } from '@/theme/useTheme';

export type NeedleMode = 'pointing' | 'arrived' | 'loading' | 'desert' | 'hidden';

interface Props {
  size: number;
  headingUnwrapped: SharedValue<number>;
  bearingUnwrapped: SharedValue<number>;
  mode: NeedleMode;
  wobble?: boolean;
}

export function Needle({
  size,
  headingUnwrapped,
  bearingUnwrapped,
  mode,
  wobble = false,
}: Props) {
  const { colors } = useTheme();
  const reducedMotion = useReduceMotion();

  const spinDeg = useSharedValue(0);
  const wobbleDeg = useSharedValue(0);
  const pulseScale = useSharedValue(1);
  const desertAngle = useSharedValue(0);

  // Loading spin: 360° per 3000 ms, linear, repeating (static under Reduce Motion).
  useEffect(() => {
    if (mode === 'loading' && !reducedMotion) {
      spinDeg.value = 0;
      spinDeg.value = withRepeat(
        withTiming(360, { duration: LOADING_SPIN_MS, easing: Easing.linear }),
        -1,
        false,
      );
    } else {
      spinDeg.value = 0;
    }
  }, [mode, reducedMotion, spinDeg]);

  // Calibration wobble: ±8° over 400 ms, repeating while calibration banner shows.
  useEffect(() => {
    if (mode === 'pointing' && wobble && !reducedMotion) {
      wobbleDeg.value = withRepeat(
        withSequence(
          withTiming(CALIBRATION_WOBBLE_DEG, {
            duration: CALIBRATION_WOBBLE_MS / 4,
            easing: Easing.inOut(Easing.ease),
          }),
          withTiming(-CALIBRATION_WOBBLE_DEG, {
            duration: CALIBRATION_WOBBLE_MS / 2,
            easing: Easing.inOut(Easing.ease),
          }),
          withTiming(0, {
            duration: CALIBRATION_WOBBLE_MS / 4,
            easing: Easing.inOut(Easing.ease),
          }),
        ),
        -1,
        false,
      );
    } else {
      wobbleDeg.value = withTiming(0, { duration: reducedMotion ? 0 : 120 });
    }
  }, [mode, reducedMotion, wobble, wobbleDeg]);

  // Arrival pulse: X scales 1 -> 1.15 -> 1, 3 times (static under Reduce Motion).
  useEffect(() => {
    if (mode === 'arrived' && !reducedMotion) {
      pulseScale.value = 1;
      pulseScale.value = withRepeat(
        withSequence(
          withTiming(1.15, { duration: 240, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 240, easing: Easing.inOut(Easing.ease) }),
        ),
        3,
        false,
      );
    } else {
      pulseScale.value = 1;
    }
  }, [mode, pulseScale, reducedMotion]);

  // Desert drifting dot animation (static under Reduce Motion).
  useEffect(() => {
    if (mode === 'desert' && !reducedMotion) {
      desertAngle.value = 0;
      desertAngle.value = withRepeat(
        withTiming(360, { duration: 9_000, easing: Easing.linear }),
        -1,
        false,
      );
    } else {
      desertAngle.value = 0;
    }
  }, [desertAngle, mode, reducedMotion]);

  const pointingStyle = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${bearingUnwrapped.value - headingUnwrapped.value + wobbleDeg.value}deg` },
    ],
  }));

  const loadingStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spinDeg.value}deg` }],
  }));

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
  }));

  const desertStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${desertAngle.value}deg` }],
  }));

  if (mode === 'hidden') return null;

  if (mode === 'desert') {
    return (
      <View pointerEvents="none" style={[styles.layer, { width: size, height: size }]}>
        <Svg width={size} height={size} viewBox="0 0 300 300">
          <Circle
            cx="150"
            cy="150"
            r="56"
            fill="none"
            stroke={colors.inkMuted}
            strokeWidth="2"
            strokeDasharray="6 8"
            opacity={0.6}
          />
          <Circle
            cx="150"
            cy="150"
            r="22"
            fill="none"
            stroke={colors.inkMuted}
            strokeWidth="1.5"
            strokeDasharray="4 6"
            opacity={0.45}
          />
        </Svg>
        <Animated.View style={[styles.layer, { width: size, height: size }, desertStyle]}>
          <Svg width={size} height={size} viewBox="0 0 300 300">
            <Circle
              cx={reducedMotion ? '150' : '206'}
              cy="150"
              r="7"
              fill={colors.inkMuted}
            />
          </Svg>
        </Animated.View>
      </View>
    );
  }

  if (mode === 'arrived') {
    return (
      <Animated.View
        pointerEvents="none"
        style={[styles.layer, { width: size, height: size }, pulseStyle]}
      >
        <Svg width={size} height={size} viewBox="0 0 300 300">
          <Circle
            cx="150"
            cy="150"
            r="46"
            fill={colors.panel}
            stroke={colors.red}
            strokeWidth="4"
            strokeDasharray="8 6"
          />
          <Path
            d="M126 126 L174 174 M174 126 L126 174"
            stroke={colors.red}
            strokeWidth="12"
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>
    );
  }

  if (mode === 'loading') {
    return (
      <Animated.View
        pointerEvents="none"
        style={[styles.layer, { width: size, height: size, opacity: 0.72 }, loadingStyle]}
      >
        <Svg width={size} height={size} viewBox="0 0 300 300">
          <Path
            d="M150 150 L137 150 L150 56 L163 150 Z"
            fill={colors.red}
            stroke={colors.ink}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <Path d="M150 150 L140 200 L160 200 Z" fill={colors.ink} />
          <Circle cx="150" cy="150" r="9" fill={colors.gold} stroke={colors.ink} strokeWidth="3" />
        </Svg>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.layer, { width: size, height: size }, pointingStyle]}
    >
      <Svg width={size} height={size} viewBox="0 0 300 300">
        <Path
          d="M150 150 L137 150 L150 56 L163 150 Z"
          fill={colors.red}
          stroke={colors.ink}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <Path d="M150 150 L140 200 L160 200 Z" fill={colors.ink} />
        <Path
          d="M140 38 L160 58 M160 38 L140 58"
          stroke={colors.red}
          strokeWidth="6"
          strokeLinecap="round"
        />
        <Circle cx="150" cy="150" r="9" fill={colors.gold} stroke={colors.ink} strokeWidth="3" />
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
