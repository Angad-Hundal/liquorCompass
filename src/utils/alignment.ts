import { ALIGN_ENTER_DEG, ALIGN_EXIT_DEG, SHAKE_THRESHOLD_G } from '@/constants/config';
import { shortestDelta } from '@/utils/angles';

/**
 * Hysteresis for compass alignment (section 6.6):
 * enters when |delta| < 5°, exits when |delta| > 8°.
 */
export function isWithinAlignment(wasAligned: boolean, relativeAngleDeg: number): boolean {
  const absDelta = Math.abs(shortestDelta(0, relativeAngleDeg));
  return wasAligned ? absDelta <= ALIGN_EXIT_DEG : absDelta < ALIGN_ENTER_DEG;
}

/** Acceleration vector magnitude in g-units. */
export function accelerationMagnitude(x: number, y: number, z: number): number {
  return Math.sqrt(x * x + y * y + z * z);
}

/** Tracks double-spike shake detection (above 1.8 g twice within 600 ms, 10 s cooldown). */
export class ShakeDetector {
  private lastSpikeAt: number | null = null;
  private lastTriggeredAt = -Infinity;

  constructor(
    private readonly thresholdG = SHAKE_THRESHOLD_G,
    private readonly windowMs = 600,
    private readonly cooldownMs = 10_000,
  ) {}

  sample(magnitudeG: number, nowMs: number): boolean {
    if (magnitudeG <= this.thresholdG) return false;
    if (nowMs - this.lastTriggeredAt < this.cooldownMs) return false;

    if (this.lastSpikeAt !== null && nowMs - this.lastSpikeAt <= this.windowMs) {
      // Avoid counting the same continuous acceleration burst twice if within 120 ms.
      if (nowMs - this.lastSpikeAt >= 120) {
        this.lastSpikeAt = null;
        this.lastTriggeredAt = nowMs;
        return true;
      }
      return false;
    }

    this.lastSpikeAt = nowMs;
    return false;
  }

  reset(): void {
    this.lastSpikeAt = null;
  }
}
