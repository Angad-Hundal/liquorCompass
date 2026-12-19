import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Link, Redirect } from 'expo-router';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { BodyText } from '@/components/BodyText';
import { InkButton } from '@/components/InkButton';
import { ParchmentScreen } from '@/components/ParchmentScreen';
import { ScrollCard } from '@/components/ScrollCard';
import { ScreenTitle } from '@/components/ScreenTitle';
import { DEBUG_LANDMARK, DEBUG_REFRESH_INTERVAL_MS, NEEDLE_TIMING_MS } from '@/constants/config';
import { COPY } from '@/constants/copy';
import { useHeading } from '@/hooks/useHeading';
import { useLocation } from '@/hooks/useLocation';
import { useNearestStore } from '@/hooks/useNearestStore';
import { nextUnwrapped } from '@/utils/angles';
import { haversineDistance, initialBearing } from '@/utils/geo';
import { useTheme } from '@/theme/useTheme';

interface SensorReadout {
  raw: number | null;
  smoothed: number | null;
  accuracy: number | null;
}

function formatDegrees(value: number | null) {
  return value === null ? '—' : `${value.toFixed(1)}°`;
}

function DebugCompassScreen() {
  const location = useLocation();
  const heading = useHeading();
  const nearest = useNearestStore(location.coords);
  const { colors } = useTheme();
  const [readout, setReadout] = useState<SensorReadout>({ raw: null, smoothed: null, accuracy: null });
  const targetBearing = useSharedValue(0);
  const lastTargetBearingRef = useRef<number | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setReadout({
        raw: heading.rawHeadingRef.current,
        smoothed: heading.smoothedHeadingRef.current,
        accuracy: heading.accuracyRef.current,
      });
    }, DEBUG_REFRESH_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [heading.accuracyRef, heading.rawHeadingRef, heading.smoothedHeadingRef]);

  const landmark = useMemo(() => {
    if (!location.coords) return null;
    return {
      bearing: initialBearing(location.coords, DEBUG_LANDMARK),
      distance: haversineDistance(location.coords, DEBUG_LANDMARK),
    };
  }, [location.coords]);

  useEffect(() => {
    if (!landmark) return;
    const unwrapped = lastTargetBearingRef.current === null
      ? landmark.bearing
      : nextUnwrapped(lastTargetBearingRef.current, landmark.bearing);
    lastTargetBearingRef.current = unwrapped;
    targetBearing.value = withTiming(unwrapped, {
      duration: NEEDLE_TIMING_MS,
      easing: Easing.linear,
    });
  }, [landmark, targetBearing]);

  const needleStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${targetBearing.value - heading.headingUnwrapped.value}deg` }],
  }));

  return (
    <ParchmentScreen scroll contentStyle={styles.page}>
      <Link href="/compass" style={[styles.back, { color: colors.ink }]}>← Back to compass</Link>
      <ScreenTitle>{COPY.location.debug.title}</ScreenTitle>
      <BodyText style={styles.center}>{COPY.location.debug.description}</BodyText>

      <View style={styles.dialWrap} accessibilityLabel={COPY.location.debug.directionArrow}>
        <Svg width={240} height={240} viewBox="0 0 240 240">
          <Circle cx="120" cy="120" r="108" fill={colors.dial} stroke={colors.ink} strokeWidth="4" />
          <Circle cx="120" cy="120" r="86" fill="none" stroke={colors.ink} strokeWidth="2" strokeDasharray="5 6" />
          <Line x1="120" y1="12" x2="120" y2="34" stroke={colors.ink} strokeWidth="4" />
        </Svg>
        <BodyText style={[styles.north, { color: colors.ink }]}>N</BodyText>
        <Animated.View style={[styles.needleLayer, needleStyle]}>
          {heading.hasHeading && landmark ? (
            <Svg width={240} height={240} viewBox="0 0 240 240">
              <Path d="M120 120 L105 120 L120 43 L135 120 Z" fill={colors.red} stroke={colors.ink} strokeWidth="2" />
              <Path d="M120 120 L109 161 L131 161 Z" fill={colors.ink} />
            </Svg>
          ) : null}
        </Animated.View>
        <View style={[styles.hub, { backgroundColor: colors.gold, borderColor: colors.ink }]} />
      </View>

      <ScrollCard style={styles.readoutCard}>
        <ScreenTitle size="h2">Nearest store search</ScreenTitle>
        <BodyText>Fetch state: {nearest.fetchState}</BodyText>
        <BodyText>Search radius: {nearest.searchRadius ? `${nearest.searchRadius / 1_000} km` : '—'}</BodyText>
        <BodyText>Session: {nearest.isStale ? 'updating or partial' : nearest.target ? 'current' : 'none'}</BodyText>
        <BodyText>Requests this scan: {nearest.requestCount}</BodyText>
        <BodyText>Network: {nearest.isOffline ? 'offline' : 'online'}</BodyText>
        <BodyText>Target: {nearest.target?.store.name ?? 'none'}</BodyText>
        <BodyText>Distance: {nearest.target ? `${Math.round(nearest.target.distance)} m` : '—'}</BodyText>
        <BodyText>Bearing: {nearest.target ? `${nearest.target.bearing.toFixed(1)}°` : '—'}</BodyText>
        <BodyText>Status: {nearest.target?.status.label ?? '—'}</BodyText>
        {nearest.error ? <BodyText style={{ color: colors.red }}>Error: {nearest.error.code} · {nearest.error.message}</BodyText> : null}
        <InkButton title="Refresh store search" variant="secondary" onPress={nearest.refresh} />
      </ScrollCard>

      <ScrollCard style={styles.readoutCard}>
        <ScreenTitle size="h2">{COPY.location.debug.liveReadings}</ScreenTitle>
        <BodyText>{COPY.location.debug.gps}: {location.coords ? `${location.coords.lat.toFixed(5)}, ${location.coords.lng.toFixed(5)}` : COPY.location.waitingForFix}</BodyText>
        <BodyText>{COPY.location.debug.accuracy}: {location.accuracy === null ? '—' : `±${Math.round(location.accuracy)} m`}</BodyText>
        <BodyText>{COPY.location.debug.speed}: {location.speed === null ? 'unknown' : `${location.speed.toFixed(2)} m/s`}</BodyText>
        <BodyText>{COPY.location.debug.rawHeading}: {formatDegrees(readout.raw)}</BodyText>
        <BodyText>{COPY.location.debug.smoothedHeading}: {formatDegrees(readout.smoothed)}</BodyText>
        <BodyText>{COPY.location.debug.headingAccuracy}: {readout.accuracy === null ? '—' : readout.accuracy.toFixed(1)}</BodyText>
        <BodyText>{COPY.location.debug.needsCalibration}: {heading.needsCalibration ? COPY.location.debug.yes : COPY.location.debug.no}</BodyText>
        <BodyText>{COPY.location.debug.headingSensor}: {heading.hasHeading ? COPY.location.debug.active : COPY.location.debug.waiting}</BodyText>
        <BodyText>{COPY.location.debug.locationPermission}: {location.permission}</BodyText>
        <BodyText>{COPY.location.debug.locationServices}: {location.servicesEnabled === null ? COPY.location.debug.checking : location.servicesEnabled ? COPY.location.debug.on : COPY.location.debug.off}</BodyText>
        {location.error ? <BodyText style={{ color: colors.red }}>{location.error}</BodyText> : null}
        {heading.error ? <BodyText style={{ color: colors.red }}>{heading.error}</BodyText> : null}
      </ScrollCard>

      <ScrollCard style={styles.readoutCard}>
        <ScreenTitle size="h2">{COPY.location.debug.testLandmark}</ScreenTitle>
        <BodyText>{DEBUG_LANDMARK.name}</BodyText>
        <BodyText>{COPY.location.debug.distance}: {landmark ? `${(landmark.distance / 1_000).toFixed(2)} km` : COPY.location.waitingForFix}</BodyText>
        <BodyText>{COPY.location.debug.bearing}: {landmark ? formatDegrees(landmark.bearing) : '—'}</BodyText>
      </ScrollCard>
      <BodyText style={styles.center}>{COPY.location.debug.walkInstruction}</BodyText>
      <Link href="/compass" asChild><InkButton title="Back to compass" variant="secondary" /></Link>
    </ParchmentScreen>
  );
}

export default function DebugRoute() {
  if (!__DEV__) return <Redirect href="/compass" />;
  return <DebugCompassScreen />;
}

const styles = StyleSheet.create({
  page: { gap: 16, alignItems: 'center' },
  back: { minHeight: 48, width: '100%', textAlignVertical: 'center', fontSize: 17 },
  center: { textAlign: 'center' },
  dialWrap: { width: 240, height: 240, alignItems: 'center', justifyContent: 'center' },
  north: { position: 'absolute', top: 13, fontFamily: 'PirataOne_400Regular', fontSize: 26 },
  needleLayer: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  hub: { position: 'absolute', width: 18, height: 18, borderRadius: 9, borderWidth: 3 },
  readoutCard: { width: '100%' },
});
