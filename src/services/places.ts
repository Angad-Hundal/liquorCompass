import { PLACES_TIMEOUT_MS } from '@/constants/config';
import Constants from 'expo-constants';
import type { LatLng, PlacesErrorCode, PlacesFailure, Store } from '@/utils/types';

interface GooglePlace {
  id?: string;
  displayName?: { text?: string };
  location?: { latitude?: number; longitude?: number };
  formattedAddress?: string;
  businessStatus?: Store['businessStatus'];
  currentOpeningHours?: { openNow?: boolean; nextOpenTime?: string; nextCloseTime?: string };
  attributions?: { provider?: string; providerUri?: string }[];
}
export class PlacesError extends Error {
  constructor(public failure: PlacesFailure) { super(failure.message); this.name = 'PlacesError'; }
}
const codes: PlacesErrorCode[] = ['NETWORK', 'RATE_LIMITED', 'TIMEOUT', 'BAD_RESPONSE', 'ABORTED', 'FREE_TIER_EXHAUSTED', 'USAGE_UNAVAILABLE', 'CONFIGURATION'];
export function normalizePlaces(places: GooglePlace[], observedAt = Date.now()): Store[] {
  const seen = new Set<string>();
  const stores: Store[] = [];
  for (const place of places) {
    if (!place || typeof place !== 'object') continue;
    const lat = place.location?.latitude;
    const lng = place.location?.longitude;
    if (!place.id || seen.has(place.id) || lat === undefined || lng === undefined || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || place.businessStatus === 'CLOSED_PERMANENTLY') continue;
    seen.add(place.id);
    stores.push({
      id: place.id, name: place.displayName?.text?.trim() || 'Liquor store', lat, lng,
      address: place.formattedAddress, businessStatus: place.businessStatus,
      openingHours: place.currentOpeningHours ? { ...place.currentOpeningHours, observedAt } : undefined,
      attributions: place.attributions?.filter((a): a is { provider: string; providerUri?: string } => Boolean(a.provider)),
    });
  }
  return stores;
}
function developmentPlacesUrl() {
  const hostUri = Constants.expoGoConfig?.debuggerHost ?? Constants.expoConfig?.hostUri;
  if (!hostUri) return 'http://127.0.0.1:3001';
  const hostname = hostUri.replace(/:\d+$/, '');
  const secure = hostname.endsWith('.exp.direct') || hostname.endsWith('.exp.host') || hostname.endsWith('.on.expo.app');
  return `${secure ? 'https' : 'http'}://${hostUri}`;
}
function placesServiceBaseUrl() {
  const developmentUrl = __DEV__ ? developmentPlacesUrl() : 'http://127.0.0.1:3001';
  return (process.env.EXPO_PUBLIC_PLACES_SERVICE_URL || developmentUrl).replace(/\/$/, '');
}
export async function fetchNearby(point: LatLng, radius: number, signal: AbortSignal): Promise<{ stores: Store[]; count: number }> {
  const base = placesServiceBaseUrl();
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal.aborted) abort();
  signal.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(abort, PLACES_TIMEOUT_MS);
  try {
    const response = await fetch(base + '/places/nearby', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...point, radius }), signal: controller.signal,
    });
    const data = await response.json() as { places?: GooglePlace[]; error?: { code?: PlacesErrorCode; message?: string; resetAt?: string } };
    if (!response.ok) {
      const code = data.error?.code && codes.includes(data.error.code) ? data.error.code : 'BAD_RESPONSE';
      throw new PlacesError({ code, message: data.error?.message || 'Places search failed.', resetAt: data.error?.resetAt });
    }
    if (data.places !== undefined && !Array.isArray(data.places)) throw new PlacesError({ code: 'BAD_RESPONSE', message: 'Invalid Places response.' });
    const places = data.places ?? [];
    return { stores: normalizePlaces(places), count: places.length };
  } catch (error) {
    if (error instanceof PlacesError) throw error;
    throw new PlacesError({ code: signal.aborted ? 'ABORTED' : controller.signal.aborted ? 'TIMEOUT' : 'NETWORK', message: signal.aborted ? 'Search cancelled.' : 'Could not reach the Places service.' });
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
  }
}
export async function fetchOpeningHours(placeId: string, signal?: AbortSignal): Promise<Store['openingHours'] | undefined> {
  const base = placesServiceBaseUrl();
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  signal?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(abort, PLACES_TIMEOUT_MS);
  try {
    const response = await fetch(base + '/places/hours', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ placeId }), signal: controller.signal,
    });
    const data = await response.json() as {
      currentOpeningHours?: { openNow?: boolean; nextOpenTime?: string; nextCloseTime?: string } | null;
      error?: { code?: PlacesErrorCode; message?: string; resetAt?: string };
    };
    if (!response.ok) {
      const code = data.error?.code && codes.includes(data.error.code) ? data.error.code : 'BAD_RESPONSE';
      throw new PlacesError({ code, message: data.error?.message || 'Could not check opening hours.', resetAt: data.error?.resetAt });
    }
    if (!data.currentOpeningHours) return undefined;
    return { ...data.currentOpeningHours, observedAt: Date.now() };
  } catch (error) {
    if (error instanceof PlacesError) throw error;
    throw new PlacesError({
      code: signal?.aborted ? 'ABORTED' : controller.signal.aborted ? 'TIMEOUT' : 'NETWORK',
      message: signal?.aborted ? 'Hours check cancelled.' : 'Could not reach the Places service.',
    });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}
