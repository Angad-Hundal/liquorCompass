import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { FONT_FAMILY, FONT_SIZES } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

interface Props {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
  loading?: boolean;
}

export function InkButton({ title, onPress, variant = 'primary', disabled, loading }: Props) {
  const { colors } = useTheme();
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: primary ? colors.btnPrimaryBg : 'transparent',
          borderColor: colors.ink,
          opacity: disabled ? 0.5 : pressed ? 0.9 : 1,
          transform: [{ translateY: pressed ? 2 : 0 }],
        },
      ]}
    >
      {loading ? <ActivityIndicator color={primary ? colors.btnPrimaryText : colors.ink} /> : (
        <Text
          maxFontSizeMultiplier={1.5}
          style={{ color: primary ? colors.btnPrimaryText : colors.ink, fontFamily: FONT_FAMILY.display, fontSize: FONT_SIZES.button }}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 48, paddingHorizontal: 16, paddingVertical: 8, borderWidth: 3, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
});
