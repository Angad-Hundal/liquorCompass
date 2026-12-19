import type { PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, Rect, Stop, LinearGradient as SvgGradient } from 'react-native-svg';
import { useTheme } from '@/theme/useTheme';

interface Props extends PropsWithChildren {
  scroll?: boolean;
  contentStyle?: object;
}

export function ParchmentScreen({ children, scroll = false, contentStyle }: Props) {
  const { colors } = useTheme();
  const content = <View style={[styles.content, contentStyle]}>{children}</View>;
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <SvgGradient id="paper" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.bgHighlight} />
              <Stop offset="1" stopColor={colors.bg} />
            </SvgGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#paper)" />
        </Svg>
      </View>
      <View style={[styles.frame, { borderColor: colors.ink }]}>
        <View pointerEvents="none" style={[styles.innerFrame, { borderColor: colors.inkMuted }]} />
        {scroll ? (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {content}
          </ScrollView>
        ) : (
          content
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  frame: { flex: 1, margin: 8, borderWidth: 2, borderRadius: 6, overflow: 'hidden' },
  innerFrame: {
    ...StyleSheet.absoluteFill,
    margin: 3,
    borderWidth: 1,
    borderRadius: 4,
  },
  content: { flex: 1, paddingHorizontal: 18, paddingVertical: 16, gap: 12 },
  scrollContent: { flexGrow: 1 },
});
