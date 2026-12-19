import { PlacesError, fetchNearby } from '@/services/places';
import { searchStores } from '@/services/search';
import type { Store } from '@/utils/types';

jest.mock('@/services/places', () => {
  const actual = jest.requireActual('@/services/places');
  return { ...actual, fetchNearby: jest.fn() };
});

const mockedFetchNearby = fetchNearby as jest.MockedFunction<typeof fetchNearby>;
const origin = { lat: 52.1332, lng: -106.67 };

function makeStore(id: string, openNow?: boolean): Store {
  return {
    id,
    name: `Store ${id}`,
    lat: origin.lat + 0.01,
    lng: origin.lng,
    businessStatus: 'OPERATIONAL',
    openingHours: openNow === undefined ? undefined : { openNow, observedAt: Date.now() },
  };
}

describe('searchStores request budget optimizations', () => {
  beforeEach(() => {
    mockedFetchNearby.mockReset();
  });

  it('starts directly at 50 km and finishes in 1 call when an eligible store is returned', async () => {
    mockedFetchNearby.mockResolvedValueOnce({ stores: [makeStore('a', true)], count: 1 });
    const result = await searchStores(origin, false, new AbortController().signal, () => {});
    expect(mockedFetchNearby).toHaveBeenCalledTimes(1);
    expect(mockedFetchNearby.mock.calls[0]?.[1]).toBe(50_000);
    expect(result.requestCount).toBe(1);
    expect(result.limited).toBe(false);
    expect(result.radius).toBe(50_000);
  });

  it('caps subdivision at SEARCH_REQUEST_BUDGET (2 requests max) when all 20 stores are closed', async () => {
    const closedBatch = Array.from({ length: 20 }, (_, i) => makeStore(`c-${i}`, false));
    mockedFetchNearby.mockResolvedValue({ stores: closedBatch, count: 20 });

    const result = await searchStores(origin, false, new AbortController().signal, () => {});
    expect(mockedFetchNearby).toHaveBeenCalledTimes(2);
    expect(result.requestCount).toBe(2);
    expect(result.limited).toBe(true);
  });

  it('does not auto-retry on TIMEOUT or RATE_LIMITED', async () => {
    mockedFetchNearby.mockRejectedValueOnce(
      new PlacesError({ code: 'TIMEOUT', message: 'Timed out' }),
    );
    await expect(
      searchStores(origin, false, new AbortController().signal, () => {}),
    ).rejects.toThrow('Timed out');
    expect(mockedFetchNearby).toHaveBeenCalledTimes(1);

    mockedFetchNearby.mockReset();
    mockedFetchNearby.mockRejectedValueOnce(
      new PlacesError({ code: 'RATE_LIMITED', message: 'Rate limited' }),
    );
    await expect(
      searchStores(origin, false, new AbortController().signal, () => {}),
    ).rejects.toThrow('Rate limited');
    expect(mockedFetchNearby).toHaveBeenCalledTimes(1);
  });
});
