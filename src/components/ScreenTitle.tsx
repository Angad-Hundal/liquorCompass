import { StyleSheet, Text } from 'react-native';
import { FONT_FAMILY, FONT_SIZES } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

export function ScreenTitle({ children, size = 'title' }: { children: string; size?: 'title' | 'h2' }) {
  const { colors } = useTheme();
  return (
    <Text maxFontSizeMultiplier={size === 'title' ? 1.2 : 1.5} style={[styles.text, { color: colors.ink, fontSize: size === 'title' ? FONT_SIZES.title : FONT_SIZES.h2 }]}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({ text: { fontFamily: FONT_FAMILY.display, textAlign: 'center' } });
