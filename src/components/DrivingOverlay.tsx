import { StyleSheet, Text, View } from 'react-native';
import { BodyText } from '@/components/BodyText';
import { InkButton } from '@/components/InkButton';
import { ParchmentScreen } from '@/components/ParchmentScreen';
import { ScreenTitle } from '@/components/ScreenTitle';
import { ScrollCard } from '@/components/ScrollCard';
import { COPY } from '@/constants/copy';
import { FONT_FAMILY, FONT_SIZES } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

interface Props {
  onPassengerPress: () => void;
}

export function DrivingOverlay({ onPassengerPress }: Props) {
  const { colors } = useTheme();
  return (
    <ParchmentScreen contentStyle={styles.screen}>
      <View
        style={[
          styles.backdrop,
          { backgroundColor: colors.scrim },
        ]}
      >
        <ScrollCard style={styles.card}>
          <Text
            style={[styles.icon, { color: colors.red }]}
            accessibilityElementsHidden
            importantForAccessibility="no"
          >
            ⚓
          </Text>
          <ScreenTitle>{COPY.driving.title}</ScreenTitle>
          <BodyText style={styles.body}>{COPY.driving.body}</BodyText>
          <InkButton title={COPY.driving.passengerButton} onPress={onPassengerPress} />
          <Text
            maxFontSizeMultiplier={1.4}
            style={[styles.note, { color: colors.inkMuted }]}
          >
            {COPY.driving.passengerNote}
          </Text>
        </ScrollCard>
      </View>
    </ParchmentScreen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 24,
    paddingHorizontal: 20,
  },
  icon: {
    fontSize: 44,
    lineHeight: 50,
  },
  body: {
    textAlign: 'center',
  },
  note: {
    fontFamily: FONT_FAMILY.body,
    fontSize: FONT_SIZES.caption,
    textAlign: 'center',
  },
});
