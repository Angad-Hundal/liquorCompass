import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as Location from 'expo-location';
import {
  E2E_MODE,
  GPS_DISTANCE_INTERVAL_M,
  GPS_TIME_INTERVAL_MS,
  NO_FIX_TIMEOUT_MS,
} from '@/constants/config';
import { E2E_LOCATION, E2E_SPEED_MPS } from '@/constants/e2e';
import { COPY } from '@/constants/copy';
import type { LatLng } from '@/utils/types';

export type LocationPermission = 'undetermined' | 'granted' | 'denied' | 'blocked';

interface PositionState {
  coords: LatLng | null;
  accuracy: number | null;
  speed: number | null;
}

function mapPermission(response: Location.LocationPermissionResponse): LocationPermission {
  if (response.granted) return 'granted';
  if (response.status === Location.PermissionStatus.UNDETERMINED) return 'undetermined';
  return response.canAskAgain ? 'denied' : 'blocked';
}

export function useLocation() {
  const [permission, setPermission] = useState<LocationPermission>(
    E2E_MODE ? 'granted' : 'undetermined',
  );
  const [servicesEnabled, setServicesEnabled] = useState<boolean | null>(
    E2E_MODE ? true : null,
  );
  const [position, setPosition] = useState<PositionState>(
    E2E_MODE
      ? { coords: E2E_LOCATION, accuracy: 8, speed: E2E_SPEED_MPS }
      : { coords: null, accuracy: null, speed: null },
  );
  const [hasFix, setHasFix] = useState(E2E_MODE);
  const [noFixTimedOut, setNoFixTimedOut] = useState(false);
  const [checkingPermission, setCheckingPermission] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const focusedRef = useRef(false);
  const appStateRef = useRef<AppStateStatus>((AppState.currentState ?? 'active') as AppStateStatus);
  const lifecycleRef = useRef(0);
  const watcherRef = useRef<Location.LocationSubscription | null>(null);
  const startingRef = useRef(false);
  const noFixTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasFixRef = useRef(false);
  const retryTrackingRef = useRef<(() => void) | null>(null);

  const clearNoFixTimer = useCallback(() => {
    if (noFixTimerRef.current) clearTimeout(noFixTimerRef.current);
    noFixTimerRef.current = null;
  }, []);

  const stopWatching = useCallback(() => {
    watcherRef.current?.remove();
    watcherRef.current = null;
    clearNoFixTimer();
  }, [clearNoFixTimer]);

  const readPermission = useCallback(async () => {
    if (E2E_MODE) {
      setPermission('granted');
      setServicesEnabled(true);
      setPosition({ coords: E2E_LOCATION, accuracy: 8, speed: E2E_SPEED_MPS });
      setHasFix(true);
      setCheckingPermission(false);
      setError(null);
      return { permission: 'granted' as const, servicesEnabled: true };
    }
    setCheckingPermission(true);
    try {
      const [response, enabled] = await Promise.all([
        Location.getForegroundPermissionsAsync(),
        Location.hasServicesEnabledAsync(),
      ]);
      const nextPermission = mapPermission(response);
      setPermission(nextPermission);
      setServicesEnabled(enabled);
      setError(null);
      return { permission: nextPermission, servicesEnabled: enabled };
    } catch {
      setError(COPY.location.locationError);
      setServicesEnabled(false);
      return { permission: 'undetermined' as const, servicesEnabled: false };
    } finally {
      setCheckingPermission(false);
    }
  }, []);

  const startWatching = useCallback(async (lifecycle: number) => {
    if (E2E_MODE) {
      setPermission('granted');
      setServicesEnabled(true);
      setPosition({ coords: E2E_LOCATION, accuracy: 8, speed: E2E_SPEED_MPS });
      setHasFix(true);
      setError(null);
      return;
    }
    if (watcherRef.current || startingRef.current) return;
    startingRef.current = true;
    try {
      const [response, enabled] = await Promise.all([
        Location.getForegroundPermissionsAsync(),
        Location.hasServicesEnabledAsync(),
      ]);
      const nextPermission = mapPermission(response);
      setPermission(nextPermission);
      setServicesEnabled(enabled);
      if (
        nextPermission !== 'granted' ||
        !enabled ||
        lifecycle !== lifecycleRef.current ||
        !focusedRef.current ||
        appStateRef.current !== 'active'
      ) return;

      const subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          distanceInterval: GPS_DISTANCE_INTERVAL_M,
          timeInterval: GPS_TIME_INTERVAL_MS,
        },
        (sample) => {
          if (
            lifecycle !== lifecycleRef.current ||
            !focusedRef.current ||
            appStateRef.current !== 'active'
          ) return;
          const nextPosition: PositionState = {
            coords: { lat: sample.coords.latitude, lng: sample.coords.longitude },
            accuracy: Number.isFinite(sample.coords.accuracy) ? sample.coords.accuracy : null,
            speed: sample.coords.speed !== null && Number.isFinite(sample.coords.speed) && sample.coords.speed >= 0
              ? sample.coords.speed
              : null,
          };
          hasFixRef.current = true;
          setPosition(nextPosition);
          setHasFix(true);
          setNoFixTimedOut(false);
          clearNoFixTimer();
        },
      );

      if (
        lifecycle !== lifecycleRef.current ||
        !focusedRef.current ||
        appStateRef.current !== 'active'
      ) {
        subscription.remove();
        return;
      }
      watcherRef.current = subscription;
      setNoFixTimedOut(false);
      if (!hasFixRef.current) {
        clearNoFixTimer();
        noFixTimerRef.current = setTimeout(() => {
          if (lifecycle === lifecycleRef.current) setNoFixTimedOut(true);
        }, NO_FIX_TIMEOUT_MS);
      }
      setError(null);
    } catch {
      setError(COPY.location.watchError);
    } finally {
      startingRef.current = false;
      if (
        lifecycle !== lifecycleRef.current &&
        focusedRef.current &&
        appStateRef.current === 'active' &&
        !watcherRef.current
      ) {
        retryTrackingRef.current?.();
      }
    }
  }, [clearNoFixTimer]);

  const checkAndStart = useCallback(async (lifecycle: number) => {
    const access = await readPermission();
    if (
      lifecycle === lifecycleRef.current &&
      access.permission === 'granted' &&
      access.servicesEnabled
    ) {
      await startWatching(lifecycle);
    }
  }, [readPermission, startWatching]);

  useEffect(() => {
    retryTrackingRef.current = () => {
      void checkAndStart(lifecycleRef.current);
    };
    return () => {
      retryTrackingRef.current = null;
    };
  }, [checkAndStart]);

  const requestPermission = useCallback(async () => {
    if (E2E_MODE) {
      setPermission('granted');
      setServicesEnabled(true);
      setPosition({ coords: E2E_LOCATION, accuracy: 8, speed: E2E_SPEED_MPS });
      setHasFix(true);
      return 'granted' as const;
    }
    setCheckingPermission(true);
    setError(null);
    try {
      const response = await Location.requestForegroundPermissionsAsync();
      const nextPermission = mapPermission(response);
      const enabled = await Location.hasServicesEnabledAsync();
      setPermission(nextPermission);
      setServicesEnabled(enabled);
      if (
        nextPermission === 'granted' &&
        enabled &&
        focusedRef.current &&
        appStateRef.current === 'active'
      ) {
        await startWatching(lifecycleRef.current);
      }
      return nextPermission;
    } catch {
      setError(COPY.location.requestError);
      return permission;
    } finally {
      setCheckingPermission(false);
    }
  }, [permission, startWatching]);

  const tryAgain = useCallback(async () => {
    const access = await readPermission();
    if (access.permission === 'blocked') return access.permission;
    return requestPermission();
  }, [readPermission, requestPermission]);

  useFocusEffect(
    useCallback(() => {
      focusedRef.current = true;
      const firstLifecycle = ++lifecycleRef.current;
      void checkAndStart(firstLifecycle);

      const appStateSubscription = AppState.addEventListener('change', (nextState) => {
        appStateRef.current = nextState;
        const lifecycle = ++lifecycleRef.current;
        if (nextState === 'active') {
          void checkAndStart(lifecycle);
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
    }, [checkAndStart, stopWatching]),
  );

  return {
    permission,
    servicesEnabled,
    coords: position.coords,
    accuracy: position.accuracy,
    speed: position.speed,
    hasFix,
    noFixTimedOut,
    checkingPermission,
    error,
    requestPermission,
    refreshPermission: readPermission,
    tryAgain,
  };
}
