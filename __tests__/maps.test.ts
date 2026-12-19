import { buildAppleMapsUrl, buildGoogleMapsUrl } from '@/services/maps';

describe('maps url builders', () => {
  it('builds walking directions URLs for Apple and Google Maps', () => {
    const dest = { lat: 52.1332, lng: -106.67 };
    expect(buildAppleMapsUrl(dest)).toBe(
      'http://maps.apple.com/?daddr=52.1332,-106.67&dirflg=w',
    );
    expect(buildGoogleMapsUrl(dest)).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=52.1332,-106.67&travelmode=walking',
    );
  });
});
