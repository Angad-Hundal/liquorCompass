import AsyncStorage from '@react-native-async-storage/async-storage';
import { CACHE_MAX_ENTRIES, CACHE_STORAGE_KEY, CACHE_TTL_MS } from '@/constants/config';
import { haversineDistance } from '@/utils/geo';
import type { LatLng, Store } from '@/utils/types';

export interface CacheEntry { v: 1; centerLat: number; centerLng: number; radius: number; fetchedAt: number; stores: Store[] }
type Storage = Pick<typeof AsyncStorage, 'getItem' | 'setItem' | 'removeItem'>;
function validEntry(value: unknown): value is CacheEntry {
  if (!value || typeof value !== 'object') return false;
  const e = value as CacheEntry;
  return e.v === 1 && Number.isFinite(e.centerLat) && Number.isFinite(e.centerLng) && Number.isFinite(e.radius) && Number.isFinite(e.fetchedAt) && Array.isArray(e.stores);
}
export async function loadCacheEntries(storage: Storage = AsyncStorage): Promise<CacheEntry[]> {
  try {
    const raw = await storage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.some((entry) => !validEntry(entry))) { await storage.removeItem(CACHE_STORAGE_KEY); return []; }
    return (parsed as CacheEntry[]).slice(0, CACHE_MAX_ENTRIES);
  } catch { await storage.removeItem(CACHE_STORAGE_KEY).catch(() => undefined); return []; }
}
export async function saveCacheEntry(entry: CacheEntry, storage: Storage = AsyncStorage): Promise<void> {
  const old = await loadCacheEntries(storage);
  const next = [entry, ...old.filter((item) => !(item.centerLat === entry.centerLat && item.centerLng === entry.centerLng && item.radius === entry.radius))].slice(0, CACHE_MAX_ENTRIES);
  await storage.setItem(CACHE_STORAGE_KEY, JSON.stringify(next));
}
export async function touchCacheEntry(entry: CacheEntry, storage: Storage = AsyncStorage): Promise<void> {
  const old = await loadCacheEntries(storage);
  const key = (item: CacheEntry) => item.centerLat === entry.centerLat && item.centerLng === entry.centerLng && item.radius === entry.radius;
  const found = old.find(key);
  if (found) await storage.setItem(CACHE_STORAGE_KEY, JSON.stringify([found, ...old.filter((item) => !key(item))].slice(0, CACHE_MAX_ENTRIES)));
}
export async function clearCache(storage: Storage = AsyncStorage) { await storage.removeItem(CACHE_STORAGE_KEY); }
export function cacheEntryCoversUser(entry: CacheEntry, user: LatLng, nearestEligibleDistance: number | null): boolean {
  return nearestEligibleDistance !== null && haversineDistance(user, { lat: entry.centerLat, lng: entry.centerLng }) + nearestEligibleDistance <= entry.radius;
}
export function isCacheFresh(entry: CacheEntry, now = Date.now()) { return now - entry.fetchedAt < CACHE_TTL_MS; }
