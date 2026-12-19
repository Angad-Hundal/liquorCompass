import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DRIVING_HOLD_MS,
  DRIVING_RESUME_MS,
  DRIVING_SPEED_MPS,
  PASSENGER_OVERRIDE_MS,
} from '@/constants/config';
import { useSettingsStore } from '@/store/settings';
import { SpeedGateMachine, type SpeedGateSnapshot } from '@/utils/speedGate';

const TICK_MS = 1_000;

export function useSpeedGate(speedMps: number | null) {
  const passengerUntil = useSettingsStore((state) => state.passengerUntil);
  const setPassengerUntil = useSettingsStore((state) => state.setPassengerUntil);

  const machineRef = useRef(
    new SpeedGateMachine(DRIVING_SPEED_MPS, DRIVING_HOLD_MS, DRIVING_RESUME_MS),
  );
  const speedRef = useRef<number | null>(speedMps);
  const passengerUntilRef = useRef<number | undefined>(passengerUntil);

  const [snapshot, setSnapshot] = useState<SpeedGateSnapshot>({
    isDriving: false,
    isPaused: false,
    passengerActive: false,
  });

  useEffect(() => {
    speedRef.current = speedMps;
    passengerUntilRef.current = passengerUntil;
    const immediate = setTimeout(() => {
      const next = machineRef.current.update(speedRef.current, Date.now(), passengerUntilRef.current);
      setSnapshot((prev) =>
        prev.isDriving === next.isDriving &&
        prev.isPaused === next.isPaused &&
        prev.passengerActive === next.passengerActive
          ? prev
          : next,
      );
    }, 0);
    return () => clearTimeout(immediate);
  }, [passengerUntil, speedMps]);

  // Periodically evaluate hold, resume, and passenger-override expiry timers.
  useEffect(() => {
    const timer = setInterval(() => {
      const next = machineRef.current.update(
        speedRef.current,
        Date.now(),
        passengerUntilRef.current,
      );
      setSnapshot((prev) =>
        prev.isDriving === next.isDriving &&
        prev.isPaused === next.isPaused &&
        prev.passengerActive === next.passengerActive
          ? prev
          : next,
      );
    }, TICK_MS);
    return () => clearInterval(timer);
  }, []);

  const overrideAsPassenger = useCallback(() => {
    const until = Date.now() + PASSENGER_OVERRIDE_MS;
    passengerUntilRef.current = until;
    setPassengerUntil(until);
    const next = machineRef.current.update(speedRef.current, Date.now(), until);
    setSnapshot(next);
  }, [setPassengerUntil]);

  return {
    ...snapshot,
    overrideAsPassenger,
  };
}
