import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { BodyText } from '@/components/BodyText';
import { CompassRose } from '@/components/CompassRose';
import { InkButton } from '@/components/InkButton';
import { ParchmentScreen } from '@/components/ParchmentScreen';
import { ScrollCard } from '@/components/ScrollCard';
import { ScreenTitle } from '@/components/ScreenTitle';
import { COPY } from '@/constants/copy';
import { FONT_FAMILY } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';
import { useSettingsStore } from '@/store/settings';

export default function AgeGateScreen() {
  const [declined, setDeclined] = useState(false);
  const setAgeConfirmed = useSettingsStore((state) => state.setAgeConfirmed);
  const { colors } = useTheme();
  return (
    <ParchmentScreen contentStyle={styles.page}>
      <View style={styles.logo}>
        <CompassRose />
        <Text style={[styles.brand, { color: colors.ink }]}>liquorCompass</Text>
        <BodyText style={styles.tagline}>{COPY.tagline}</BodyText>
      </View>
      <ScrollCard>
        <ScreenTitle size="h2">{declined ? 'The map stays rolled up' : COPY.ageGateTitle}</ScreenTitle>
        <BodyText style={styles.copy}>{declined ? 'Come back when ye be of legal age. Safe travels!' : COPY.ageGateBody}</BodyText>
        {declined ? (
          <InkButton title="Back" variant="secondary" onPress={() => setDeclined(false)} />
        ) : (
          <>
            <InkButton title={COPY.ageAccept} onPress={() => { setAgeConfirmed(true); router.replace('/compass'); }} />
            <InkButton title={COPY.ageDecline} variant="secondary" onPress={() => setDeclined(true)} />
          </>
        )}
      </ScrollCard>
      <BodyText style={styles.footer}>{COPY.responsibleUse}</BodyText>
    </ParchmentScreen>
  );
}

const styles = StyleSheet.create({
  page: { justifyContent: 'space-between', alignItems: 'center', paddingVertical: 28 },
  logo: { alignItems: 'center', gap: 4 },
  brand: { fontFamily: FONT_FAMILY.display, fontSize: 42, textAlign: 'center' },
  tagline: { textAlign: 'center', fontSize: 19 },
  copy: { textAlign: 'center', marginVertical: 4 },
  footer: { textAlign: 'center', fontSize: 15 },
});
