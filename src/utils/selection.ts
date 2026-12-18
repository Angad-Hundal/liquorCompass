import { STICKY_MIN_GAIN_M, STICKY_RATIO } from '@/constants/config';
import { haversineDistance, initialBearing } from '@/utils/geo';
import { getOpenStatus } from '@/services/openingHours';
import type { Candidate, LatLng, Store } from '@/utils/types';

export function eligibleCandidates(user: LatLng, stores: Store[], opts: { includeClosed: boolean; now: Date; region?: string }): Candidate[] {
  return stores.map((store) => ({ store, distance: haversineDistance(user, store), bearing: initialBearing(user, store), status: getOpenStatus(store, opts.now, opts.region) }))
    .filter((candidate) => opts.includeClosed || candidate.status.kind !== 'closed')
    .sort((a, b) => a.distance - b.distance || a.store.id.localeCompare(b.store.id));
}
export function pickTarget(user: LatLng, stores: Store[], opts: { includeClosed: boolean; currentId: string | null; now: Date; region?: string }): Candidate | null {
  const eligible = eligibleCandidates(user, stores, opts);
  const best = eligible[0];
  if (!best) return null;
  const current = eligible.find((item) => item.store.id === opts.currentId);
  if (!current || best.store.id === current.store.id) return best;
  return best.distance <= current.distance * STICKY_RATIO && current.distance - best.distance >= STICKY_MIN_GAIN_M ? best : current;
}
