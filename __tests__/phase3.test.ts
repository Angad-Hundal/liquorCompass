jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import { cacheEntryCoversUser } from '@/services/cache';
import { clearCache, loadCacheEntries, saveCacheEntry } from '@/services/cache';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { normalizeElements } from '@/services/normalize';
import { getOpenStatus } from '@/services/openingHours';
import { buildOverpassQuery, fetchOverpassElements, resetOverpassStateForTests } from '@/services/overpass';
import { pickTarget } from '@/utils/selection';
import type { Store } from '@/utils/types';

const s = (id: string, lat: number, openingHours?: string): Store => ({ id, name: id, lat, lng: 0, ...(openingHours ? { openingHours } : {}) });

describe('Phase 3 normalization and selection', () => {
  it('normalizes nodes and centered ways, and excludes unusable elements', () => {
    expect(normalizeElements([
      { type: 'node', id: 1, lat: 52, lon: -106, tags: { brand: '  Local Spirits  ', 'addr:street': 'Main', 'addr:housenumber': '12', 'addr:city': 'Saskatoon' } },
      { type: 'way', id: 2, center: { lat: 52.00001, lon: -106 }, tags: { name: 'Local Spirits' } },
      { type: 'node', id: 3, lat: 52, lon: -106, tags: { name: 'Private', access: 'private' } },
      { type: 'node', id: 4, lat: 92, lon: 0, tags: { name: 'Invalid' } },
    ])).toEqual([{ id: 'node/1', name: 'Local Spirits', lat: 52, lng: -106, address: '12 Main, Saskatoon' }]);
  });

  it('falls back through translated name, brand, operator, then generic label', () => {
    const result = normalizeElements([
      { type: 'node', id: 1, lat: 0, lon: 0, tags: { 'name:en': 'English' } },
      { type: 'node', id: 2, lat: 0, lon: 1, tags: { brand: 'Brand' } },
      { type: 'node', id: 3, lat: 0, lon: 2, tags: { operator: 'Operator' } },
      { type: 'node', id: 4, lat: 0, lon: 3, tags: {} },
    ]);
    expect(result.map((store) => store.name)).toEqual(['English', 'Brand', 'Operator', 'Liquor store']);
  });

  it('keeps unknown hours eligible and switches only when the new store is clearly closer', () => {
    const now = new Date('2026-12-16T15:00:00');
    expect(pickTarget({ lat: 0, lng: 0 }, [s('unknown', 0.001), s('closed', 0.0001, 'off')], { includeClosed: false, currentId: null, now })?.store.id).toBe('unknown');
    expect(pickTarget({ lat: 0, lng: 0 }, [s('current', 0.01), s('slightly', 0.009)], { includeClosed: true, currentId: 'current', now })?.store.id).toBe('current');
    expect(pickTarget({ lat: 0, lng: 0 }, [s('current', 0.01), s('gain', 0.008)], { includeClosed: true, currentId: 'current', now })?.store.id).toBe('gain');
  });
});

describe('Phase 3 opening hours', () => {
  const store = s('hours', 52.1332, 'Mo-Sa 10:00-21:00; Su 12:00-18:00');
  it('reports open and close time using the supplied clock', () => {
    const status = getOpenStatus(store, new Date('2026-12-16T15:00:00'), 'CA');
    expect(status.kind).toBe('open'); expect(status.closesAt?.getHours()).toBe(21);
  });
  it('returns unknown for missing and invalid hours', () => {
    expect(getOpenStatus(s('none', 0)).kind).toBe('unknown');
    expect(getOpenStatus(s('bad', 0, 'by appointment'), new Date('2026-12-16T15:00:00')).kind).toBe('unknown');
  });
});

describe('Phase 3 cache and Overpass', () => {
  it('uses the conservative cache coverage rule', () => {
    const entry = { v: 1 as const, centerLat: 0, centerLng: 0, radius: 2_000, fetchedAt: 1, stores: [] };
    expect(cacheEntryCoversUser(entry, { lat: 0, lng: 0 }, 1_000)).toBe(true);
    expect(cacheEntryCoversUser(entry, { lat: 0, lng: 0 }, 2_001)).toBe(false);
    expect(cacheEntryCoversUser(entry, { lat: 0, lng: 0 }, null)).toBe(false);
  });

  it('maintains a five entry LRU cache and discards corrupt data', async () => {
    await clearCache();
    for (let i = 0; i < 6; i++) await saveCacheEntry({ v: 1, centerLat: i, centerLng: 0, radius: 2_000, fetchedAt: i, stores: [] });
    expect(await loadCacheEntries()).toHaveLength(5);
    expect((await loadCacheEntries())[0].centerLat).toBe(5);
    await AsyncStorage.setItem('lc:cache:v1', '{bad json');
    expect(await loadCacheEntries()).toEqual([]);
  });

  it('builds the radius query with fixed precision and longer timeout for rural searches', () => {
    expect(buildOverpassQuery({ lat: 52.123456, lng: -106.987654 }, 2_000)).toContain('[out:json][timeout:15]');
    expect(buildOverpassQuery({ lat: 52.123456, lng: -106.987654 }, 75_000)).toContain('[out:json][timeout:25]');
    expect(buildOverpassQuery({ lat: 52.123456, lng: -106.987654 }, 2_000)).toContain('52.12346,-106.98765');
  });

  it('fails over when the first endpoint returns malformed JSON', async () => {
    resetOverpassStateForTests();
    const fetchMock = jest.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({ ok: true, json: async () => { throw new Error('invalid'); } } as unknown as Response)
      .mockResolvedValueOnce({ ok: true, json: async () => ({ elements: [] }) } as unknown as Response);
    await expect(fetchOverpassElements({ lat: 0, lng: 0 }, 2_000)).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    fetchMock.mockRestore(); resetOverpassStateForTests();
  });
});
