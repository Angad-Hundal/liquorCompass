import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { FONT_FAMILY, FONT_SIZES } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

export type BadgeKind = 'open' | 'closed' | 'unknown';

export function Badge({ kind, label, style }: { kind: BadgeKind; label?: string; style?: ViewStyle }) {
  const { colors } = useTheme();
  const color = kind === 'open' ? colors.teal : kind === 'closed' ? colors.red : colors.inkMuted;
  const symbol = kind === 'open' ? '●' : kind === 'closed' ? '✕' : '?';
  const text = label ?? (kind === 'unknown' ? 'Hours unknown' : kind === 'open' ? 'Open' : 'Closed');
  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={text}
      style={[
        styles.badge,
        { borderColor: color, borderStyle: kind === 'unknown' ? 'dashed' : 'solid' },
        style,
      ]}
    >
      <Text maxFontSizeMultiplier={1.5} style={[styles.label, { color }]}>
        {symbol} {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { minHeight: 34, paddingHorizontal: 14, paddingVertical: 4, borderWidth: 2, borderRadius: 20, alignSelf: 'flex-start', justifyContent: 'center' },
  label: { fontFamily: FONT_FAMILY.body, fontSize: FONT_SIZES.hint, textAlign: 'center' },
});
