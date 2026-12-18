import type { PropsWithChildren } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { SPACE } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export function ScrollCard({ children, style }: PropsWithChildren<{ style?: ViewStyle }>) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.panel, borderColor: colors.ink }, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 3, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 14, gap: SPACE.sm },
});
