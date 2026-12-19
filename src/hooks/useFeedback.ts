import { useCallback, useEffect, useRef } from 'react';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { ALIGN_HAPTIC_COOLDOWN_MS } from '@/constants/config';
import { playFanfare, playPing, releaseAudio } from '@/services/audio';
import { useSettingsStore } from '@/store/settings';

export function useFeedback() {
  const soundEnabled = useSettingsStore((state) => state.sound);
  const hapticsEnabled = useSettingsStore((state) => state.haptics);

  const focusedRef = useRef(false);
  const lastAlignAtRef = useRef(0);
  const soundRef = useRef(soundEnabled);
  const hapticsRef = useRef(hapticsEnabled);

  useEffect(() => {
    soundRef.current = soundEnabled;
    hapticsRef.current = hapticsEnabled;
  }, [hapticsEnabled, soundEnabled]);

  useFocusEffect(
    useCallback(() => {
      focusedRef.current = true;
      return () => {
        focusedRef.current = false;
        releaseAudio();
      };
    }, []),
  );

  const triggerAligned = useCallback(() => {
    if (!focusedRef.current) return;
    const now = Date.now();
    if (now - lastAlignAtRef.current < ALIGN_HAPTIC_COOLDOWN_MS) return;
    lastAlignAtRef.current = now;

    if (hapticsRef.current) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    if (soundRef.current) {
      void playPing();
    }
  }, []);

  const triggerArrived = useCallback(() => {
    if (!focusedRef.current) return;
    if (hapticsRef.current) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    if (soundRef.current) {
      void playFanfare();
    }
  }, []);

  const triggerTargetSwitch = useCallback(() => {
    if (!focusedRef.current) return;
    if (hapticsRef.current) {
      void Haptics.selectionAsync().catch(() => {});
    }
  }, []);

  return { triggerAligned, triggerArrived, triggerTargetSwitch };
}
