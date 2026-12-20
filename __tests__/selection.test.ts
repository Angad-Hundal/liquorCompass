import { STICKY_MIN_GAIN_M, STICKY_RATIO } from '@/constants/config';
import { eligibleCandidates, pickTarget } from '@/utils/selection';
import type { Store } from '@/utils/types';

const origin = { lat: 52.1332, lng: -106.67 };
const now = new Date('2026-12-19T12:00:00Z');

function store(id: string, lat: number, openNow: boolean | undefined = true): Store {
  return {
    id,
    name: id,
    lat,
    lng: origin.lng,
    openingHours:
      openNow === undefined
        ? undefined
        : { openNow, observedAt: now.getTime(), nextCloseTime: '2026-12-19T23:00:00Z' },
  };
}

describe('target selection', () => {
  it('picks the nearest eligible store', () => {
    expect(pickTarget(origin, [store('far', 52.2), store('near', 52.14)], {
      includeClosed: false,
      currentId: null,
      now,
    })?.store.id).toBe('near');
  });

  it('excludes closed stores unless includeClosed is enabled', () => {
    const closed = store('closed', 52.134, false);
    expect(eligibleCandidates(origin, [closed], { includeClosed: false, now })).toHaveLength(0);
    expect(eligibleCandidates(origin, [closed], { includeClosed: true, now })).toHaveLength(1);
  });

  it('includes unknown-hours stores', () => {
    expect(eligibleCandidates(origin, [store('unknown', 52.134, undefined)], {
      includeClosed: false,
      now,
    })).toHaveLength(1);
  });

  it('applies stickiness to prevent a small or 30 m switch', () => {
    const current = store('current', origin.lat + 0.001);
    const nearBest = store('best', origin.lat + 0.0008);

    expect(pickTarget(origin, [current, nearBest], {
      includeClosed: false,
      currentId: 'current',
      now,
    })?.store.id).toBe('current');
  });

  it('drops a current target that is no longer eligible', () => {
    const closed = store('closed', 52.134, false);
    const open = store('open', 52.135, true);
    expect(pickTarget(origin, [closed, open], {
      includeClosed: false,
      currentId: 'closed',
      now,
    })?.store.id).toBe('open');
  });

  it('returns null for an empty eligible list', () => {
    expect(pickTarget(origin, [], { includeClosed: true, currentId: null, now })).toBeNull();
  });

  it('exposes the configured stickiness constants', () => {
    expect(STICKY_RATIO).toBe(0.85);
    expect(STICKY_MIN_GAIN_M).toBe(50);
  });
});
