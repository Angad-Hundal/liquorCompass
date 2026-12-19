import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { BodyText } from '@/components/BodyText';
import { CompassRose } from '@/components/CompassRose';
import { InkButton } from '@/components/InkButton';
import { ParchmentScreen } from '@/components/ParchmentScreen';
import { ScreenTitle } from '@/components/ScreenTitle';
import { ScrollCard } from '@/components/ScrollCard';
import { COPY } from '@/constants/copy';
import { useSettingsStore } from '@/store/settings';
import { FONT_FAMILY, FONT_SIZES } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

export default function AgeGateScreen() {
  const [declined, setDeclined] = useState(false);
  const setAgeConfirmed = useSettingsStore((state) => state.setAgeConfirmed);
  const { colors } = useTheme();

  return (
    <ParchmentScreen scroll contentStyle={styles.page}>
      <View style={styles.logo}>
        <CompassRose size={120} />
        <Text
          maxFontSizeMultiplier={1.2}
          style={[styles.brand, { color: colors.ink }]}
        >
          {COPY.appName}
        </Text>
        <BodyText style={styles.tagline}>{COPY.tagline}</BodyText>
      </View>

      <ScrollCard style={styles.card}>
        <ScreenTitle size="h2">
          {declined ? COPY.ageDeclinedTitle : COPY.ageGateTitle}
        </ScreenTitle>
        <BodyText style={styles.copy}>
          {declined ? COPY.ageDeclinedBody : COPY.ageGateBody}
        </BodyText>
        {declined ? (
          <InkButton
            title={COPY.ageDeclinedBack}
            variant="secondary"
            onPress={() => setDeclined(false)}
          />
        ) : (
          <View style={styles.actions}>
            <InkButton
              title={COPY.ageAccept}
              onPress={() => {
                setAgeConfirmed(true);
                router.replace('/compass');
              }}
            />
            <InkButton
              title={COPY.ageDecline}
              variant="secondary"
              onPress={() => setDeclined(true)}
            />
          </View>
        )}
      </ScrollCard>

      <BodyText style={[styles.footer, { color: colors.inkMuted }]}>
        {COPY.responsibleUse}
      </BodyText>
    </ParchmentScreen>
  );
}

const styles = StyleSheet.create({
  page: {
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 28,
    paddingBottom: 20,
    gap: 20,
  },
  logo: {
    alignItems: 'center',
    gap: 6,
  },
  brand: {
    fontFamily: FONT_FAMILY.display,
    fontSize: FONT_SIZES.display,
    lineHeight: 58,
    textAlign: 'center',
  },
  tagline: {
    textAlign: 'center',
    fontSize: 19,
  },
  card: {
    width: '100%',
    paddingVertical: 22,
    paddingHorizontal: 18,
    gap: 14,
  },
  copy: {
    textAlign: 'center',
  },
  actions: {
    gap: 12,
  },
  footer: {
    textAlign: 'center',
    fontSize: 15,
  },
});
