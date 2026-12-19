import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FONT_FAMILY, FONT_SIZES } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

export type BannerVariant = 'offline' | 'stale' | 'calibration' | 'lowAccuracy';

interface Props {
  variant: BannerVariant;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

const ICONS: Record<BannerVariant, string> = {
  offline: '⚠',
  stale: '↻',
  calibration: '∞',
  lowAccuracy: '◎',
};

export function StatusBanner({ variant, message, actionLabel, onAction }: Props) {
  const { colors } = useTheme();
  const accent =
    variant === 'offline' || variant === 'calibration'
      ? colors.red
      : variant === 'lowAccuracy'
        ? colors.inkMuted
        : colors.teal;

  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.banner,
        { backgroundColor: colors.panel, borderColor: accent },
      ]}
    >
      <Text style={[styles.icon, { color: accent }]} aria-hidden>
        {ICONS[variant]}
      </Text>
      <Text
        maxFontSizeMultiplier={1.4}
        numberOfLines={2}
        style={[styles.message, { color: colors.ink }]}
      >
        {message}
      </Text>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          onPress={onAction}
          style={[styles.action, { borderColor: colors.ink }]}
        >
          <Text maxFontSizeMultiplier={1.3} style={[styles.actionText, { color: colors.ink }]}>
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    width: '100%',
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 2,
    borderRadius: 6,
  },
  icon: {
    fontSize: 18,
    width: 22,
    textAlign: 'center',
  },
  message: {
    flex: 1,
    fontFamily: FONT_FAMILY.body,
    fontSize: 15,
    lineHeight: 20,
  },
  action: {
    minHeight: 34,
    paddingHorizontal: 10,
    justifyContent: 'center',
    borderWidth: 1.5,
    borderRadius: 6,
  },
  actionText: {
    fontFamily: FONT_FAMILY.display,
    fontSize: FONT_SIZES.hint,
  },
});
