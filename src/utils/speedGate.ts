import {
  DRIVING_HOLD_MS,
  DRIVING_RESUME_MS,
  DRIVING_SPEED_MPS,
} from '@/constants/config';

export interface SpeedGateSnapshot {
  isDriving: boolean;
  isPaused: boolean;
  passengerActive: boolean;
}

/**
 * Pure state machine for the driving safety gate (section 8.3 & 9.6):
 * - Speed null, negative, or non-finite => unknown (not driving).
 * - Speed > DRIVING_SPEED_MPS continuously for DRIVING_HOLD_MS => driving.
 * - Speed <= DRIVING_SPEED_MPS continuously for DRIVING_RESUME_MS => not driving.
 * - Passenger override suppresses pause while nowMs < passengerUntil.
 */
export class SpeedGateMachine {
  private isDriving = false;
  private fastSince: number | null = null;
  private slowSince: number | null = null;

  constructor(
    private readonly speedLimitMps = DRIVING_SPEED_MPS,
    private readonly holdMs = DRIVING_HOLD_MS,
    private readonly resumeMs = DRIVING_RESUME_MS,
  ) {}

  update(
    speedMps: number | null,
    nowMs: number,
    passengerUntil?: number,
  ): SpeedGateSnapshot {
    const validSpeed =
      speedMps !== null && Number.isFinite(speedMps) && speedMps >= 0 ? speedMps : null;
    const isFast = validSpeed !== null && validSpeed > this.speedLimitMps;

    if (!this.isDriving) {
      this.slowSince = null;
      if (isFast) {
        if (this.fastSince === null) this.fastSince = nowMs;
        if (nowMs - this.fastSince >= this.holdMs) {
          this.isDriving = true;
          this.fastSince = null;
        }
      } else {
        this.fastSince = null;
      }
    } else {
      this.fastSince = null;
      if (!isFast) {
        if (this.slowSince === null) this.slowSince = nowMs;
        if (nowMs - this.slowSince >= this.resumeMs) {
          this.isDriving = false;
          this.slowSince = null;
        }
      } else {
        this.slowSince = null;
      }
    }

    const passengerActive = passengerUntil !== undefined && nowMs < passengerUntil;
    return {
      isDriving: this.isDriving,
      isPaused: this.isDriving && !passengerActive,
      passengerActive,
    };
  }

  hasPendingTransition(): boolean {
    return this.fastSince !== null || this.slowSince !== null;
  }

  reset(): void {
    this.isDriving = false;
    this.fastSince = null;
    this.slowSince = null;
  }
}
