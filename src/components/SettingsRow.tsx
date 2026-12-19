import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FONT_FAMILY, FONT_SIZES } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

interface Props {
  label: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: () => void;
}

export function SettingsRow({ label, subtitle, right, onPress }: Props) {
  const { colors } = useTheme();
  const content = (
    <View style={[styles.row, { borderBottomColor: colors.dial }]}>
      <View style={styles.labels}>
        <Text maxFontSizeMultiplier={1.5} style={[styles.label, { color: colors.ink }]}>
          {label}
        </Text>
        {subtitle ? (
          <Text maxFontSizeMultiplier={1.4} style={[styles.subtitle, { color: colors.inkMuted }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ? <View style={styles.control}>{right}</View> : null}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        {content}
      </Pressable>
    );
  }
  return content;
}

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  labels: {
    flex: 1,
    gap: 2,
  },
  label: {
    fontFamily: FONT_FAMILY.body,
    fontSize: FONT_SIZES.body,
    lineHeight: 22,
  },
  subtitle: {
    fontFamily: FONT_FAMILY.body,
    fontSize: FONT_SIZES.caption,
    lineHeight: 18,
  },
  control: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
});
