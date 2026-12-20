import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as Location from 'expo-location';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';
import {
  CALIBRATION_ACCURACY_MAX,
  E2E_MODE,
  HEADING_ALPHA,
  HEADING_MIN_DELTA_DEG,
  HEADING_MIN_INTERVAL_MS,
} from '@/constants/config';
import { COPY } from '@/constants/copy';
import { nextUnwrapped, shortestDelta } from '@/utils/angles';
import { normalize360 } from '@/utils/geo';
import { HeadingSmoother } from '@/utils/smoothing';

interface HeadingRefs {
  rawHeadingRef: React.MutableRefObject<number | null>;
  smoothedHeadingRef: React.MutableRefObject<number | null>;
  accuracyRef: React.MutableRefObject<number | null>;
}

interface HeadingResult extends HeadingRefs {
  heading: SharedValue<number>;
  headingUnwrapped: SharedValue<number>;
  hasHeading: boolean;
  needsCalibration: boolean;
  error: string | null;
}

export function useHeading(): HeadingResult {
  const heading = useSharedValue(0);
  const headingUnwrapped = useSharedValue(0);
  const [hasHeading, setHasHeading] = useState(E2E_MODE);
  const [needsCalibration, setNeedsCalibration] = useState(!E2E_MODE);
  const [error, setError] = useState<string | null>(null);

  const rawHeadingRef = useRef<number | null>(null);
  const smoothedHeadingRef = useRef<number | null>(null);
  const accuracyRef = useRef<number | null>(null);
  const smootherRef = useRef(new HeadingSmoother(HEADING_ALPHA));
  const subscriptionRef = useRef<Location.LocationSubscription | null>(null);
  const focusedRef = useRef(false);
  const appStateRef = useRef<AppStateStatus>((AppState.currentState ?? 'active') as AppStateStatus);
  const lifecycleRef = useRef(0);
  const startingRef = useRef(false);
  const lastSampleAtRef = useRef(0);
  const hasHeadingRef = useRef(false);
  const calibrationRef = useRef(true);
  const unwrappedRef = useRef<number | null>(null);
  const retryHeadingRef = useRef<(() => void) | null>(null);

  const stopWatching = useCallback(() => {
    subscriptionRef.current?.remove();
    subscriptionRef.current = null;
  }, []);

  const startWatching = useCallback(async (lifecycle: number) => {
    if (E2E_MODE) {
      rawHeadingRef.current = 0;
      smoothedHeadingRef.current = 0;
      accuracyRef.current = 1;
      unwrappedRef.current = 0;
      hasHeadingRef.current = true;
      calibrationRef.current = false;
      setNeedsCalibration(false);
      setHasHeading(true);
      setError(null);
      return;
    }
    if (subscriptionRef.current || startingRef.current) return;
    startingRef.current = true;
    try {
      const subscription = await Location.watchHeadingAsync((sample) => {
        if (
          lifecycle !== lifecycleRef.current ||
          !focusedRef.current ||
          appStateRef.current !== 'active'
        ) return;

        const now = Date.now();
        const headingSample = Number.isFinite(sample.trueHeading) && sample.trueHeading >= 0
          ? sample.trueHeading
          : Number.isFinite(sample.magHeading) && sample.magHeading >= 0
            ? sample.magHeading
            : null;
        if (headingSample === null) return;

        rawHeadingRef.current = normalize360(headingSample);
        accuracyRef.current = Number.isFinite(sample.accuracy) ? sample.accuracy : null;
        if (accuracyRef.current !== null && accuracyRef.current >= 0) {
          const needsCalibration = accuracyRef.current <= CALIBRATION_ACCURACY_MAX;
          if (calibrationRef.current !== needsCalibration) {
            calibrationRef.current = needsCalibration;
            setNeedsCalibration(needsCalibration);
          }
        }

        if (now - lastSampleAtRef.current < HEADING_MIN_INTERVAL_MS) return;
        lastSampleAtRef.current = now;
        const smoothed = smootherRef.current.push(headingSample);
        const previous = smoothedHeadingRef.current;
        if (previous !== null && Math.abs(shortestDelta(previous, smoothed)) < HEADING_MIN_DELTA_DEG) return;

        smoothedHeadingRef.current = smoothed;
        heading.value = smoothed;
        if (unwrappedRef.current === null) {
          unwrappedRef.current = smoothed;
        } else {
          unwrappedRef.current = nextUnwrapped(unwrappedRef.current, smoothed);
        }
        headingUnwrapped.value = unwrappedRef.current;
        if (!hasHeadingRef.current) {
          hasHeadingRef.current = true;
          setHasHeading(true);
        }
      });

      if (
        lifecycle !== lifecycleRef.current ||
        !focusedRef.current ||
        appStateRef.current !== 'active'
      ) {
        subscription.remove();
        return;
      }
      subscriptionRef.current = subscription;
      setError(null);
    } catch {
      setError(COPY.location.headingError);
    } finally {
      startingRef.current = false;
      if (
        lifecycle !== lifecycleRef.current &&
        focusedRef.current &&
        appStateRef.current === 'active' &&
        !subscriptionRef.current
      ) {
        retryHeadingRef.current?.();
      }
    }
  }, [heading, headingUnwrapped]);

  useEffect(() => {
    retryHeadingRef.current = () => {
      void startWatching(lifecycleRef.current);
    };
    return () => {
      retryHeadingRef.current = null;
    };
  }, [startWatching]);

  useFocusEffect(
    useCallback(() => {
      focusedRef.current = true;
      smootherRef.current.reset();
      rawHeadingRef.current = null;
      smoothedHeadingRef.current = null;
      accuracyRef.current = null;
      lastSampleAtRef.current = 0;
      hasHeadingRef.current = false;
      unwrappedRef.current = null;
      calibrationRef.current = true;
      setHasHeading(false);
      setNeedsCalibration(true);
      setError(null);
      const lifecycle = ++lifecycleRef.current;
      if (appStateRef.current === 'active') void startWatching(lifecycle);

      const appStateSubscription = AppState.addEventListener('change', (nextState) => {
        appStateRef.current = nextState;
        const nextLifecycle = ++lifecycleRef.current;
        if (nextState === 'active') {
          void startWatching(nextLifecycle);
        } else {
          stopWatching();
        }
      });

      return () => {
        focusedRef.current = false;
        lifecycleRef.current += 1;
        appStateSubscription.remove();
        stopWatching();
      };
    }, [startWatching, stopWatching]),
  );

  return {
    heading,
    headingUnwrapped,
    hasHeading,
    needsCalibration,
    rawHeadingRef,
    smoothedHeadingRef,
    accuracyRef,
    error,
  };
}
