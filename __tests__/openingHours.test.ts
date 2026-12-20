import { getOpenStatus } from '@/services/openingHours';
import type { Store } from '@/utils/types';

const baseStore: Store = {
  id: 'store',
  name: 'Harbor Spirits',
  lat: 52,
  lng: -106,
};

describe('opening hours', () => {
  it('reports open and closed status', () => {
    const now = new Date('2026-12-19T12:00:00Z');
    expect(getOpenStatus({
      ...baseStore,
      openingHours: { openNow: true, observedAt: now.getTime(), nextCloseTime: '2026-12-19T13:00:00Z' },
    }, now).kind).toBe('open');
    expect(getOpenStatus({
      ...baseStore,
      openingHours: { openNow: false, observedAt: now.getTime(), nextOpenTime: '2026-12-19T13:00:00Z' },
    }, now).kind).toBe('closed');
  });

  it('reports unknown for missing or stale hours', () => {
    const now = new Date('2026-12-19T12:00:00Z');
    expect(getOpenStatus(baseStore, now).kind).toBe('unknown');
    expect(getOpenStatus({
      ...baseStore,
      openingHours: { openNow: true, observedAt: 0 },
    }, now).kind).toBe('unknown');
  });

  it('reports temporary closure', () => {
    expect(getOpenStatus({
      ...baseStore,
      businessStatus: 'CLOSED_TEMPORARILY',
    }).kind).toBe('closed');
  });

  it('becomes unknown after an observed transition', () => {
    const now = new Date('2026-12-19T14:00:00Z');
    expect(getOpenStatus({
      ...baseStore,
      openingHours: {
        openNow: true,
        observedAt: now.getTime() - 1_000,
        nextCloseTime: '2026-12-19T13:00:00Z',
      },
    }, now).kind).toBe('unknown');
  });
});
