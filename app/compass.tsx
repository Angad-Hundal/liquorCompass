import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Link, useFocusEffect, useRouter } from 'expo-router';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import {
  Easing,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { ArrivalLayer } from '@/components/ArrivalLayer';
import { Badge } from '@/components/Badge';
import { BodyText } from '@/components/BodyText';
import { CalibrationSheet } from '@/components/CalibrationSheet';
import { CompassDial } from '@/components/CompassDial';
import { CompassRose } from '@/components/CompassRose';
import { DirectionHint } from '@/components/DirectionHint';
import { DistanceReadout } from '@/components/DistanceReadout';
import { DrivingOverlay } from '@/components/DrivingOverlay';
import { FooterCredit } from '@/components/FooterCredit';
import { InkButton } from '@/components/InkButton';
import { Needle, type NeedleMode } from '@/components/Needle';
import { ParchmentScreen } from '@/components/ParchmentScreen';
import { ScreenTitle } from '@/components/ScreenTitle';
import { ScrollCard } from '@/components/ScrollCard';
import { StatusBanner, type BannerVariant } from '@/components/StatusBanner';
import {
  ALIGN_FLASH_MS,
  ALIGNMENT_CHECK_MS,
  ARRIVE_ENTER_M,
  ARRIVE_EXIT_M,
  COMPASS_DIAL_MAX_SIZE,
  COMPASS_DIAL_MIN_SIZE,
  DIRECTION_TEXT_UPDATE_MS,
  LOW_ACCURACY_M,
  NEEDLE_TIMING_MS,
  TARGET_SPRING_DAMPING,
  TARGET_SPRING_STIFFNESS,
} from '@/constants/config';
import { COPY } from '@/constants/copy';
import { useFeedback } from '@/hooks/useFeedback';
import { useHeading } from '@/hooks/useHeading';
import { useLocation } from '@/hooks/useLocation';
import { useNearestStore } from '@/hooks/useNearestStore';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { useShake } from '@/hooks/useShake';
import { useSpeedGate } from '@/hooks/useSpeedGate';
import { useSettingsStore } from '@/store/settings';
import { FONT_FAMILY, FONT_SIZES } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';
import { isWithinAlignment } from '@/utils/alignment';
import { nextUnwrapped, relativeAngle } from '@/utils/angles';
import {
  cardinalDirection,
  formatDistance,
  getDirectionHint,
  getDistanceHint,
} from '@/utils/format';

const KEEP_AWAKE_TAG = 'liquorCompass:compass';

function CompassHeader({ onSettingsPress }: { onSettingsPress: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.header}>
      <View style={styles.headerSpacer} />
      <ScreenTitle>{COPY.appName}</ScreenTitle>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={COPY.accessibility.settingsButton}
        onPress={onSettingsPress}
        hitSlop={6}
        style={({ pressed }) => [styles.gearButton, { opacity: pressed ? 0.6 : 1 }]}
      >
        <Text style={[styles.gearIcon, { color: colors.ink }]} aria-hidden>
          ⚙
        </Text>
      </Pressable>
    </View>
  );
}

export default function CompassScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const { colors } = useTheme();
  const reducedMotion = useReduceMotion();
  const units = useSettingsStore((state) => state.units);

  const location = useLocation();
  const heading = useHeading();
  const nearest = useNearestStore(location.coords);
  const feedback = useFeedback();
  const speedGate = useSpeedGate(location.speed);

  const [permissionSkipped, setPermissionSkipped] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [calibrationOpen, setCalibrationOpen] = useState(false);
  const [arrivalState, setArrivalState] = useState<{
    targetId: string | null;
    arrived: boolean;
  }>({ targetId: null, arrived: false });
  const [directionHintText, setDirectionHintText] = useState('');
  const [cardinalText, setCardinalText] = useState('N');
  const [alignedFlash, setAlignedFlash] = useState(false);
  const [confettiKey, setConfettiKey] = useState(0);

  const bearingUnwrapped = useSharedValue(0);
  const lastBearingUnwrappedRef = useRef<number | null>(null);
  const lastAnimatedTargetIdRef = useRef<string | null>(null);
  const lastAnnouncedTargetIdRef = useRef<string | null>(null);
  const lastAnnouncedArrivedRef = useRef(false);
  const targetBearingRef = useRef<number | null>(null);
  const hasHeadingRef = useRef(false);
  const isArrivedRef = useRef(false);
  const isDrivingPausedRef = useRef(false);
  const alignedRef = useRef(false);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dialSize = Math.round(
    Math.min(
      Math.max(Math.min(width - 90, height * 0.34), COMPASS_DIAL_MIN_SIZE),
      COMPASS_DIAL_MAX_SIZE,
    ),
  );
  const shouldScroll = height < 740;

  // Keep screen awake only while compass is focused (section 10.3).
  useFocusEffect(
    useCallback(() => {
      void activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
      return () => {
        void deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
      };
    }, []),
  );

  // Shake to re-scan (rate-limited, active only when location is granted and not driving).
  const canShakeRefresh =
    location.permission === 'granted' &&
    location.servicesEnabled !== false &&
    !permissionSkipped &&
    !speedGate.isPaused &&
    location.hasFix;
  useShake(nearest.refresh, canShakeRefresh);

  const target = nearest.target;

  // Arrival hysteresis (enter < 30 m, exit > 50 m), adjusted during render.
  const currentTargetId = target?.store.id ?? null;
  const currentDistance = target?.distance ?? null;
  let isArrived = arrivalState.arrived;
  if (currentTargetId === null || currentDistance === null) {
    isArrived = false;
  } else if (arrivalState.targetId !== currentTargetId) {
    isArrived = currentDistance < ARRIVE_ENTER_M;
  } else {
    isArrived = arrivalState.arrived
      ? currentDistance <= ARRIVE_EXIT_M
      : currentDistance < ARRIVE_ENTER_M;
  }
  if (arrivalState.targetId !== currentTargetId || arrivalState.arrived !== isArrived) {
    setArrivalState({ targetId: currentTargetId, arrived: isArrived });
  }

  // Keep latest values in refs for throttled direction-text & alignment checks.
  useEffect(() => {
    targetBearingRef.current = target ? target.bearing : null;
    hasHeadingRef.current = heading.hasHeading;
    isArrivedRef.current = isArrived;
    isDrivingPausedRef.current = speedGate.isPaused;
  }, [heading.hasHeading, isArrived, speedGate.isPaused, target]);

  // Animate needle bearing with unwrapped angles; spring on target switch / first lock.
  useEffect(() => {
    if (!target) {
      lastBearingUnwrappedRef.current = null;
      lastAnimatedTargetIdRef.current = null;
      return;
    }
    const previousTargetId = lastAnimatedTargetIdRef.current;
    const isTargetChange = previousTargetId !== target.store.id;
    lastAnimatedTargetIdRef.current = target.store.id;

    const next =
      lastBearingUnwrappedRef.current === null
        ? target.bearing
        : nextUnwrapped(lastBearingUnwrappedRef.current, target.bearing);
    lastBearingUnwrappedRef.current = next;

    if (reducedMotion) {
      bearingUnwrapped.value = next;
    } else if (isTargetChange) {
      bearingUnwrapped.value = withSpring(next, {
        damping: TARGET_SPRING_DAMPING,
        stiffness: TARGET_SPRING_STIFFNESS,
      });
    } else {
      bearingUnwrapped.value = withTiming(next, {
        duration: NEEDLE_TIMING_MS,
        easing: Easing.linear,
      });
    }

    if (previousTargetId !== null && previousTargetId !== target.store.id) {
      feedback.triggerTargetSwitch();
    }
  }, [bearingUnwrapped, feedback, reducedMotion, target]);

  // Alignment detection with hysteresis (enter < 5°, exit > 8°), ping + "Dead ahead!" flash.
  useEffect(() => {
    const clearFlashTimer = () => {
      if (flashTimerRef.current) {
        clearTimeout(flashTimerRef.current);
        flashTimerRef.current = null;
      }
    };

    const interval = setInterval(() => {
      const bearing = targetBearingRef.current;
      const smoothed = heading.smoothedHeadingRef.current;
      if (
        bearing === null ||
        smoothed === null ||
        !hasHeadingRef.current ||
        isArrivedRef.current ||
        isDrivingPausedRef.current
      ) {
        alignedRef.current = false;
        return;
      }

      const rel = relativeAngle(bearing, smoothed);
      const nextAligned = isWithinAlignment(alignedRef.current, rel);
      if (nextAligned && !alignedRef.current) {
        feedback.triggerAligned();
        setAlignedFlash(true);
        clearFlashTimer();
        flashTimerRef.current = setTimeout(() => {
          setAlignedFlash(false);
          flashTimerRef.current = null;
        }, ALIGN_FLASH_MS);
      }
      alignedRef.current = nextAligned;
    }, ALIGNMENT_CHECK_MS);

    return () => {
      clearInterval(interval);
      clearFlashTimer();
    };
  }, [feedback, heading.smoothedHeadingRef]);

  // Update direction hint & cardinal bucket at most twice per second (section 9.7).
  useEffect(() => {
    const updateText = () => {
      const bearing = targetBearingRef.current;
      if (bearing === null) {
        setDirectionHintText('');
        return;
      }
      const nextCardinal = cardinalDirection(bearing);
      setCardinalText((prev) => (prev === nextCardinal ? prev : nextCardinal));
      const smoothed = heading.smoothedHeadingRef.current;
      if (!hasHeadingRef.current || smoothed === null) {
        setDirectionHintText('');
        return;
      }
      const hint = getDirectionHint(relativeAngle(bearing, smoothed));
      setDirectionHintText((prev) => (prev === hint ? prev : hint));
    };

    updateText();
    const timer = setInterval(updateText, DIRECTION_TEXT_UPDATE_MS);
    return () => clearInterval(timer);
  }, [heading.smoothedHeadingRef, target?.bearing, heading.hasHeading]);

  const softArrival =
    isArrived &&
    target !== null &&
    location.accuracy !== null &&
    location.accuracy > target.distance;

  // Screen reader announcements + arrival celebration (confetti, fanfare, haptic).
  useEffect(() => {
    if (!target || speedGate.isPaused) {
      if (!target) {
        lastAnnouncedTargetIdRef.current = null;
        lastAnnouncedArrivedRef.current = false;
      }
      return;
    }
    if (isArrived && !lastAnnouncedArrivedRef.current) {
      lastAnnouncedArrivedRef.current = true;
      setConfettiKey((prev) => prev + 1);
      feedback.triggerArrived();
      AccessibilityInfo.announceForAccessibility(
        COPY.accessibility.arrivedAnnounce(target.store.name, softArrival),
      );
      return;
    }
    if (!isArrived) {
      lastAnnouncedArrivedRef.current = false;
    }
    if (lastAnnouncedTargetIdRef.current !== target.store.id) {
      const hadPrevious = lastAnnouncedTargetIdRef.current !== null;
      lastAnnouncedTargetIdRef.current = target.store.id;
      if (hadPrevious) {
        AccessibilityInfo.announceForAccessibility(
          COPY.accessibility.compassChanged(
            target.store.name,
            formatDistance(target.distance, units),
          ),
        );
      }
    }
  }, [feedback, isArrived, softArrival, speedGate.isPaused, target, units]);

  const allowLocation = async () => {
    setRequesting(true);
    const nextPermission = await location.requestPermission();
    if (nextPermission === 'granted') setPermissionSkipped(false);
    setRequesting(false);
  };

  const tryAgainPermission = async () => {
    setRequesting(true);
    const nextPermission = await location.tryAgain();
    if (nextPermission === 'granted' && location.servicesEnabled !== false) {
      setPermissionSkipped(false);
    } else {
      setPermissionSkipped(true);
    }
    setRequesting(false);
  };

  const goToSettings = () => router.push('/settings');
  const goToDetails = () => router.push('/details');

  // Initial permission check
  if (location.checkingPermission && location.servicesEnabled === null) {
    return (
      <ParchmentScreen contentStyle={styles.centered}>
        <CompassRose />
        <BodyText style={styles.center}>{COPY.location.checking}</BodyText>
      </ParchmentScreen>
    );
  }

  // State 1: Permission undetermined
  if (location.permission === 'undetermined' && !permissionSkipped) {
    return (
      <ParchmentScreen scroll contentStyle={styles.permissionPage}>
        <CompassRose />
        <ScreenTitle>{COPY.location.permissionTitle}</ScreenTitle>
        <BodyText style={styles.center}>{COPY.location.permissionBody}</BodyText>
        <View style={styles.buttonStack}>
          <InkButton
            title={COPY.location.allow}
            onPress={() => void allowLocation()}
            loading={requesting}
          />
          <InkButton
            title={COPY.location.notNow}
            variant="secondary"
            onPress={() => setPermissionSkipped(true)}
          />
        </View>
      </ParchmentScreen>
    );
  }

  // State 2: Denied / blocked / services off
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
      <ParchmentScreen scroll contentStyle={styles.permissionPage}>
        <CompassRose />
        <ScreenTitle>{COPY.location.deniedTitle}</ScreenTitle>
        <BodyText style={styles.center}>{body}</BodyText>
        {location.error ? (
          <BodyText style={[styles.center, { color: colors.red }]}>{location.error}</BodyText>
        ) : null}
        <View style={styles.buttonStack}>
          <InkButton
            title={COPY.location.openSettings}
            onPress={() => void Linking.openSettings()}
          />
          <InkButton
            title={COPY.location.tryAgain}
            onPress={() => void tryAgainPermission()}
            loading={requesting}
            variant="secondary"
          />
        </View>
      </ParchmentScreen>
    );
  }

  // State 3: Driving gate active with no passenger override (section 8.4 & 9.6)
  if (speedGate.isPaused) {
    return <DrivingOverlay onPassengerPress={speedGate.overrideAsPassenger} />;
  }

  // States 4–10 (first match wins, section 8.4)
  const noFixLoading = !location.hasFix && !location.noFixTimedOut;
  const noFixTimedOut = !location.hasFix && location.noFixTimedOut;
  const noResultSearching =
    !target && (nearest.fetchState === 'searching' || nearest.fetchState === 'idle');
  const noResultError = !target && nearest.fetchState === 'error';
  const noResultDesert = !target && nearest.fetchState === 'ok';
  const noResultLimited = !target && nearest.fetchState === 'limited';

  const usageExhausted =
    noResultError && nearest.error?.code === 'FREE_TIER_EXHAUSTED';
  const offlineNoResult = noResultError && nearest.isOffline;

  let dialDimmed = false;
  let needleMode: NeedleMode = 'pointing';
  let topHint = '';
  let dialAccessibilityLabel: string = COPY.accessibility.compassSearching;

  if (noFixLoading) {
    dialDimmed = true;
    needleMode = 'loading';
    topHint = COPY.states.loadingFix;
    dialAccessibilityLabel = COPY.states.loadingFix;
  } else if (noFixTimedOut) {
    dialDimmed = true;
    needleMode = 'hidden';
    topHint = COPY.location.noFix;
    dialAccessibilityLabel = COPY.location.noFix;
  } else if (noResultSearching) {
    dialDimmed = true;
    needleMode = 'loading';
    topHint = nearest.searchRadius
      ? COPY.states.loadingRadius(Math.round(nearest.searchRadius / 1_000))
      : COPY.states.loadingNearby;
    dialAccessibilityLabel = COPY.accessibility.compassSearching;
  } else if (noResultError || noResultLimited) {
    dialDimmed = true;
    needleMode = 'hidden';
    topHint = usageExhausted
      ? COPY.states.usageLimit(
          nearest.error?.resetAt
            ? new Date(nearest.error.resetAt).toLocaleDateString()
            : 'next cycle',
        )
      : offlineNoResult
        ? COPY.states.offline
        : noResultLimited
          ? COPY.states.searchLimited
          : COPY.states.errorBody;
    dialAccessibilityLabel = topHint;
  } else if (noResultDesert) {
    dialDimmed = false;
    needleMode = 'desert';
    topHint = COPY.states.desert;
    dialAccessibilityLabel = COPY.accessibility.compassEmpty;
  } else if (target && isArrived) {
    dialDimmed = false;
    needleMode = 'arrived';
    topHint = softArrival ? COPY.distanceHints.arrivedSoft : COPY.distanceHints.arrived;
    dialAccessibilityLabel = COPY.accessibility.compassArrived(target.store.name, softArrival);
  } else if (target) {
    dialDimmed = false;
    needleMode = heading.hasHeading ? 'pointing' : 'loading';
    topHint =
      alignedFlash && heading.hasHeading
        ? COPY.distanceHints.aligned
        : getDistanceHint(target.distance);
    dialAccessibilityLabel = COPY.accessibility.compassSummary(
      target.store.name,
      formatDistance(target.distance, units),
      cardinalText,
      directionHintText || COPY.location.headingWaiting,
    );
  }

  // Non-blocking banner priority (states 9 and 10, section 8.4):
  // offline > calibration > low accuracy > stale
  let banner: {
    variant: BannerVariant;
    message: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null = null;
  if (target) {
    if (nearest.isOffline) {
      banner = { variant: 'offline', message: COPY.states.offline };
    } else if (heading.hasHeading && heading.needsCalibration) {
      banner = {
        variant: 'calibration',
        message: COPY.states.calibrationBanner,
        actionLabel: COPY.states.calibrationAction,
        onAction: () => setCalibrationOpen(true),
      };
    } else if (location.accuracy !== null && location.accuracy > LOW_ACCURACY_M) {
      banner = { variant: 'lowAccuracy', message: COPY.states.lowAccuracy };
    } else if (nearest.isStale && nearest.fetchState === 'searching') {
      banner = { variant: 'stale', message: COPY.states.updating };
    }
  }

  const lubberSize = 14;
  const showCalibrationWobble = banner?.variant === 'calibration';

  return (
    <>
      <ParchmentScreen scroll={shouldScroll} contentStyle={styles.page}>
        <CompassHeader onSettingsPress={goToSettings} />

        <Text maxFontSizeMultiplier={1.4} style={[styles.hintLine, { color: alignedFlash && target && !isArrived ? colors.red : colors.inkMuted }]}>
          {topHint}
        </Text>

        <View style={styles.bannerSlot}>
          {banner ? (
            <StatusBanner
              variant={banner.variant}
              message={banner.message}
              actionLabel={banner.actionLabel}
              onAction={banner.onAction}
            />
          ) : null}
        </View>

        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={dialAccessibilityLabel}
          style={[styles.dialWrap, { width: dialSize, height: dialSize + lubberSize }]}
        >
          <View style={[styles.lubber, { borderTopColor: colors.ink }]} />
          <View style={[styles.dialStack, { width: dialSize, height: dialSize }]}>
            <CompassDial
              size={dialSize}
              headingUnwrapped={heading.headingUnwrapped}
              dimmed={dialDimmed}
            />
            <Needle
              size={dialSize}
              headingUnwrapped={heading.headingUnwrapped}
              bearingUnwrapped={bearingUnwrapped}
              mode={needleMode}
              wobble={showCalibrationWobble}
            />
          </View>
        </View>

        <DirectionHint
          text={
            target && !isArrived
              ? heading.hasHeading
                ? directionHintText
                : heading.error ?? COPY.location.headingWaiting
              : ''
          }
        />

        <View style={styles.bottomSection}>
          {target ? (
            <>
              <ScrollCard style={styles.storeCard}>
                <Text
                  maxFontSizeMultiplier={1.3}
                  numberOfLines={2}
                  ellipsizeMode="tail"
                  style={[styles.storeName, { color: colors.ink }]}
                >
                  {target.store.name}
                </Text>
                <DistanceReadout distance={target.distance} units={units} />
                {target.status.kind !== 'unknown' ? (
                  <Badge
                    kind={target.status.kind}
                    label={
                      target.store.businessStatus === 'CLOSED_TEMPORARILY'
                        ? target.status.label
                        : undefined
                    }
                    style={styles.badge}
                  />
                ) : null}
              </ScrollCard>
              <InkButton
                title={isArrived ? COPY.openChartArrived : COPY.openChart}
                onPress={goToDetails}
              />
            </>
          ) : noFixTimedOut ? (
            <ScrollCard style={styles.storeCard}>
              <BodyText style={styles.center}>{COPY.location.noFix}</BodyText>
              <InkButton
                title={COPY.states.tryAgain}
                onPress={() => void tryAgainPermission()}
                variant="secondary"
              />
            </ScrollCard>
          ) : noResultError || noResultLimited ? (
            <ScrollCard style={styles.storeCard}>
              <BodyText style={[styles.center, { color: usageExhausted ? colors.ink : colors.red }]}>
                {topHint}
              </BodyText>
              <InkButton
                title={COPY.states.tryAgain}
                onPress={nearest.refresh}
                variant="secondary"
              />
            </ScrollCard>
          ) : noResultDesert ? (
            <ScrollCard style={styles.storeCard}>
              <BodyText style={styles.center}>{COPY.states.desert}</BodyText>
              <InkButton
                title={COPY.states.lookAgain}
                onPress={nearest.refresh}
                variant="secondary"
              />
            </ScrollCard>
          ) : (
            <ScrollCard style={styles.storeCard}>
              <BodyText style={styles.center}>{topHint}</BodyText>
            </ScrollCard>
          )}
        </View>

        <FooterCredit providers={target?.store.attributions} showHoursNote={Boolean(target)} />

        {__DEV__ ? (
          <Link href="/debug" asChild>
            <Pressable accessibilityRole="button" style={styles.devLink}>
              <Text style={[styles.devLinkText, { color: colors.inkMuted }]}>Debug sensors</Text>
            </Pressable>
          </Link>
        ) : null}

        <CalibrationSheet
          visible={calibrationOpen}
          needsCalibration={heading.needsCalibration}
          onDismiss={() => setCalibrationOpen(false)}
        />
      </ParchmentScreen>
      <ArrivalLayer triggerKey={confettiKey} />
    </>
  );
}

const styles = StyleSheet.create({
  page: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 10,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  permissionPage: {
    justifyContent: 'center',
    alignItems: 'center',
    gap: 20,
  },
  buttonStack: {
    width: '100%',
    gap: 10,
  },
  header: {
    width: '100%',
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerSpacer: {
    width: 48,
  },
  gearButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gearIcon: {
    fontSize: 28,
    lineHeight: 32,
  },
  hintLine: {
    fontFamily: FONT_FAMILY.bodyItalic,
    fontSize: FONT_SIZES.hint,
    lineHeight: 22,
    minHeight: 24,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  bannerSlot: {
    width: '100%',
    minHeight: 4,
  },
  dialWrap: {
    alignItems: 'center',
    justifyContent: 'flex-start',
    marginVertical: 4,
  },
  lubber: {
    width: 0,
    height: 0,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginBottom: 4,
  },
  dialStack: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomSection: {
    width: '100%',
    gap: 12,
  },
  storeCard: {
    width: '100%',
    alignItems: 'center',
    gap: 6,
  },
  storeName: {
    fontFamily: FONT_FAMILY.display,
    fontSize: FONT_SIZES.h2,
    lineHeight: 34,
    textAlign: 'center',
  },
  badge: {
    alignSelf: 'center',
    marginTop: 2,
  },
  center: {
    textAlign: 'center',
  },
  devLink: {
    minHeight: 32,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  devLinkText: {
    fontFamily: FONT_FAMILY.body,
    fontSize: FONT_SIZES.caption,
    textDecorationLine: 'underline',
  },
});
