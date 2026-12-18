import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import type { ReactNode } from 'react';
import { FONT_FAMILY, FONT_SIZES } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

export function BodyText({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const { colors } = useTheme();
  return <Text maxFontSizeMultiplier={1.5} style={[styles.text, { color: colors.ink }, style]}>{children}</Text>;
}

const styles = StyleSheet.create({ text: { fontFamily: FONT_FAMILY.body, fontSize: FONT_SIZES.body, lineHeight: 24 } });
