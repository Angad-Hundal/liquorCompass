import { StyleSheet, useWindowDimensions, View } from 'react-native';
import ConfettiCannon from 'react-native-confetti-cannon';
import {
  ARRIVAL_CONFETTI_COUNT,
  ARRIVAL_CONFETTI_DURATION_MS,
} from '@/constants/config';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { useTheme } from '@/theme/useTheme';

interface Props {
  /** Increment once per arrival event to trigger a single burst. 0 means inactive. */
  triggerKey: number;
}

export function ArrivalLayer({ triggerKey }: Props) {
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const reducedMotion = useReduceMotion();

  if (triggerKey <= 0 || reducedMotion) return null;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <ConfettiCannon
        key={triggerKey}
        count={ARRIVAL_CONFETTI_COUNT}
        origin={{ x: width / 2, y: -10 }}
        explosionSpeed={350}
        fallSpeed={ARRIVAL_CONFETTI_DURATION_MS - 350}
        fadeOut
        colors={[colors.gold, colors.red, colors.teal]}
        autoStart
      />
    </View>
  );
}
