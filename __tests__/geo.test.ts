import { haversineDistance, initialBearing } from '@/utils/geo';

describe('geo helpers', () => {
  it('returns zero distance for the same point', () => {
    expect(haversineDistance({ lat: 52.1, lng: -106.6 }, { lat: 52.1, lng: -106.6 })).toBe(0);
  });

  it('measures one degree east and north at the equator', () => {
    const origin = { lat: 0, lng: 0 };
    expect(haversineDistance(origin, { lat: 0, lng: 1 })).toBeCloseTo(111_195, -2);
    expect(initialBearing(origin, { lat: 0, lng: 1 })).toBeCloseTo(90, 5);
    expect(haversineDistance(origin, { lat: 1, lng: 0 })).toBeCloseTo(111_195, -2);
    expect(initialBearing(origin, { lat: 1, lng: 0 })).toBeCloseTo(0, 5);
  });

  it('matches the Saskatoon to Regina reference vector', () => {
    const saskatoon = { lat: 52.1332, lng: -106.67 };
    const regina = { lat: 50.4452, lng: -104.6189 };
    expect(haversineDistance(saskatoon, regina) / 1_000).toBeCloseTo(236, 0);
    expect(initialBearing(saskatoon, regina)).toBeGreaterThanOrEqual(141.5);
    expect(initialBearing(saskatoon, regina)).toBeLessThanOrEqual(144.5);
  });

  it('matches the London to Paris reference vector', () => {
    const london = { lat: 51.5074, lng: -0.1278 };
    const paris = { lat: 48.8566, lng: 2.3522 };
    expect(haversineDistance(london, paris) / 1_000).toBeCloseTo(343.5, 0);
    expect(initialBearing(london, paris)).toBeCloseTo(148.5, 0);
  });

  it('handles the pole and date line', () => {
    expect(initialBearing({ lat: 90, lng: 0 }, { lat: 0, lng: 0 })).toBeCloseTo(180, 5);
    expect(haversineDistance({ lat: 0, lng: 179.5 }, { lat: 0, lng: -179.5 })).toBeCloseTo(111_195, -2);
    expect(initialBearing({ lat: 0, lng: 179.5 }, { lat: 0, lng: -179.5 })).toBeCloseTo(90, 5);
  });
});
