import { COPY } from '@/constants/copy';
import type { Units } from '@/store/settings';
import { shortestDelta } from '@/utils/angles';
import { normalize360 } from '@/utils/geo';

const METERS_PER_MILE = 1609.344;
const METERS_PER_FOOT = 0.3048;

export const CARDINAL_POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
export type CardinalPoint = (typeof CARDINAL_POINTS)[number];

/** Format a distance in meters according to the selected unit system (section 6.7). */
export function formatDistance(meters: number, units: Units): string {
  const safeMeters = Number.isFinite(meters) && meters > 0 ? meters : 0;

  if (units === 'imperial') {
    const miles = safeMeters / METERS_PER_MILE;
    if (miles < 0.1) {
      const feet = Math.round(safeMeters / METERS_PER_FOOT / 50) * 50;
      return `${feet} ft`;
    }
    if (miles < 9.95) {
      return `${miles.toFixed(1)} mi`;
    }
    return `${Math.round(miles)} mi`;
  }

  if (safeMeters < 1_000) {
    const rounded = Math.round(safeMeters / 10) * 10;
    if (rounded >= 1_000) {
      return '1.0 km';
    }
    return `${rounded} m`;
  }
  const km = safeMeters / 1_000;
  if (km < 9.95) {
    return `${km.toFixed(1)} km`;
  }
  return `${Math.round(km)} km`;
}

/** Eight-point compass direction in 45° buckets centered on each direction. */
export function cardinalDirection(degrees: number): CardinalPoint {
  const normalized = normalize360(degrees);
  const index = Math.floor(((normalized + 22.5) % 360) / 45);
  return CARDINAL_POINTS[index] ?? 'N';
}

/** Direction hint for a relative angle in degrees (0 = straight ahead). */
export function getDirectionHint(relativeAngleDeg: number): string {
  const delta = shortestDelta(0, relativeAngleDeg);
  const absDelta = Math.abs(delta);
  if (absDelta <= 10) return COPY.directionHints.straight;
  if (absDelta > 135) return COPY.directionHints.behind;
  if (delta > 0) {
    return delta <= 45 ? COPY.directionHints.slightRight : COPY.directionHints.right;
  }
  return delta >= -45 ? COPY.directionHints.slightLeft : COPY.directionHints.left;
}

/** Playful distance hint copy from section 9.10. */
export function getDistanceHint(distanceMeters: number): string {
  if (distanceMeters >= 20_000) return COPY.distanceHints.far;
  if (distanceMeters >= 5_000) return COPY.distanceHints.mediumFar;
  if (distanceMeters >= 1_000) return COPY.distanceHints.medium;
  if (distanceMeters >= 300) return COPY.distanceHints.close;
  if (distanceMeters >= 30) return COPY.distanceHints.veryClose;
  return COPY.distanceHints.arrived;
}
