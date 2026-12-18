import { STORE_DEDUPE_DISTANCE_M } from '@/constants/config';
import { haversineDistance } from '@/utils/geo';
import type { Store } from '@/utils/types';

export interface OverpassElement {
  type?: string; id?: number; lat?: number; lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string | undefined>;
}
const first = (...values: (string | undefined)[]) => values.find((v) => typeof v === 'string' && v.trim())?.trim();
function elementToStore(element: OverpassElement): Store | null {
  const tags = element.tags ?? {};
  if (!element.type || !Number.isInteger(element.id) || tags['disused:shop'] || tags['abandoned:shop'] || tags.access === 'private') return null;
  const lat = element.type === 'node' ? element.lat : element.center?.lat;
  const lng = element.type === 'node' ? element.lon : element.center?.lon;
  if (lat === undefined || lng === undefined || !Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  const street = [tags['addr:housenumber'], tags['addr:street']].filter((v) => v?.trim()).join(' ');
  const address = [street, tags['addr:city']].filter(Boolean).join(', ') || first(tags['addr:full']);
  return {
    id: `${element.type}/${element.id}`,
    name: first(tags.name, tags['name:en'], tags.brand, tags.operator) ?? 'Liquor store',
    lat, lng,
    ...(address ? { address } : {}),
    ...(first(tags.opening_hours) ? { openingHours: first(tags.opening_hours) } : {}),
    ...(first(tags.phone, tags['contact:phone']) ? { phone: first(tags.phone, tags['contact:phone']) } : {}),
    ...(first(tags.website, tags['contact:website']) ? { website: first(tags.website, tags['contact:website']) } : {}),
  };
}
export function normalizeElements(elements: OverpassElement[]): Store[] {
  const entries = elements.map((element) => ({ store: elementToStore(element), tagCount: Object.keys(element.tags ?? {}).length }))
    .filter((e): e is { store: Store; tagCount: number } => e.store !== null)
    .sort((a, b) => b.tagCount - a.tagCount);
  const kept: { store: Store; tagCount: number }[] = [];
  for (const entry of entries) {
    const duplicate = kept.find(({ store }) => store.name.toLocaleLowerCase() === entry.store.name.toLocaleLowerCase() && haversineDistance(store, entry.store) <= STORE_DEDUPE_DISTANCE_M);
    if (!duplicate) kept.push(entry);
  }
  return kept.map(({ store }) => store);
}
