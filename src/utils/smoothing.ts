import { normalize360 } from './geo';

const toRad = (degrees: number) => (degrees * Math.PI) / 180;
const toDeg = (radians: number) => (radians * 180) / Math.PI;

/** Exponential smoothing over unit vectors, avoiding the 359°/1° averaging trap. */
export class HeadingSmoother {
  private x = 0;
  private y = 0;
  private ready = false;

  constructor(private readonly alpha = 0.25) {
    if (!(alpha > 0 && alpha <= 1)) throw new RangeError('alpha must be in (0, 1]');
  }

  push(degrees: number): number {
    if (!Number.isFinite(degrees)) {
      throw new RangeError('heading must be a finite number');
    }

    const radians = toRad(degrees);
    const cosine = Math.cos(radians);
    const sine = Math.sin(radians);
    if (!this.ready) {
      this.x = cosine;
      this.y = sine;
      this.ready = true;
    } else {
      this.x += this.alpha * (cosine - this.x);
      this.y += this.alpha * (sine - this.y);
    }
    return normalize360(toDeg(Math.atan2(this.y, this.x)));
  }

  reset() {
    this.x = 0;
    this.y = 0;
    this.ready = false;
  }
}
