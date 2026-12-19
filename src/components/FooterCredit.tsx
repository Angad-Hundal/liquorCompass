import { StyleSheet, Text, View } from 'react-native';
import { PlacesAttribution } from '@/components/PlacesAttribution';
import { COPY } from '@/constants/copy';
import { FONT_FAMILY, FONT_SIZES } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';
import type { Store } from '@/utils/types';

interface Props {
  providers?: Store['attributions'];
  showHoursNote?: boolean;
}

export function FooterCredit({ providers, showHoursNote = false }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.container}>
      <PlacesAttribution providers={providers} />
      {showHoursNote ? (
        <Text maxFontSizeMultiplier={1.4} style={[styles.note, { color: colors.inkMuted }]}>
          {COPY.hoursApproximate}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: 2,
    paddingTop: 4,
  },
  note: {
    fontFamily: FONT_FAMILY.body,
    fontSize: FONT_SIZES.caption,
    textAlign: 'center',
  },
});
