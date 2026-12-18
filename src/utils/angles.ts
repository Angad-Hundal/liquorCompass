import { normalize360 } from './geo';

/** Signed shortest rotation from `from` to `to`, in [-180, 180]. */
export const shortestDelta = (from: number, to: number) =>
  ((((to - from + 540) % 360) + 360) % 360) - 180;

/** Keep an angle continuous so animated rotations never take the long way around. */
export const nextUnwrapped = (previousUnwrapped: number, newDegrees: number) =>
  previousUnwrapped + shortestDelta(previousUnwrapped, newDegrees);

/** Direction of a target relative to the direction the phone is pointing. */
export const relativeAngle = (bearing: number, heading: number) =>
  normalize360(bearing - heading);
