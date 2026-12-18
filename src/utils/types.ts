export interface LatLng {
  lat: number;
  lng: number;
}

export interface Store extends LatLng {
  id: string;
  name: string;
  address?: string;
  openingHours?: string;
  phone?: string;
  website?: string;
}

export type OpenKind = 'open' | 'closed' | 'unknown';

export interface OpenStatus {
  kind: OpenKind;
  closesAt?: Date;
  opensAt?: Date;
  label: string;
}

export interface Candidate {
  store: Store;
  distance: number;
  bearing: number;
  status: OpenStatus;
}

export type OverpassErrorCode = 'NETWORK' | 'RATE_LIMITED' | 'TIMEOUT' | 'BAD_RESPONSE' | 'ABORTED';

export interface OverpassFailure {
  code: OverpassErrorCode;
  message: string;
}
