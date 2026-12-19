export interface LatLng { lat: number; lng: number }

export interface Store extends LatLng {
  id: string;
  name: string;
  address?: string;
  businessStatus?: 'OPERATIONAL' | 'CLOSED_TEMPORARILY' | 'CLOSED_PERMANENTLY';
  openingHours?: { openNow?: boolean; nextOpenTime?: string; nextCloseTime?: string; observedAt: number };
  attributions?: { provider: string; providerUri?: string }[];
}

export type OpenKind = 'open' | 'closed' | 'unknown';
export interface OpenStatus {
  kind: OpenKind;
  closesAt?: Date;
  opensAt?: Date;
  label: string;
}
export interface Candidate { store: Store; distance: number; bearing: number; status: OpenStatus }
export type PlacesErrorCode = 'NETWORK' | 'RATE_LIMITED' | 'TIMEOUT' | 'BAD_RESPONSE' | 'ABORTED' | 'FREE_TIER_EXHAUSTED' | 'USAGE_UNAVAILABLE' | 'CONFIGURATION';
export interface PlacesFailure { code: PlacesErrorCode; message: string; resetAt?: string }
