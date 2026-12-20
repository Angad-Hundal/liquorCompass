import type { LatLng, Store } from '@/utils/types';

export const E2E_LOCATION: LatLng = { lat: 52.1332, lng: -106.67 };

export const E2E_STORE: Store = {
  id: 'e2e-harbor-spirits',
  name: 'Harbor Spirits',
  lat: 52.1365,
  lng: -106.67,
  address: '100 Harbor Way',
  businessStatus: 'OPERATIONAL',
  openingHours: {
    openNow: true,
    nextCloseTime: '2099-12-31T23:59:00Z',
    observedAt: Date.now(),
  },
  attributions: [{ provider: 'Google Maps' }],
};

export const E2E_SPEED_MPS =
  process.env.EXPO_PUBLIC_E2E_SPEED === 'driving' ? 5 : 0;
