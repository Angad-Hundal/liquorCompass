import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import { BodyText } from '@/components/BodyText';
import { CompassRose } from '@/components/CompassRose';
import { InkButton } from '@/components/InkButton';
import { ParchmentScreen } from '@/components/ParchmentScreen';
import { ScreenTitle } from '@/components/ScreenTitle';
import { COPY } from '@/constants/copy';
import { PlacesAttribution } from '@/components/PlacesAttribution';
import { useHeading } from '@/hooks/useHeading';
import { useLocation } from '@/hooks/useLocation';
import { useNearestStore } from '@/hooks/useNearestStore';
import { useTheme } from '@/theme/useTheme';

export default function CompassScreen() {
  const location = useLocation();
  const heading = useHeading();
  const nearest = useNearestStore(location.coords);
  const [permissionSkipped, setPermissionSkipped] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const { colors } = useTheme();

  const allowLocation = async () => {
    setRequesting(true);
    const nextPermission = await location.requestPermission();
    if (nextPermission === 'granted') setPermissionSkipped(false);
    setRequesting(false);
  };

  const tryAgain = async () => {
    setRequesting(true);
    const nextPermission = await location.tryAgain();
    if (nextPermission === 'granted' && location.servicesEnabled !== false) {
      setPermissionSkipped(false);
    } else {
      setPermissionSkipped(true);
    }
    setRequesting(false);
  };

  if (location.checkingPermission && location.servicesEnabled === null) {
    return (
      <ParchmentScreen contentStyle={styles.centered}>
        <CompassRose />
        <BodyText style={styles.center}>{COPY.location.checking}</BodyText>
      </ParchmentScreen>
    );
  }

  if (location.permission === 'undetermined' && !permissionSkipped) {
    return (
      <ParchmentScreen contentStyle={styles.permissionPage}>
        <CompassRose />
        <ScreenTitle>{COPY.location.permissionTitle}</ScreenTitle>
        <BodyText style={styles.center}>{COPY.location.permissionBody}</BodyText>
        <View style={styles.buttonStack}>
          <InkButton title={COPY.location.allow} onPress={() => void allowLocation()} loading={requesting} />
          <InkButton title={COPY.location.notNow} variant="secondary" onPress={() => setPermissionSkipped(true)} />
        </View>
      </ParchmentScreen>
    );
  }

  if (
    location.permission === 'denied' ||
    location.permission === 'blocked' ||
    location.servicesEnabled === false ||
    permissionSkipped
  ) {
    const servicesOff = location.servicesEnabled === false;
    const blocked = location.permission === 'blocked';
    const body = servicesOff
      ? COPY.location.servicesOffBody
      : blocked
        ? COPY.location.blockedBody
        : COPY.location.deniedBody;
    return (
      <ParchmentScreen contentStyle={styles.permissionPage}>
        <CompassRose />
        <ScreenTitle>{COPY.location.deniedTitle}</ScreenTitle>
        <BodyText style={styles.center}>{body}</BodyText>
        {location.error ? <BodyText style={[styles.center, { color: colors.red }]}>{location.error}</BodyText> : null}
        <View style={styles.buttonStack}>
          <InkButton
            title={COPY.location.openSettings}
            onPress={() => void Linking.openSettings()}
          />
          <InkButton title={COPY.location.tryAgain} onPress={() => void tryAgain()} loading={requesting} variant="secondary" />
        </View>
      </ParchmentScreen>
    );
  }

  return (
    <ParchmentScreen scroll contentStyle={styles.page}>
      <View style={styles.header}>
        <ScreenTitle>{COPY.appName}</ScreenTitle>
        <Link href="/settings" style={[styles.gear, { color: colors.ink }]} accessibilityLabel="Settings">
          ⚙
        </Link>
      </View>
      <BodyText style={styles.center}>{COPY.location.compassPlaceholder}</BodyText>
      <CompassRose size={260} />
      {nearest.fetchState === 'searching' ? <BodyText style={styles.center}>Searching {nearest.searchRadius ? `${Math.round(nearest.searchRadius / 1_000)} km` : 'nearby'} around ye…</BodyText> : null}
      {nearest.target ? (
        <View style={styles.storeCard}>
          <ScreenTitle size="h2">{nearest.target.store.name}</ScreenTitle>
          <BodyText style={styles.center}>{(nearest.target.distance / 1_000).toFixed(nearest.target.distance < 10_000 ? 1 : 0)} km · {nearest.target.status.label}</BodyText>
          {nearest.isStale ? <BodyText style={styles.center}>Search results may be partial or updating.</BodyText> : null}
          <PlacesAttribution providers={nearest.target.store.attributions} />
        </View>
      ) : null}
      {nearest.fetchState === 'limited' ? <BodyText style={styles.center}>The search was incomplete. Try again.</BodyText> : null}
      {nearest.fetchState === 'error' ? <BodyText style={[styles.center, { color: colors.red }]}>{nearest.error?.code === 'FREE_TIER_EXHAUSTED' && nearest.error.resetAt ? 'Monthly free search allowance reached. Try again after ' + new Date(nearest.error.resetAt).toLocaleDateString() + '.' : nearest.error?.message ?? 'Could not search for nearby stores.'}</BodyText> : null}
      {nearest.fetchState === 'ok' && !nearest.target ? <BodyText style={styles.center}>No eligible stores found within {Math.round((nearest.searchRadius ?? 50_000) / 1_000)} km.</BodyText> : null}
      {nearest.fetchState === 'error' || nearest.fetchState === 'limited' ? <InkButton title="Check store search again" variant="secondary" onPress={nearest.refresh} /> : null}
      {nearest.target && nearest.fetchState === 'ok' ? <InkButton title="Refresh nearby stores" variant="secondary" onPress={nearest.refresh} /> : null}
      <BodyText style={styles.center}>
        {location.hasFix && location.coords
          ? COPY.location.positionReady
          : location.noFixTimedOut
            ? COPY.location.noFix
            : COPY.location.waitingForFix}
      </BodyText>
      {location.accuracy !== null ? (
        <BodyText style={styles.center}>GPS accuracy: about {Math.round(location.accuracy)} m</BodyText>
      ) : null}
      <BodyText style={styles.center}>
        Heading sensor: {heading.hasHeading ? COPY.location.headingReady : COPY.location.headingWaiting}
      </BodyText>
      {heading.error ? <BodyText style={[styles.center, { color: colors.red }]}>{heading.error}</BodyText> : null}
      <View style={styles.buttonStack}>
        {__DEV__ ? <Link href="/debug" asChild><InkButton title="Open direction debug" variant="secondary" /></Link> : null}
        <Link href="/settings" asChild><InkButton title="Captain’s Quarters" variant="secondary" /></Link>
      </View>
      <PlacesAttribution />
    </ParchmentScreen>
  );
}

const styles = StyleSheet.create({
  page: { alignItems: 'center', gap: 18, paddingVertical: 16 },
  centered: { justifyContent: 'center', alignItems: 'center', gap: 16 },
  permissionPage: { justifyContent: 'center', alignItems: 'center', gap: 20 },
  buttonStack: { width: '100%', gap: 10 },
  header: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  gear: { position: 'absolute', right: 0, fontSize: 28, minWidth: 48, minHeight: 48, textAlign: 'center', textAlignVertical: 'center' },
  center: { textAlign: 'center' },
  storeCard: { width: '100%', alignItems: 'center', gap: 4 },
});
