import { PLACES_MAX_RESULTS, SEARCH_RADII_M, SEARCH_REQUEST_BUDGET } from '@/constants/config';
import { fetchNearby, PlacesError } from '@/services/places';
import { haversineDistance } from '@/utils/geo';
import { eligibleCandidates } from '@/utils/selection';
import type { LatLng, Store } from '@/utils/types';

const EARTH_RADIUS_M = 6_371_008.8;
const MIN_CELL_HALF_M = 125;
interface Cell { east: number; north: number; half: number }
function offset(origin: LatLng, east: number, north: number): LatLng {
  const distance = Math.hypot(east, north);
  if (!distance) return origin;
  const angle = Math.atan2(east, north);
  const arc = distance / EARTH_RADIUS_M;
  const lat = origin.lat * Math.PI / 180;
  const lng = origin.lng * Math.PI / 180;
  const nextLat = Math.asin(Math.sin(lat) * Math.cos(arc) + Math.cos(lat) * Math.sin(arc) * Math.cos(angle));
  const nextLng = lng + Math.atan2(Math.sin(angle) * Math.sin(arc) * Math.cos(lat), Math.cos(arc) - Math.sin(lat) * Math.sin(nextLat));
  return { lat: nextLat * 180 / Math.PI, lng: ((nextLng * 180 / Math.PI + 540) % 360) - 180 };
}
function children(cell: Cell): Cell[] {
  const half = cell.half / 2;
  return [-1, 1].flatMap((x) => [-1, 1].map((y) => ({ east: cell.east + x * half, north: cell.north + y * half, half })));
}
export interface SearchResult { stores: Store[]; radius: number; limited: boolean; requestCount: number }
export async function searchStores(
  point: LatLng, includeClosed: boolean, signal: AbortSignal,
  progress: (radius: number, count: number) => void,
): Promise<SearchResult> {
  let requestCount = 0;
  const found = new Map<string, Store>();
  for (const radius of SEARCH_RADII_M) {
    if (requestCount >= SEARCH_REQUEST_BUDGET) return { stores: [...found.values()], radius, limited: true, requestCount };
    const request = async (center: LatLng, searchRadius: number) => {
      let result: Awaited<ReturnType<typeof fetchNearby>>;
      for (let attempt = 0; ; attempt++) {
        progress(radius, ++requestCount);
        try { result = await fetchNearby(center, searchRadius, signal); break; }
        catch (error) {
          const transient = error instanceof PlacesError && ['NETWORK', 'TIMEOUT', 'RATE_LIMITED'].includes(error.failure.code);
          if (!transient || attempt > 0 || signal.aborted || requestCount >= SEARCH_REQUEST_BUDGET) throw error;
          await new Promise((resolve) => setTimeout(resolve, 1_000));
          if (signal.aborted) throw new PlacesError({ code: 'ABORTED', message: 'Search cancelled.' });
        }
      }
      for (const store of result.stores) {
        if (haversineDistance(point, store) <= radius) found.set(store.id, store);
      }
      return result.count;
    };
    const count = await request(point, radius);
    const eligible = () => eligibleCandidates(point, [...found.values()], { includeClosed, now: new Date() }).length > 0;
    if (eligible()) return { stores: [...found.values()], radius, limited: false, requestCount };
    if (count >= PLACES_MAX_RESULTS) {
      const pending = children({ east: 0, north: 0, half: radius });
      let limited = false;
      while (pending.length) {
        if (requestCount >= SEARCH_REQUEST_BUDGET) { limited = true; break; }
        pending.sort((a, b) => Math.hypot(b.east, b.north) - Math.hypot(a.east, a.north));
        const cell = pending.pop()!;
        const cellCount = await request(offset(point, cell.east, cell.north), Math.min(50_000, cell.half * Math.SQRT2));
        if (cellCount >= PLACES_MAX_RESULTS) {
          if (cell.half <= MIN_CELL_HALF_M) limited = true;
          else pending.push(...children(cell));
        }
      }
      if (limited || eligible()) return { stores: [...found.values()], radius, limited, requestCount };
    }
  }
  return { stores: [...found.values()], radius: SEARCH_RADII_M[SEARCH_RADII_M.length - 1], limited: false, requestCount };
}
