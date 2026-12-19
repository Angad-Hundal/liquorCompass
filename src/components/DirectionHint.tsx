import { StyleSheet, Text } from 'react-native';
import { FONT_FAMILY, FONT_SIZES } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

export function DirectionHint({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <Text maxFontSizeMultiplier={1.5} style={[styles.text, { color: colors.inkMuted }]}>
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: {
    fontFamily: FONT_FAMILY.bodyItalic,
    fontSize: FONT_SIZES.hint,
    lineHeight: 22,
    minHeight: 22,
    textAlign: 'center',
  },
});
