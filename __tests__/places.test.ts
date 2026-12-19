import { fetchOpeningHours } from '@/services/places';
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
