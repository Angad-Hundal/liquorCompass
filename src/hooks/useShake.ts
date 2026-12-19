import { useCallback, useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Accelerometer } from 'expo-sensors';
import {
  SHAKE_COOLDOWN_MS,
  SHAKE_SAMPLE_INTERVAL_MS,
  SHAKE_THRESHOLD_G,
  SHAKE_WINDOW_MS,
} from '@/constants/config';
import { accelerationMagnitude, ShakeDetector } from '@/utils/alignment';

/**
 * Fires `onShake` when accelerometer magnitude exceeds ~1.8 g twice within 600 ms,
 * with a 10 s cooldown. Active only when the screen is focused and the app is active.
 */
export function useShake(onShake: () => void, enabled = true): void {
  const onShakeRef = useRef(onShake);
  const enabledRef = useRef(enabled);
  const detectorRef = useRef(
    new ShakeDetector(SHAKE_THRESHOLD_G, SHAKE_WINDOW_MS, SHAKE_COOLDOWN_MS),
  );
  const subscriptionRef = useRef<ReturnType<typeof Accelerometer.addListener> | null>(null);
  const appStateRef = useRef<AppStateStatus>((AppState.currentState ?? 'active') as AppStateStatus);

  useEffect(() => {
    onShakeRef.current = onShake;
    enabledRef.current = enabled;
  }, [enabled, onShake]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      detectorRef.current.reset();

      const stop = () => {
        subscriptionRef.current?.remove();
        subscriptionRef.current = null;
      };

      const start = async () => {
        if (subscriptionRef.current || cancelled || appStateRef.current !== 'active') return;
        try {
          const available = await Accelerometer.isAvailableAsync();
          if (!available || cancelled || appStateRef.current !== 'active') return;
          Accelerometer.setUpdateInterval(SHAKE_SAMPLE_INTERVAL_MS);
          subscriptionRef.current = Accelerometer.addListener(({ x, y, z }) => {
            if (!enabledRef.current) return;
            const magnitude = accelerationMagnitude(x, y, z);
            if (detectorRef.current.sample(magnitude, Date.now())) {
              onShakeRef.current();
            }
          });
        } catch {
          // Ignore on devices or simulators without accelerometer support.
        }
      };

      if (appStateRef.current === 'active') void start();

      const appSub = AppState.addEventListener('change', (nextState) => {
        appStateRef.current = nextState;
        if (nextState === 'active') {
          void start();
        } else {
          stop();
        }
      });

      return () => {
        cancelled = true;
        appSub.remove();
        stop();
      };
    }, []),
  );
}
