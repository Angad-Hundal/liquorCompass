import { useMemo, useState } from 'react';
import {
  Pressable,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { Badge } from '@/components/Badge';
import { BodyText } from '@/components/BodyText';
import { FooterCredit } from '@/components/FooterCredit';
import { InkButton } from '@/components/InkButton';
import { ParchmentScreen } from '@/components/ParchmentScreen';
import { ScreenTitle } from '@/components/ScreenTitle';
import { ScrollCard } from '@/components/ScrollCard';
import { TreasureIllustration } from '@/components/TreasureIllustration';
import { COPY } from '@/constants/copy';
import { openDirections } from '@/services/maps';
import { getOpenStatus } from '@/services/openingHours';
import { fetchOpeningHours, PlacesError } from '@/services/places';
import { useSessionStore } from '@/store/session';
import { useSettingsStore } from '@/store/settings';
import { FONT_FAMILY, FONT_SIZES } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';
import { formatDistance } from '@/utils/format';
import { haversineDistance } from '@/utils/geo';

export default function DetailsScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const units = useSettingsStore((state) => state.units);
  const stores = useSessionStore((state) => state.stores);
  const currentTargetId = useSessionStore((state) => state.currentTargetId);
  const lastFetchCenter = useSessionStore((state) => state.lastFetchCenter);
  const updateStoreHours = useSessionStore((state) => state.updateStoreHours);
  const [checkingHours, setCheckingHours] = useState(false);
  const [hoursError, setHoursError] = useState<string | null>(null);

  const store = useMemo(
    () => stores.find((item) => item.id === currentTargetId) ?? null,
    [currentTargetId, stores],
  );

  const status = useMemo(
    () => (store ? getOpenStatus(store, new Date()) : null),
    [store],
  );

  const formattedDistance = useMemo(() => {
    if (!store || !lastFetchCenter) return null;
    return formatDistance(haversineDistance(lastFetchCenter, store), units);
  }, [lastFetchCenter, store, units]);

  if (!store || !status) {
    return <Redirect href="/compass" />;
  }

  // Matches spec width = screen width minus 44 (clamped to fit inside frame padding).
  const illustrationWidth = Math.max(220, width - 58);

  const handleOpenMaps = () => {
    void openDirections({ lat: store.lat, lng: store.lng });
  };

  const handleShare = () => {
    const distanceText = formattedDistance ?? 'nearby';
    const message = formattedDistance
      ? COPY.shareMessage(store.name, distanceText)
      : `Found the nearest bottle with liquorCompass: ${store.name}.`;
    void Share.share({ message });
  };

  const handleCheckHours = async () => {
    setCheckingHours(true);
    setHoursError(null);
    try {
      const hours = await fetchOpeningHours(store.id);
      if (hours) {
        updateStoreHours(store.id, hours);
      } else {
        setHoursError(COPY.hoursUnavailable);
      }
    } catch (error) {
      if (error instanceof PlacesError) {
        setHoursError(
          error.failure.code === 'FREE_TIER_EXHAUSTED' && error.failure.resetAt
            ? COPY.states.usageLimit(new Date(error.failure.resetAt).toLocaleDateString())
            : error.failure.message,
        );
      } else {
        setHoursError(COPY.hoursFetchError);
      }
    } finally {
      setCheckingHours(false);
    }
  };

  return (
    <ParchmentScreen scroll contentStyle={styles.page}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={COPY.accessibility.backToCompass}
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backButton, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Text style={[styles.backIcon, { color: colors.ink }]} aria-hidden>
            ←
          </Text>
        </Pressable>
        <ScreenTitle>{COPY.details}</ScreenTitle>
        <View style={styles.headerSpacer} />
      </View>

      <TreasureIllustration width={illustrationWidth} height={250} />

      <ScrollCard style={styles.card}>
        <ScreenTitle size="h2">{store.name}</ScreenTitle>
        <BodyText style={styles.address}>
          {store.address ?? COPY.states.noAddress}
        </BodyText>
        {formattedDistance ? (
          <BodyText style={styles.distance}>
            {COPY.distanceToTreasure(formattedDistance)}
          </BodyText>
        ) : null}
        <Badge kind={status.kind} label={status.label} style={styles.badge} />
        {status.kind === 'unknown' ? (
          <View style={styles.hoursAction}>
            <InkButton
              title={COPY.checkHours}
              variant="secondary"
              loading={checkingHours}
              onPress={() => void handleCheckHours()}
            />
          </View>
        ) : null}
        {hoursError ? (
          <Text maxFontSizeMultiplier={1.4} style={[styles.disclaimer, { color: colors.red }]}>
            {hoursError}
          </Text>
        ) : null}
        <Text maxFontSizeMultiplier={1.4} style={[styles.disclaimer, { color: colors.inkMuted }]}>
          {COPY.hoursDisclaimer}
        </Text>
        <Text maxFontSizeMultiplier={1.4} style={[styles.disclaimer, { color: colors.inkMuted }]}>
          {COPY.dataAccuracyDisclaimer}
        </Text>
      </ScrollCard>

      <View style={styles.actions}>
        <InkButton title={COPY.sailWithMaps} onPress={handleOpenMaps} />
        <InkButton title={COPY.shareLoot} variant="secondary" onPress={handleShare} />
      </View>

      <FooterCredit providers={store.attributions} />
    </ParchmentScreen>
  );
}

const styles = StyleSheet.create({
  page: {
    gap: 16,
    paddingBottom: 24,
  },
  header: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backIcon: {
    fontSize: 28,
    lineHeight: 32,
  },
  headerSpacer: {
    width: 48,
  },
  card: {
    alignItems: 'center',
    gap: 8,
  },
  address: {
    textAlign: 'center',
  },
  distance: {
    textAlign: 'center',
    fontSize: FONT_SIZES.body,
  },
  badge: {
    alignSelf: 'center',
    marginTop: 4,
  },
  hoursAction: {
    width: '100%',
    marginTop: 6,
  },
  disclaimer: {
    fontFamily: FONT_FAMILY.body,
    fontSize: FONT_SIZES.caption,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 4,
  },
  actions: {
    gap: 10,
  },
});
