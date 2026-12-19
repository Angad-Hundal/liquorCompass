import { StyleSheet, Text } from 'react-native';
import { COPY } from '@/constants/copy';
import type { Units } from '@/store/settings';
import { FONT_FAMILY, FONT_SIZES } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';
import { formatDistance } from '@/utils/format';

export function DistanceReadout({ distance, units }: { distance: number; units: Units }) {
  const { colors } = useTheme();
  const formatted = formatDistance(distance, units);
  return (
    <Text maxFontSizeMultiplier={1.5} style={[styles.text, { color: colors.ink }]}>
      {COPY.distanceToTreasure(formatted)}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: {
    fontFamily: FONT_FAMILY.body,
    fontSize: FONT_SIZES.distance,
    lineHeight: 28,
    textAlign: 'center',
  },
});
