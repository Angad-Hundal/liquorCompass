import { fetchOpeningHours, normalizePlaces } from '@/services/places';
import { useSessionStore } from '@/store/session';

const originalFetch = globalThis.fetch;

describe('fetchOpeningHours & session store update', () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
    useSessionStore.getState().reset();
  });

  it('fetches opening hours from /places/hours and updates the matching store in session memory', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        currentOpeningHours: {
          openNow: true,
          nextCloseTime: '2026-12-20T03:00:00Z',
        },
      }),
    }) as typeof fetch;

    useSessionStore.getState().setSession({
      stores: [
        { id: 'place-1', name: 'Harbor Spirits', lat: 52.1, lng: -106.6 },
        { id: 'place-2', name: 'Bay Bottle', lat: 52.2, lng: -106.7 },
      ],
    });

    const hours = await fetchOpeningHours('place-1');
    expect(hours?.openNow).toBe(true);
    expect(hours?.nextCloseTime).toBe('2026-12-20T03:00:00Z');
    expect(typeof hours?.observedAt).toBe('number');

    useSessionStore.getState().updateStoreHours('place-1', hours);
    const updated = useSessionStore.getState().stores;
    expect(updated[0]?.openingHours?.openNow).toBe(true);
    expect(updated[1]?.openingHours).toBeUndefined();
  });

  it('returns undefined when currentOpeningHours is null', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ currentOpeningHours: null }),
    }) as typeof fetch;

    const hours = await fetchOpeningHours('place-1');
    expect(hours).toBeUndefined();
  });
});

describe('normalizePlaces', () => {
  it('filters invalid and permanently closed places while preserving attribution', () => {
    const observedAt = 1234;
    const stores = normalizePlaces([
      {
        id: 'valid',
        displayName: { text: '  Harbor Spirits  ' },
        location: { latitude: 52.1, longitude: -106.6 },
        formattedAddress: '100 Harbor Way',
        businessStatus: 'OPERATIONAL',
        attributions: [{ provider: 'Google Maps', providerUri: 'https://maps.google.com/' }],
      },
      {
        id: 'closed',
        displayName: { text: 'Closed Store' },
        location: { latitude: 52.2, longitude: -106.7 },
        businessStatus: 'CLOSED_PERMANENTLY',
      },
      {
        id: 'invalid',
        location: { latitude: 91, longitude: 0 },
      },
    ], observedAt);

    expect(stores).toHaveLength(1);
    expect(stores[0]?.name).toBe('Harbor Spirits');
    expect(stores[0]?.address).toBe('100 Harbor Way');
    expect(stores[0]?.attributions).toEqual([
      { provider: 'Google Maps', providerUri: 'https://maps.google.com/' },
    ]);
  });

  it('deduplicates IDs and provides a fallback name', () => {
    const stores = normalizePlaces([
      { id: 'duplicate', location: { latitude: 52, longitude: -106 } },
      { id: 'duplicate', location: { latitude: 53, longitude: -107 } },
      { id: 'fallback', displayName: { text: '   ' }, location: { latitude: 51, longitude: -105 } },
    ]);

    expect(stores.map((store) => store.id)).toEqual(['duplicate', 'fallback']);
    expect(stores[1]?.name).toBe('Liquor store');
  });
});
