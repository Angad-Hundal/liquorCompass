export const APP_NAME = 'liquorCompass';
export const OSM_COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright';
export const DEFAULT_SCREEN_PADDING = 18;
export const MIN_TOUCH_TARGET = 48;
export const GPS_DISTANCE_INTERVAL_M = 10;
export const GPS_TIME_INTERVAL_MS = 2_000;
export const NO_FIX_TIMEOUT_MS = 20_000;
export const HEADING_ALPHA = 0.25;
export const HEADING_MIN_DELTA_DEG = 2;
export const HEADING_MIN_INTERVAL_MS = 50;
export const CALIBRATION_ACCURACY_MAX = 1;
export const NEEDLE_TIMING_MS = 120;
export const DEBUG_REFRESH_INTERVAL_MS = 250;
export const DEBUG_LANDMARK = { name: 'Saskatoon test point', lat: 52.1332, lng: -106.67 } as const;
export const SEARCH_RADII_M = [2_000, 10_000, 30_000, 75_000] as const;
export const OVERPASS_TIMEOUT_S = 15;
export const OVERPASS_LONG_TIMEOUT_S = 25;
export const FETCH_ABORT_MS = 12_000;
export const FETCH_ABORT_LONG_MS = 28_000;
export const ENDPOINT_COOLDOWN_MS = 60_000;
export const OVERPASS_RETRY_DELAYS_MS = [1_000, 3_000] as const;
export const CACHE_TTL_MS = 30 * 60_000;
export const CACHE_MAX_ENTRIES = 5;
export const CACHE_STORAGE_KEY = 'lc:cache:v1';
export const REQUERY_MOVE_M = 300;
export const REQUERY_AGE_MS = 10 * 60_000;
export const SHAKE_REQUERY_COOLDOWN_MS = 10_000;
export const REQUERY_RESUME_MS = 5 * 60_000;
export const STATUS_TICK_MS = 60_000;
export const STORE_DEDUPE_DISTANCE_M = 40;
export const STICKY_RATIO = 0.85;
export const STICKY_MIN_GAIN_M = 50;
export const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
] as const;
