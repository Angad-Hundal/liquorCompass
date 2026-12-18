# liquorCompass: Master Plan and Build Spec

**A pirate-treasure-map compass app whose needle points to the nearest liquor store.**

Self-contained document: product decisions, tech stack, architecture, algorithms, data layer, full UI spec, phases, testing, release, legal, risks and edge cases.

> **Status:** Phase 0 (definition and wireframes) is done. Everything else is ready to build.
> **Wireframes:** https://claude.ai/artifact/ULwBeE9N3vwZu2xw7jPd72 (Age Gate, Compass, Store Details). Everything not in the wireframes is specified in section 9.

---

# PART A: SPECIFICATION

## 1. Product Overview

**Name:** liquorCompass | **Theme:** Pirate Treasure Map
**Pitch:** Open the app and a needle points to the nearest liquor store, with distance and open/closed status.
**User story:** "I'm somewhere (home, a trip, a new city) and I want to know which way, and how far, the nearest liquor store is."

### 1.1 MVP (v1)
1. Age gate (self-attested, stored locally).
2. Location permission flow.
3. Live compass: needle to the nearest eligible store, on a dial aligned to real north.
4. Distance, store name, open/closed/unknown badge, fun hint line.
5. Store details: mini treasure map, address, hours, open in Maps, share.
6. Settings ("Captain's Quarters"): units, include closed, sound, haptics, theme, legal.
7. All failure and edge states (9.6).
8. Safety: driving pause, responsible-use text, accuracy disclaimer, OSM attribution.

### 1.2 Not in v1
Walking/driving ETA, other categories, favorites, AR view, widget, Watch app, shared meeting points, accounts, backend, push notifications, real map tiles, analytics.

### 1.3 Rules of the game
| Rule | Decision |
|---|---|
| "Nearest" | Straight-line (great-circle) distance. Needle = direction, not a route |
| Closed stores | Excluded by default; setting includes them |
| Unknown hours | "Maybe open": eligible, labeled "Hours unknown". Never treated as closed |
| Target stability | Keep current target unless a new store is clearly closer (6.5) |
| Arrival | Within 30 m show arrival state |
| Search reach | Up to 75 km, then "desert" state |
| Offline | Show last known store with stale banner |
| Driving | Above about 15 km/h pause compass (passenger override 10 min) |
| Tone | Playful pirate voice, never encouraging heavy drinking |

---

## 2. Decisions, Constraints, Costs

### 2.1 Locked decisions
- React Native + Expo (TypeScript), Expo Router, single codebase.
- **No backend.** App queries public Overpass servers directly (no API key to protect).
- **No analytics in v1.** Sentry optional, with no location data.
- Data: OpenStreetMap via Overpass (`shop=alcohol`). No Google Places (needs billing).
- Location is processed on-device only. No history stored.
- Portrait only.
- Storage: AsyncStorage (works in Expo Go). MMKV is an optional later swap (needs a dev build).

### 2.2 Costs
| Item | Cost |
|---|---|
| Development, data, tooling (libraries, Overpass, GitHub, CI, Expo Go, Sentry free tier) | **$0** |
| Android APK via GitHub Release | **$0** |
| Google Play account | one-time **$25** (optional, at the end) |
| Apple Developer Program | **$99/year** (optional, at the end) |

Verify store fees and free-tier limits before paying.

### 2.3 Constraints that shape the design
- Overpass is shared and public: expect slowness and rate limits. Mitigate with small radii, caching, one in-flight request, endpoint failover, courteous User-Agent.
- OSM data is community-maintained: coverage and `opening_hours` quality vary. "Open now" is approximate and labeled so.
- Compass sensors need a real device (simulators can't test heading).
- Expo Go limits: only bundled modules work. Everything in section 3 is chosen to work in Expo Go.

---

## 3. Tech Stack and Setup

| Area | Library | Why |
|---|---|---|
| Framework | Expo + TypeScript | One codebase, sensors, easy builds |
| Routing | Expo Router | File-based, typed |
| State | Zustand (+ `persist`) | Tiny |
| Location, heading | `expo-location` | GPS + `watchHeadingAsync` (true and magnetic) |
| Shake | `expo-sensors` (Accelerometer) | Shake to re-scan |
| Animation | `react-native-reanimated` | UI-thread rotation |
| Drawing | `react-native-svg` | Dial, needle, mini map |
| Haptics | `expo-haptics` | Alignment, arrival |
| Sound | `expo-audio` | Ping, fanfare |
| Keep awake | `expo-keep-awake` | Compass screen only |
| Units/region | `expo-localization` | Default units, region code |
| Network | `@react-native-community/netinfo` | Offline banner |
| Storage | `@react-native-async-storage/async-storage` | Settings, cache |
| Hours | `opening_hours` (npm) | Parse OSM hours |
| Fonts | `@expo-google-fonts/pirata-one`, `@expo-google-fonts/im-fell-english`, `expo-font` | Bundled offline |
| Confetti | `react-native-confetti-cannon` | JS-only |
| Tests | `jest-expo`, `@testing-library/react-native`, Maestro | Unit, component, E2E |
| Lint/format | ESLint (`eslint-config-expo`), Prettier | Consistency |
| CI | GitHub Actions | Free tier |
| Builds | EAS Build free tier or `eas build --local` | APK, store builds |
| Crash (optional) | `@sentry/react-native` | `sendDefaultPii: false` |

### 3.2 Project creation
```bash
npx create-expo-app@latest liquorCompass
cd liquorCompass
npm run reset-project   # if the template ships sample screens

npx expo install expo-location expo-sensors expo-haptics expo-audio \
  expo-keep-awake expo-localization expo-font expo-linking expo-splash-screen \
  react-native-svg react-native-reanimated \
  @react-native-async-storage/async-storage @react-native-community/netinfo \
  @expo-google-fonts/pirata-one @expo-google-fonts/im-fell-english

npm install zustand opening_hours react-native-confetti-cannon
npm install -D jest-expo @testing-library/react-native @types/jest prettier
```
Run with `npx expo start`, open in **Expo Go** on a real phone.

### 3.3 Conventions
- `strict: true`; alias `@/*` to `src/*`.
- Pure logic (geo, smoothing, selection, normalization, hours) lives in `src/utils` / `src/services` with **no React imports**, so it is trivially testable.
- Sensors and network only in hooks and services, never in components.
- Heading is never React state. It lives in Reanimated shared values (8.3).
- No inline constants: use `src/constants/config.ts` (5.2).

---

## 4. Architecture

### 4.1 Data flow
```
 GPS (expo-location)             Compass (expo-location heading)
        |                                   |
   useLocation                         useHeading
   {lat,lng,accuracy,speed}      {smoothed heading, calibration flag}
        |                                   |
        +--------------+     +--------------+
                       |     |
               useNearestStore                 Overpass service
        (filter, sort, stickiness,  <------   (query, failover, normalize)
         re-query rules)                              |
                       |                         Cache (AsyncStorage)
                       v
              { target, distance, bearing, status }
                       |
                       v
     Compass screen: needle angle = bearing - heading
     (Reanimated shared values drive dial + needle on the UI thread)
```

### 4.2 Folder structure
```
liquorCompass/
  app/                         # Expo Router routes (thin)
    _layout.tsx                # fonts, splash, providers, route guard
    index.tsx                  # redirect: age gate or compass
    age-gate.tsx  compass.tsx  details.tsx  settings.tsx  +not-found.tsx
  src/
    components/
      ParchmentScreen  ScrollCard  InkButton  Badge  CompassDial  Needle
      DistanceReadout  DirectionHint  StatusBanner  CalibrationSheet
      DrivingOverlay  MiniTreasureMap  SettingsRow  FooterCredit  ArrivalLayer
    hooks/
      useLocation  useHeading  useNearestStore  useSpeedGate  useClock
      useShake  useReduceMotion  useFeedback
    services/
      overpass  normalize  openingHours  cache  maps  audio
    utils/
      geo  angles  smoothing  selection  format  hash  types
    store/      settings  session
    theme/      tokens  fonts  useTheme
    constants/  config  copy
    assets/     sounds/ (ping.mp3, fanfare.mp3, CREDITS.md)
  __tests__/   .maestro/   .github/workflows/ci.yml   docs/PLAN.md
  app.json  eas.json  tsconfig.json  .eslintrc.js  .prettierrc
```

### 4.3 Navigation
| Route | Screen | Presentation |
|---|---|---|
| `/age-gate` | Age Gate | Full screen, no back |
| `/compass` | Compass (home) | Full screen, no back |
| `/details` | Store Details ("The Chart") | Push, back arrow |
| `/settings` | Captain's Quarters | Push, back arrow |

**Route guard** (`_layout.tsx`, after fonts and persisted settings hydrate): `ageConfirmed` false goes to `/age-gate`, else `/compass`. Hold the splash until ready.

---

## 5. Domain Types and Constants

### 5.1 Types
```ts
export interface LatLng { lat: number; lng: number }

export interface Store {
  id: string;               // "node/123" | "way/456" | "relation/789"
  name: string;             // never empty; fallback "Liquor store"
  lat: number; lng: number;
  address?: string;
  openingHours?: string;    // raw OSM opening_hours
  phone?: string; website?: string;
}

export type OpenKind = 'open' | 'closed' | 'unknown';
export interface OpenStatus {
  kind: OpenKind;
  closesAt?: Date; opensAt?: Date;
  label: string;            // "Open · closes 9 PM", "Closed · opens 10 AM", "Hours unknown"
}

export interface Candidate { store: Store; distance: number; bearing: number; status: OpenStatus }
```

### 5.2 Constants (`src/constants/config.ts`)
| Constant | Value | Meaning |
|---|---|---|
| `SEARCH_RADII_M` | `[2000, 10000, 30000, 75000]` | Progressive radii |
| `OVERPASS_TIMEOUT_S` | 15 (25 if radius > 30 km) | Server query timeout |
| `FETCH_ABORT_MS` | 12000 (28000 if radius > 30 km) | Client abort |
| `ENDPOINT_COOLDOWN_MS` | 60000 | Skip a failing endpoint |
| `CACHE_TTL_MS` | 30 min | Fresh window |
| `CACHE_MAX_ENTRIES` | 5 | LRU |
| `REQUERY_MOVE_M` | 300 | Re-query after moving this far |
| `REQUERY_AGE_MS` | 10 min | Or when data this old |
| `GPS_DISTANCE_INTERVAL_M` | 10 | watchPosition distanceInterval |
| `GPS_TIME_INTERVAL_MS` | 2000 | watchPosition timeInterval |
| `NO_FIX_TIMEOUT_MS` | 20000 | Then "No GPS" |
| `HEADING_ALPHA` | 0.25 | Smoothing factor |
| `HEADING_MIN_DELTA_DEG` | 2 | Ignore smaller changes |
| `HEADING_MIN_INTERVAL_MS` | 50 | Throttle (about 20 Hz) |
| `NEEDLE_TIMING_MS` | 120 | Linear timing per update |
| `STICKY_RATIO` / `STICKY_MIN_GAIN_M` | 0.85 / 50 | New store must be 15% and 50 m closer |
| `ALIGN_ENTER_DEG` / `ALIGN_EXIT_DEG` | 5 / 8 | Alignment hysteresis |
| `ALIGN_HAPTIC_COOLDOWN_MS` | 1500 | Min gap between haptics |
| `ARRIVE_ENTER_M` / `ARRIVE_EXIT_M` | 30 / 50 | Arrival hysteresis |
| `DRIVING_SPEED_MPS` | 4.2 (about 15 km/h) | Speed threshold |
| `DRIVING_HOLD_MS` | 5000 | Must exceed this long to trigger |
| `DRIVING_RESUME_MS` | 10000 | Below threshold this long to resume |
| `PASSENGER_OVERRIDE_MS` | 10 min | "I'm a passenger" |
| `DESERT_RADIUS_M` | 75000 | Beyond = no stores |
| `CALIBRATION_ACCURACY_MAX` | 1 | Heading accuracy at or below = recalibrate (verify scale on device) |
| `STATUS_TICK_MS` | 60000 | Re-evaluate open/closed |

---

## 6. Core Algorithms

All pure functions with unit tests (section 13).

### 6.1 Distance and bearing (`utils/geo.ts`)
```ts
const R = 6371008.8; // meters
const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;
export const normalize360 = (d: number) => ((d % 360) + 360) % 360;

export function haversineDistance(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function initialBearing(a: LatLng, b: LatLng): number {
  const p1 = toRad(a.lat), p2 = toRad(b.lat), dl = toRad(b.lng - a.lng);
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return normalize360(toDeg(Math.atan2(y, x)));
}
```

### 6.2 Angle helpers (`utils/angles.ts`)
```ts
/** Signed shortest rotation from `from` to `to`, in (-180, 180]. */
export const shortestDelta = (from: number, to: number) =>
  ((((to - from + 540) % 360) + 360) % 360) - 180;

/** Ever-growing unwrapped angle so animation never spins the long way. */
export const nextUnwrapped = (prevUnwrapped: number, newDeg: number) =>
  prevUnwrapped + shortestDelta(prevUnwrapped, newDeg);

/** Where the store is relative to where the phone points. */
export const relativeAngle = (bearing: number, heading: number) =>
  ((bearing - heading) % 360 + 360) % 360;
```

### 6.3 Heading smoothing (`utils/smoothing.ts`)
Average the unit vector (sin/cos), not the raw angle. A raw average of 359 and 1 gives 180; the vector average gives about 0.
```ts
export class HeadingSmoother {
  private x = 0; private y = 0; private ready = false;
  constructor(private alpha = 0.25) {}
  push(deg: number): number {
    const r = toRad(deg), cx = Math.cos(r), sy = Math.sin(r);
    if (!this.ready) { this.x = cx; this.y = sy; this.ready = true; }
    else { this.x += this.alpha * (cx - this.x); this.y += this.alpha * (sy - this.y); }
    return normalize360(toDeg(Math.atan2(this.y, this.x)));
  }
  reset() { this.ready = false; }
}
```

### 6.4 Which heading to use
- Prefer `trueHeading` when `>= 0`; else `magHeading` (`trueHeading` is `-1` when unavailable, e.g. before a location fix).
- `accuracy` from the heading callback sets `needsCalibration` (`accuracy <= CALIBRATION_ACCURACY_MAX`). The scale differs across platforms, so verify on real devices.
- Throttle by `HEADING_MIN_INTERVAL_MS`; ignore changes under `HEADING_MIN_DELTA_DEG`.
- Fallback only if devices prove flaky: derive heading from the Magnetometer with tilt compensation.

### 6.5 Target selection with stickiness (`utils/selection.ts`)
```ts
export function pickTarget(
  user: LatLng, stores: Store[],
  opts: { includeClosed: boolean; currentId: string | null; now: Date; region?: string }
): Candidate | null {
  const all: Candidate[] = stores.map((s) => ({
    store: s,
    distance: haversineDistance(user, s),
    bearing: initialBearing(user, s),
    status: getOpenStatus(s, opts.now, opts.region),
  }));
  const eligible = all
    .filter((c) => opts.includeClosed || c.status.kind !== 'closed')
    .sort((a, b) => a.distance - b.distance);
  if (eligible.length === 0) return null;

  const best = eligible[0];
  const current = eligible.find((c) => c.store.id === opts.currentId);
  if (!current || current.store.id === best.store.id) return best;

  const clearlyCloser =
    best.distance <= current.distance * STICKY_RATIO &&
    current.distance - best.distance >= STICKY_MIN_GAIN_M;
  return clearlyCloser ? best : current;
}
```
- If the current target becomes ineligible (just closed), it drops out of `eligible` and `best` wins.
- Distance and bearing are recomputed on every GPS update. The store list is refetched only under 7.6.

### 6.6 Arrival and alignment (hysteresis)
- **Arrived:** enter at `distance < 30 m`, exit at `> 50 m`. If GPS `accuracy` is worse than the distance (e.g. accuracy 40 m, distance 25 m), still show arrival but with the soft copy "Ye be somewhere around here."
- **Aligned:** enter at `abs(shortestDelta(0, relative)) < 5°`, exit above 8°. Haptic fires only on entry and at most once per `ALIGN_HAPTIC_COOLDOWN_MS`.

### 6.7 Formatting (`utils/format.ts`)
| Units | Range | Format | Example |
|---|---|---|---|
| Metric | under 1 km | meters, nearest 10 | "450 m" |
| Metric | 1 to 10 km | one decimal | "1.2 km" |
| Metric | over 10 km | integer | "37 km" |
| Imperial | under 0.1 mi | feet, nearest 50 | "300 ft" |
| Imperial | 0.1 to 10 mi | one decimal | "0.7 mi", "3.4 mi" |
| Imperial | over 10 mi | integer | "24 mi" |

**Eight-point direction words** (accessibility and direction hint): N, NE, E, SE, S, SW, W, NW, in 45° buckets centered on each direction.

**Direction hint bins** (relative angle, 0 = straight ahead):
| Relative angle | Hint |
|---|---|
| within 10° of 0 | "Straight ahead" |
| 10° to 45° right | "Slightly right" |
| 45° to 135° right | "Turn right" |
| 135° to 225° | "Behind ye, turn around" |
| 45° to 135° left | "Turn left" |
| 10° to 45° left | "Slightly left" |

---

## 7. Data Layer (Overpass)

### 7.1 Query
```
[out:json][timeout:15];
nwr["shop"="alcohol"](around:{RADIUS},{LAT},{LNG});
out center tags;
```
- `nwr` = nodes, ways, relations. `out center` gives a point for ways/relations.
- Format coordinates with `toFixed(5)`. For `RADIUS > 30000` use `[timeout:25]`.
- Optional later: also query `shop=wine` where wine shops are mapped separately.

### 7.2 Endpoints and failover (`services/overpass.ts`)
- Endpoint list lives in config (verify they are still live before relying on them):
  - `https://overpass-api.de/api/interpreter`
  - `https://overpass.private.coffee/api/interpreter`
  - `https://overpass.kumi.systems/api/interpreter`
- `POST`, `Content-Type: application/x-www-form-urlencoded`, body `data=<urlencoded query>`.
- Descriptive `User-Agent`, e.g. `liquorCompass/1.0 (contact: your@email)` (iOS may override; acceptable).
- Timeout via `AbortController` (`FETCH_ABORT_MS`).
- On network error, HTTP 429/502/503/504, or malformed JSON: mark the endpoint cooling down for `ENDPOINT_COOLDOWN_MS` and try the next.
- If all fail: wait 1 s, then 3 s, and retry the round. Then return a typed error (`NETWORK`, `RATE_LIMITED`, `TIMEOUT`, `BAD_RESPONSE`).
- **One in-flight request at a time**; a newer request cancels the older.
- Never poll on a timer; query only on the 7.6 triggers.

### 7.3 Normalization (`services/normalize.ts`)
| Field | Rule |
|---|---|
| `id` | `${type}/${id}` |
| `lat`, `lng` | node `lat`/`lon`; way/relation `center.lat`/`center.lon`. Drop if missing or out of range |
| `name` | first non-empty of `name`, `name:en`, `brand`, `operator`, else "Liquor store" |
| `address` | `addr:housenumber addr:street, addr:city` (skip empty parts), else `addr:full` |
| `openingHours` | `tags.opening_hours` |
| `phone`, `website` | `phone` or `contact:phone`; `website` or `contact:website` |

Exclude elements tagged `disused:shop`, `abandoned:shop`, or `access=private`.
**Dedupe:** same lowercase name within 40 m: keep the one with more tags (a node and its building outline often both exist).

### 7.4 Opening hours (`services/openingHours.ts`)
`getOpenStatus(store, now, region?) => OpenStatus`
- No `openingHours`: `unknown`.
- Parse with `opening_hours` inside `try/catch`, passing `{ lat, lon, address: { country_code: region?.toLowerCase() } }` so public-holiday rules can resolve (region from `expo-localization`).
- Parser throws, or `getUnknown(now)` true: `unknown`.
- Else `getState(now)` gives open/closed and `getNextChange(now)` gives `closesAt`/`opensAt`.
- **Labels:** open and closing under 60 min: "Open · closes in 45 min"; open: "Open · closes 9 PM"; closed: "Closed · opens 10 AM" (add weekday if not today or tomorrow); unknown: "Hours unknown". Use the device's locale and 12/24-hour setting.
- Cache the raw string, **not** the computed status. Recompute every `STATUS_TICK_MS` and on resume.
- The library is large. Keep it behind this single function so it can be swapped or lazy-loaded if Hermes or bundling misbehaves.

### 7.5 Cache (`services/cache.ts`)
One AsyncStorage key `lc:cache:v1`, an LRU array (max 5):
```ts
interface CacheEntry {
  v: 1; centerLat: number; centerLng: number;
  radius: number; fetchedAt: number; stores: Store[];
}
```
**Coverage rule.** An entry can answer for a user at `u` if the nearest eligible candidate at distance `d` satisfies:
```
haversine(u, entryCenter) + d <= entry.radius
```
Every store within `radius - moved` of the user is inside the cached circle, so no unseen store can be closer than `d`. If the test fails, refetch (or use the entry only as a stale/offline fallback).
- **Fresh:** younger than `CACHE_TTL_MS` and passes coverage: no network call.
- **Stale:** show immediately on launch, refresh in the background, keep as offline fallback.
- Corrupt JSON or version mismatch: discard, never crash.

### 7.6 Re-query policy
Fetch when any is true:
1. No usable cache on launch.
2. Moved more than `REQUERY_MOVE_M` from the last fetch center.
3. Last fetch older than `REQUERY_AGE_MS` and the app is foregrounded.
4. Coverage rule fails.
5. Pull-to-refresh or shake (rate-limited to once per 10 s).
6. App foregrounded after more than 5 minutes away.

**Progressive radius:**
```
for radius in SEARCH_RADII_M:
    stores = fetch(radius)               # with failover
    if any store is eligible (per filter): save cache; return
return NO_STORES                         # "desert" state
```
Expose the current radius to the UI ("Searching 10 km around ye…").

---

## 8. State, Hooks, State Machine

### 8.1 Persisted settings (`store/settings.ts`, Zustand `persist` to AsyncStorage)
```ts
interface SettingsState {
  ageConfirmed: boolean; ageConfirmedAt?: number;
  units: 'metric' | 'imperial';          // default from expo-localization
  includeClosed: boolean;                // false
  sound: boolean;                        // true
  haptics: boolean;                      // true
  theme: 'system' | 'light' | 'dark';    // 'system'
  passengerUntil?: number;               // epoch ms
}
```
Set `version: 1` and a migration stub from day one.

### 8.2 Session store (`store/session.ts`, not persisted)
`stores`, `fetchState` (`idle | searching | error | ok`), `searchRadius`, `lastFetchAt`, `lastFetchCenter`, `error`, `currentTargetId`, `isStale`, `isOffline`.

### 8.3 Hooks
- **`useLocation()`**: checks/requests foreground permission; exposes `permission: undetermined | granted | denied | blocked` and `servicesEnabled` (`Location.hasServicesEnabledAsync`). `watchPositionAsync({ accuracy: Balanced, distanceInterval: 10, timeInterval: 2000 })`. Exposes `{ coords, accuracy, speed, hasFix, noFixTimedOut }`. Starts when the compass screen is focused and the app is active; removes the subscription on blur, background, unmount.
- **`useHeading()`**: `watchHeadingAsync`, same lifecycle. Per sample: choose true/magnetic, throttle, smooth with `HeadingSmoother`, then write to Reanimated shared values (`headingUnwrapped` via `nextUnwrapped`). **No `setState` per sample**; only `needsCalibration` and `hasHeading` are React state.
- **`useNearestStore(coords)`**: owns the re-query policy, calls Overpass and cache, runs `pickTarget` on every coordinate change, keeps `currentTargetId` sticky, recomputes status on the clock tick. Returns `{ target, fetchState, searchRadius, isStale, isOffline, error, refresh() }`.
- **`useSpeedGate(speed)`**: triggers when `speed > DRIVING_SPEED_MPS` continuously for `DRIVING_HOLD_MS`; releases after `DRIVING_RESUME_MS` below; honors `passengerUntil`. Speed `null` or `-1` = unknown, not driving.
- **`useClock(ms)`**: ticking `Date`, paused in background.
- **`useShake()`**: accelerometer magnitude above about 1.8 g twice within 600 ms, 10 s cooldown.
- **`useReduceMotion()`**: wraps Reanimated's `useReducedMotion`.
- **`useFeedback()`**: haptics and sound, respects toggles, rate-limited (5.2).

### 8.4 Compass screen state machine (first match wins)
| # | Condition | Screen |
|---|---|---|
| 1 | Permission undetermined | Permission explainer |
| 2 | Denied/blocked, or location services off | No-permission screen (Open Settings) |
| 3 | Driving gate active, no passenger override | Driving overlay |
| 4 | No fix yet, under 20 s | Loading ("Sniffing out…") |
| 5 | No fix after 20 s | No-GPS state |
| 6 | No cache and fetching | Loading with radius text |
| 7 | No cache and fetch error | Error state |
| 8 | Zero eligible stores within 75 km | Desert state |
| 9 | Distance below arrival threshold | Arrival state |
| 10 | Otherwise | Normal compass |

Banners stack on top of states 9 and 10 (non-blocking, one at a time, in priority): offline/stale, calibration, low GPS accuracy.

---

## 9. UI Specification

Reference frame **390 × 844 pt** portrait (matches wireframes). Must work from 320 to 430 pt wide and with large system text. Units are points (dp).

### 9.1 Visual language
Aged treasure map: parchment surfaces, dark-brown ink lines, red "X marks the spot", teal sea accents, gold hub. Chunky outlined buttons like inked labels. Every screen sits inside a decorative double-line border inset 8 pt (4 pt double rule, 6 pt radius, `pointerEvents: none`).

### 9.2 Color tokens (`theme/tokens.ts`)
Default follows the system setting. Verify every text/background pair with a contrast checker (4.5:1 body, 3:1 large text and graphics).

| Token | Day ("Parchment") | Night ("Lantern") | Use |
|---|---|---|---|
| `bg` | `#F6E7BF` to `#E3C98C` radial gradient (center 50%/40%) | `#2A2016` to `#1A130C` radial gradient | Screen |
| `panel` | `#F6E7BF` | `#33271B` | Cards, sheets |
| `dial` | `#E8CF98` | `#3D2E1F` | Compass face |
| `ink` | `#3B2414` | `#F2E2BC` | Text, borders, strokes |
| `inkMuted` | `#5C4330` | `#CDBA92` | Secondary text |
| `red` | `#9E1B14` | `#E5766B` | Needle, X, "Closed" |
| `teal` | `#1F5C63` | `#6FC1C8` | "Open", links |
| `gold` | `#B8860B` | `#D9A441` | Hub, confetti. **Graphics only, never text** |
| `sea` | `#9FC3BE` | `#2E5A5E` | Mini-map water |
| `btnPrimaryBg` / `btnPrimaryText` | `#3B2414` / `#F6E7BF` | `#F2E2BC` / `#1A130C` | Primary button |
| `scrim` | `rgba(59,36,20,0.55)` | `rgba(0,0,0,0.6)` | Overlays |

Never use color alone to convey status (see badges in 9.4).

### 9.3 Typography
Fonts bundled via `@expo-google-fonts`, loaded with `useFonts` before the splash hides. Fallback: `Georgia, serif`.

| Style | Family | Size / line | Use |
|---|---|---|---|
| `display` | Pirata One | 56 / 56 | Age Gate title |
| `title` | Pirata One | 34 / 38 | Screen header |
| `h2` | Pirata One | 30 / 34 | Card headings, store name |
| `button` | Pirata One | 22 / 26 | Button labels |
| `distance` | IM Fell English | 24 / 28 | Distance |
| `body` | IM Fell English | 18 / 24 | Paragraphs |
| `hint` | IM Fell English | 17 / 22 | Hint line, badges |
| `caption` | IM Fell English | 13 / 18 | Credits, fine print |

`maxFontSizeMultiplier`: 1.2 for `display`/`title`, 1.5 for the rest. Text-heavy screens must scroll. Never put long text in fixed-height boxes.

### 9.4 Spacing, shape, components
**Spacing:** 4, 8, 12, 16, 24, 32. **Radii:** 6 (buttons, map), 8 (cards), 20 (badges). **Borders:** 3 (buttons, cards), 4 (dial), 2 (badges). **Min touch target:** 48 × 48. **Screen padding:** 18 outer plus 8 to 16 inner. Respect safe-area insets.

| Component | Spec |
|---|---|
| `ParchmentScreen` | Safe-area wrapper, gradient, decorative border, optional scroll |
| `ScrollCard` | `panel` bg, 3 pt ink border, 8 pt radius, padding 14 × 16, gap 6 |
| `InkButton` | `primary` (filled) / `secondary` (outlined). Min height 48, 3 pt border, 6 pt radius, `button` label. Pressed: down 2 pt, 0.9 opacity. Disabled: 0.5 opacity. Loading: spinner replaces label, width unchanged. `accessibilityRole="button"` |
| `Badge` | Pill, 2 pt border, 4 × 14 padding, `hint` style. **Open:** `teal`, prefix "●". **Closed:** `red`, prefix "✕". **Unknown:** `inkMuted`, dashed border, prefix "?" and text "Hours unknown". Status readable from text, not only color |
| `CompassDial` | Diameter `min(screenWidth - 90, 0.34 × screenHeight, 300)`. Static SVG inside an `Animated.View` rotated by `-heading` |
| `Needle` | Separate SVG layer, rotated by `bearing - heading`, includes the red X at the tip |
| `DistanceReadout` | `distance` style, from `formatDistance` |
| `DirectionHint` | Small `hint` text under the dial |
| `StatusBanner` | Full width, 48 pt tall, `panel` bg, 2 pt border, icon + one line + optional action. Variants: offline/stale, calibration, low accuracy |
| `CalibrationSheet`, `DrivingOverlay` | Modal overlays on `scrim` (9.6) |
| `MiniTreasureMap` | Decorative SVG (9.5.4), no tiles, no network |
| `SettingsRow` | Min height 56, label left, control right, switch with ink border and `teal` on-state |
| `FooterCredit` | `caption`, centered: "© OpenStreetMap contributors" (links to the OSM copyright page) |
| `ArrivalLayer` | Confetti cannon plus pulsing X (9.7) |

### 9.5 Screens

#### 9.5.1 Age Gate (`/age-gate`) (wireframe 1)
Centered column, padding 36 top and 16 sides, space-between:
1. **Logo block:** 120 pt compass-rose SVG, "liquorCompass" in `display`, tagline "Ahoy! Yer thirst has a heading." (19 pt).
2. **Scroll panel** (`ScrollCard`, padding 22 × 18, gap 14): heading "Parley first, matey" (`h2`); body "Only sailors of legal drinking age may read this map."; primary "Aye, I be of age"; secondary "Nay, take me ashore".
3. **Footer:** "Please drink responsibly. Never drink and drive." (15 pt, centered).

Behavior:
- **Aye:** set `ageConfirmed = true`, `ageConfirmedAt = Date.now()`, navigate to `/compass` (replace).
- **Nay:** show a decline view in place: heading "The map stays rolled up", body "Come back when ye be of legal age. Safe travels!", button "Back". Do not persist a decline.
- Wording is jurisdiction-neutral because the legal age varies (18, 19, 21). No birthdate. It is a self-attested soft gate, documented as such.

#### 9.5.2 Permission screens
**Explainer** (before the system prompt): heading "Chart yer position"; body "liquorCompass uses yer location, only while the app is open, to point to the nearest store. We don't save it. Store searches go to OpenStreetMap's public servers."; primary "Allow location"; secondary "Not now" (goes to the denied screen).

**Denied / blocked / services off:** heading "Without yer location, the map be blank"; body adapts ("Allow location in Settings so the compass can find ye" or "Turn on Location Services to continue"); primary "Open Settings" (`Linking.openSettings()`); secondary "Try again" (re-check, re-prompt if still allowed). Re-check permission on app foreground.

#### 9.5.3 Compass (`/compass`, home) (wireframe 2)
| Block | Spec |
|---|---|
| Header row (56) | Centered "liquorCompass" (`title`). **Gear icon button** 48 × 48 on the right opens `/settings` (delta from wireframe) |
| Hint line (24) | `hint` from the distance table (9.10). Replaced for 2 s by "Dead ahead!" when aligned |
| Banner slot | Optional `StatusBanner` |
| Dial (about 300) | Dial layer plus needle layer, centered, 12 pt gap above and below |
| Direction hint (22) | `DirectionHint` |
| Store card | `ScrollCard`: name (`h2`, max 2 lines, ellipsize), "1.2 km to the treasure", centered `Badge` |
| Primary button | "Unroll the chart" (goes to `/details`) |
| Footer | `FooterCredit` plus "Hours may be approximate" |

**Dial SVG** (viewBox 300 × 300, center 150,150):
```
Face:       circle r=140, fill=dial, stroke=ink, stroke-width=5
Inner ring: circle r=116, fill=none, stroke=ink, stroke-width=2, dasharray 6 6
Letters:    N (150,40)  E (268,161)  S (150,280)  W (32,161)
            Pirata One 28-30, fill=ink, text-anchor=middle
Ticks:      (optional) 8 short ink lines every 45 degrees on the r=140 ring
```
**Needle SVG** (same viewBox, separate layer, drawn pointing up):
```
Blade:  path "M150 150 L137 150 L150 56 L163 150 Z"  fill=red, stroke=ink, width=2
Tail:   path "M150 150 L140 200 L160 200 Z"          fill=ink
X mark: path "M140 38 L160 58 M160 38 L140 58"       stroke=red, width=6, round caps
Hub:    circle cx=150 cy=150 r=9                     fill=gold, stroke=ink, width=3
```
**Rotation model** (two `Animated.View` layers, same center):
- Dial: `-heading` (letters stay aligned with real directions).
- Needle: `bearing - heading` (points at the store relative to where the phone faces).
- Both from shared values via `withTiming(unwrapped, { duration: 120, easing: Easing.linear })`. Unwrapped angles (6.2) stop the needle spinning the long way past north.
- A small fixed "lubber line" notch at the top of the dial frame marks where the phone faces.

**Small screens:** if available height is under 700 pt, shrink the dial first (min 220 pt), then gaps, then allow scrolling.

#### 9.5.4 Store Details, "The Chart" (`/details`) (wireframe 3)
| Block | Spec |
|---|---|
| Header row (48) | Back button 48 × 48 ("←", `accessibilityLabel="Back to compass"`), title "The Chart" (`title`, 32) |
| Mini treasure map | Width = screen width minus 44, height 250, 3 pt ink border, 6 pt radius, `dial` bg |
| Store card | Name (`h2`), address, "Today: 10 AM – 9 PM" or status label, "Hours come from community map data." |
| Primary | "Sail there with Maps" |
| Secondary | "Share the loot" |
| Footer | `FooterCredit` |

Whole screen scrolls. Data comes from the current target in the session store; if there is none, go back to `/compass`.

**Mini treasure map algorithm** (decorative, drawn locally):
1. Offset user to store: `east = d × sin(bearing)`, `north = d × cos(bearing)` (meters).
2. Place both points symmetrically about the map center, north up: `userPx = center − (east, −north) × s/2`, `storePx = center + (east, −north) × s/2`, with `s = min((W − 2p) / max(|east|, 1), (H − 2p) / max(|north|, 1))`, `p = 40`.
3. If the points would be under 80 px apart, scale up to 80 px (symbolic, not to scale).
4. Trail: quadratic Bézier user to store, control point at the midpoint offset perpendicular by 18% of the length, sign from a hash of the store id (stable). Stroke ink, width 3, `strokeDasharray="3 9"`, round caps.
5. Markers: teal dot (r=9, ink stroke) "You" with label below; red X (8 pt stroke) "Loot" with label above or below, whichever avoids the trail.
6. Decorations seeded from the id hash: two or three `sea` shapes, one small island, a mini compass rose with an "N" arrow in a corner (map is always north-up).
7. Distance label ("1.2 km") at the trail midpoint.
8. Accessibility: the whole map is one element labeled "Map sketch: store is 1.2 kilometres to the north-east."

**Share text:** "Found the nearest bottle with liquorCompass: {name}, {distance} away." via `Share.share`. Never include the user's coordinates.

**Maps link** (`services/maps.ts`):
- iOS: action sheet with Apple Maps (`http://maps.apple.com/?daddr={lat},{lng}&dirflg=w`) and Google Maps (`https://www.google.com/maps/dir/?api=1&destination={lat},{lng}&travelmode=walking`).
- Android: the Google Maps URL above.
- Default travel mode is walking.

#### 9.5.5 Settings, "Captain's Quarters" (`/settings`)
Back button, title "Captain's Quarters", `SettingsRow` list:
| Row | Control | Default |
|---|---|---|
| Distance units | Segmented: Metric / Imperial | From device region |
| Include closed stores | Switch | Off |
| Sound | Switch | On |
| Haptics | Switch | On |
| Theme | Segmented: System / Day / Night | System |
| Responsible drinking | Opens a short text view | n/a |
| Data and accuracy | "Locations and hours come from OpenStreetMap, a community-maintained map. They may be out of date." | n/a |
| Privacy policy | Opens hosted policy URL | n/a |
| Map data credit | "© OpenStreetMap contributors" (opens OSM copyright page) | n/a |
| Open-source licenses | In-app list generated at build time | n/a |
| Version | `expo-constants` version and build | n/a |

Changing units or "include closed" re-runs target selection immediately (no refetch).

### 9.6 States, overlays, banners
| State | Visual | Copy | Action |
|---|---|---|---|
| Loading (no fix or fetching) | Needle spinning slowly (1 turn per 3 s) | "Sniffing out the nearest bottle…" then "Searching 10 km around ye…" | none |
| No GPS (20 s, no fix) | Dim dial, needle hidden | "Can't find ye on the map. Step outside or check Location settings." | "Try again" |
| Error, no cache | Dimmed dial, torn-edge card | "The seas be rough. Tried another harbor." | "Try again" |
| Desert (nothing within 75 km) | Empty dial, animated drifting dot | "Not a bottle in sight for 75 km. Ye be in the desert. Good luck." | "Look again" (or shake) |
| Offline with cache | Normal compass plus banner | "Offline. Showing treasure last seen 12 min ago." | none |
| Stale (refetching) | Normal compass plus small banner | "Updating the chart…" | none |
| Low GPS accuracy (above 50 m) | Normal compass plus banner | "Yer position be fuzzy. Try stepping outside." | none |
| Calibration needed | Banner plus optional sheet | Banner "Compass be confused." Sheet "Wave yer phone in a figure-8 to calibrate." | "Show me", "Done" |
| Driving gate | Full-screen overlay on `scrim`, dial hidden | "Pull over, matey" / "Treasure hunting and driving don't mix. The compass is paused while ye be moving fast." | "I'm a passenger" (10 min). Auto-resumes after 10 s below speed |
| Arrival | Needle replaced by a pulsing X, confetti once | "Ye've arrived!" (soft: "Ye be somewhere around here.") | "Open the chart" |
| Closed target (include closed on) | Normal compass, red `Closed` badge | "Closed · opens 10 AM" | none |

**CalibrationSheet:** bottom sheet (about 45% height), animated figure-8 (lemniscate) SVG path with dash-offset animation (static under reduced motion), the instruction, a "Done" button. Auto-dismisses once calibration reads good for 3 s.

### 9.7 Motion
| Element | Motion |
|---|---|
| Needle and dial | `withTiming` 120 ms linear, unwrapped angles, at most about 20 updates/s |
| Target switch | `withSpring` on the needle only (damping 14, stiffness 140) |
| Loading spin | Needle 360° per 3000 ms, linear, repeating; springs into place when the first target is ready |
| Calibration wobble | Needle ±8° over 400 ms, repeating while the banner shows |
| Arrival | Confetti (about 80 pieces; gold, red, teal; 2.5 s; fired once per arrival) and the X scales 1 to 1.15 and back, 3 times |
| Screen transitions | Fade, 200 ms |
| Button press | 2 pt downward shift, 80 ms |

**Reduce Motion:** drop the loading spin (static needle plus text), the wobble, confetti, and pulses. Keep the needle rotating (direction is the core function) with short or zero easing.

**Performance rules:** rotation computed on the UI thread from shared values; no heading `setState`; the dial SVG is static and only its container transform changes; distance and direction text update at most twice per second.

### 9.8 Haptics and sound
| Event | Haptic | Sound |
|---|---|---|
| Enter alignment (within 5°) | `impactAsync(Light)` | `ping.mp3` (under 0.4 s, soft) |
| Arrival | `notificationAsync(Success)` | `fanfare.mp3` (under 2 s) |
| New target | `selectionAsync()` | none |
| Button press | none | none |

- Alignment feedback rate-limited (`ALIGN_HAPTIC_COOLDOWN_MS`); never fires when the screen is not focused.
- Sound respects the in-app toggle **and** the silent switch: `setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' })` (check current `expo-audio` names). Volume about 0.5.
- Only CC0 or properly licensed sounds (Kenney.nl, OpenGameArt, Freesound CC0). Record sources in `src/assets/sounds/CREDITS.md`.

### 9.9 Accessibility
- Every interactive element has `accessibilityRole` and a clear label. Icon-only buttons are labeled ("Settings", "Back to compass").
- **Compass for screen readers:** the dial is one element labeled "Compass. Nearest store: {name}, {distance} to the {direction word}. {direction hint}." It updates only on target change, direction-bucket change, or arrival. Use `AccessibilityInfo.announceForAccessibility` for target change and arrival only, never per heading tick.
- A visible `DirectionHint` so the needle is never the only direction cue.
- Badges carry text and a glyph, not just color.
- Contrast per 9.2 in both modes; large text per 9.3; touch targets at least 48 × 48; honor Reduce Motion.
- Test with VoiceOver and TalkBack before release.

### 9.10 Copy deck and tone
**Tone:** playful pirate treasure hunt. The joke is the hunt, not heavy drinking.
**Avoid:** "chug", "binge", "get wasted", "get drunk", "cheap booze", "all night", and any copy implying large quantities or drinking while driving.

**Hint line by distance** (first match):
| Distance | Hint |
|---|---|
| 20 km or more | "Quite the voyage. Pack snacks." |
| 5 to 20 km | "Steady as she goes." |
| 1 to 5 km | "Getting warmer, matey!" |
| 300 m to 1 km | "Ye be close now!" |
| 30 to 300 m | "Almost there. Eyes sharp!" |
| under 30 m | "Ye've arrived!" |
| Aligned within 5° | "Dead ahead!" (2 s) |

Keep all user-facing strings in `src/constants/copy.ts` (one object) for review and later translation.

### 9.11 Wireframes vs. this spec
The three wireframes show the core look. Add these to the design canvas as you build:
1. Gear icon in the compass header.
2. `DirectionHint` line under the dial.
3. Badge glyphs (●, ✕, ?) and the "Hours unknown" variant.
4. Settings, permission explainer and denied screens, and all state screens and overlays in 9.6.
5. Night ("Lantern") mode.
6. Dial that rotates with real-world north (the wireframe shows a static dial with a rotated needle).

---

## 10. Platform Configuration

### 10.1 `app.json` (essentials)
```json
{
  "expo": {
    "name": "liquorCompass",
    "slug": "liquor-compass",
    "scheme": "liquorcompass",
    "version": "1.0.0",
    "orientation": "portrait",
    "userInterfaceStyle": "automatic",
    "icon": "./assets/icon.png",
    "splash": { "image": "./assets/splash.png", "backgroundColor": "#E3C98C" },
    "ios": { "bundleIdentifier": "com.yourname.liquorcompass", "supportsTablet": false },
    "android": {
      "package": "com.yourname.liquorcompass",
      "adaptiveIcon": { "foregroundImage": "./assets/adaptive-icon.png", "backgroundColor": "#E3C98C" },
      "permissions": ["ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION"]
    },
    "plugins": [
      "expo-router",
      "expo-font",
      ["expo-location", {
        "locationWhenInUsePermissionText": "liquorCompass uses your location, only while the app is open, to point to the nearest store."
      }]
    ]
  }
}
```
- **No background location**, no "always" permission, no background modes.
- Replace `com.yourname` with your own reverse-domain id before the first store build (hard to change later).
- Reanimated's Babel plugin is set up by the Expo preset in current SDKs; confirm in the template's `babel.config.js`.

### 10.2 Brand assets
- **Icon (1024 × 1024):** compass rose on parchment with a red X, no transparency (iOS).
- **Android adaptive icon:** foreground compass rose inside the safe zone, background `#E3C98C`.
- **Splash:** parchment background, centered compass rose.
- Author as SVG first so it can be re-exported.

### 10.3 Device behavior notes
- Heading is most reliable with the phone roughly flat; upright behavior varies by device. Test both and log quirks in the test report.
- Call `activateKeepAwakeAsync` while the compass is focused, deactivate on blur.
- Pause all subscriptions when the app is not active; on resume re-check permission, restart watchers, re-evaluate the re-query policy (7.6).

---

## 11. Safety, Legal, Privacy

### 11.1 Age gate and ratings
- Self-attested gate on first launch (9.5.1); store `ageConfirmed` plus timestamp locally; no birthdate.
- Legal drinking age differs (18, 19, 21), hence neutral copy.
- Answer Apple and Google content questionnaires honestly; expect an adult rating. Apple's age-rating scheme has been changing, so use whatever the current questionnaire offers rather than assuming "17+".
- Read the current **App Store Review Guidelines** (Safety section, incl. the alcohol clause) and **Google Play** restricted-content policy before submitting. Positioning: a store locator that doesn't sell alcohol and doesn't encourage excessive consumption.

### 11.2 Responsible use
- "Please drink responsibly. Never drink and drive." on the Age Gate and in Settings.
- Copy rules in 9.10.
- Driving safeguard (8.3, 9.6): pause above about 15 km/h for 5 s; passenger override lasts 10 min; auto-resume when slow.

### 11.3 Privacy policy (host free on GitHub Pages)
Must state:
1. **Location use:** on-device, only while the app is open, to find stores and point the compass. No background location.
2. **What leaves the device:** approximate coordinates inside queries to public Overpass servers (OpenStreetMap infrastructure). Those third-party servers see the device IP and the query.
3. **What the developer collects:** nothing. No accounts, analytics, or ad identifiers. (If Sentry is added: crash reports only, no location or personal data.)
4. **Local storage:** settings, age confirmation, recent-results cache. No location history. Uninstall removes it.
5. **Children:** for people of legal drinking age.
6. **Contact:** an email address.
7. **Changes:** "last updated" date.

Then fill Apple's privacy "nutrition labels" and Google's Data Safety form to match (location: collected, used for app functionality, not linked to identity, not used for tracking).

### 11.4 Attribution and licenses
- **OSM (ODbL):** show "© OpenStreetMap contributors" in the app (footer and Settings, linking to https://www.openstreetmap.org/copyright) and in the store listing text.
- **Fonts:** Pirata One and IM Fell English are open-licensed (SIL OFL); list them in the in-app licenses.
- **Sounds, icons:** record source and license for each.
- **npm packages:** generate a licenses list at build time and show it in Settings.

### 11.5 Data accuracy disclaimer
Settings, under the store card ("Hours may be approximate"), and the store listing: "Locations and hours come from community-maintained map data and may be out of date. Always check before you travel."

---

# PART B: DELIVERY

## 12. Implementation Phases

### Phase 0: Product definition and wireframes ✔ DONE
Name liquorCompass, Pirate Treasure Map theme, MVP, rules, three wireframes, "not in v1" list (sections 1 and 2).

---

### Phase 1: Project setup and skeleton (1 to 2 days)
**Goal:** a running app on a real phone with a clean foundation.
**Tasks**
1. Create the project and install dependencies (3.2).
2. Configure strict TypeScript, `@/*` alias, ESLint, Prettier, Jest (`jest-expo` preset).
3. `package.json` scripts: `"lint": "expo lint"`, `"typecheck": "tsc --noEmit"`, `"test": "jest"`.
4. Create the folder structure (4.2) with empty modules and `docs/PLAN.md` (this file).
5. Theme: `tokens.ts` (9.2), `fonts.ts` (loads Pirata One and IM Fell English), `useTheme` (follows system, overridable by settings).
6. Build `ParchmentScreen`, `ScrollCard`, `InkButton`, `Badge` (9.4) and show all variants on a temporary gallery screen.
7. Routes with placeholder screens, the route guard, and the persisted settings store (8.1).
8. `app.json` per 10.1.
9. GitHub repo plus CI workflow (14.1). Push; make it pass.
10. Run on a real phone via Expo Go.
**Deliverables:** repo with passing CI, themed placeholder screens on your phone.
**Done when:** a code change appears on the device within seconds, and the component gallery matches the wireframe styling in Day and Night mode.

---

### Phase 2: Location and heading engine (4 to 5 days)
**Goal:** reliable live position and heading.
**Tasks**
1. Write and unit-test `geo.ts`, `angles.ts`, `smoothing.ts` (6.1 to 6.3) first, using the test vectors in 13.1.
2. `useLocation` with the full permission state machine (9.5.2, 8.3). Handle denied, blocked, services off, and foreground re-check.
3. `useHeading` with true/magnetic choice, throttle, smoothing, shared values, calibration flag (6.4).
4. Permission explainer and denied screens.
5. **Debug screen** (dev-only route): lat/lng, accuracy, speed, raw vs smoothed heading, accuracy value, `needsCalibration`, and a needle to a hard-coded landmark.
6. Lifecycle: pause on background, resume correctly.
7. Log the heading `accuracy` values you see on each test device and set `CALIBRATION_ACCURACY_MAX` accordingly.
**Deliverables:** debug screen working on iOS and Android devices.
**Done when:** walking outside, the debug arrow reliably points at a known landmark, doesn't flip at north, and recovers after backgrounding.

---

### Phase 3: Overpass data layer (3 to 5 days)
**Goal:** real nearby stores, reliably and politely.
**Tasks**
1. `overpass.ts`: query builder, POST, timeout, endpoint rotation, cooldown, typed errors, cancellation (7.1, 7.2).
2. `normalize.ts` with dedupe and exclusions (7.3). Unit-test with saved fixture JSON (node, way with center, missing name, missing coordinates, disused).
3. `openingHours.ts` with the label rules (7.4). Unit-test (13.1).
4. `cache.ts` with LRU and the coverage rule (7.5). Unit-test coverage edge cases.
5. `selection.ts` with stickiness (6.5). Unit-test.
6. `useNearestStore` with the re-query policy (7.6), progressive radius, one in-flight request, and the clock tick.
7. Session store and offline detection (NetInfo).
8. Extend the debug screen to log the target's name, distance, bearing, status, search radius, and cache state.
**Deliverables:** debug output showing the real nearest store.
**Done when:** it returns sensible stores in 3 or more cities (including a rural spot), survives a simulated Overpass failure (block the primary endpoint), works offline from cache, and never has two in-flight requests.

---

### Phase 4: Compass UI and screens (4 to 5 days)
**Goal:** the real screens from the wireframes.
**Tasks**
1. `CompassDial` and `Needle` per 9.5.3 (SVG paths, two rotated layers, shared values, unwrapped angles).
2. Compass screen layout, `DistanceReadout`, `DirectionHint`, `Badge`, store card, footer.
3. The state machine (8.4) and every state in 9.6 (loading, no GPS, error, desert, offline, stale, low accuracy, calibration sheet).
4. `MiniTreasureMap` and Store Details screen, Maps link, Share (9.5.4).
5. Age Gate screen (9.5.1) and Settings screen (9.5.5).
6. Units and distance formatting (6.7).
7. Accessibility labels and announcements (9.9).
8. Dark mode pass and small-screen (320 pt) and large-text pass.
**Deliverables:** every screen and state working end to end.
**Done when:** a friend understands the compass in 3 seconds with no instructions, and all 10 machine states can be triggered and look right in both themes.

---

### Phase 5: The fun layer (3 to 5 days)
**Goal:** delight, within the tone rules.
**Tasks**
1. Hint copy by distance and the "Dead ahead!" flash (9.10).
2. Alignment detection with hysteresis and `useFeedback` (haptics and sound, 9.8).
3. Source CC0 sounds; add `CREDITS.md`.
4. Arrival state: confetti, pulsing X, fanfare (9.7).
5. Loading spin, target-switch spring, calibration wobble.
6. Shake to re-scan (rate-limited).
7. Reduce Motion variants.
8. Desert state animation.
**Deliverables:** haptics, sound, animation polish, arrival moment.
**Done when:** testers smile, nothing is noisy or repetitive, and the app is fully usable with sound off and Reduce Motion on.

---

### Phase 6: Safety, legal, privacy (2 to 3 days)
**Goal:** compliance at zero cost.
**Tasks**
1. Driving gate (`useSpeedGate`) and overlay with passenger override (8.3, 9.6). Test with spoofed speed.
2. Responsible-use text in Settings and the Age Gate.
3. Write and host the privacy policy (GitHub Pages) per 11.3; link it from Settings.
4. Attribution and licenses screens (11.4); generate the npm licenses list.
5. Accuracy disclaimers (11.5).
6. Draft the store age-rating answers and privacy-label answers.
7. Review the copy against the avoid list (9.10).
**Deliverables:** privacy policy URL, working driving gate, legal screens.
**Done when:** you can answer every question on the Apple and Google review questionnaires from this plan.

---

### Phase 7: Testing and hardening (4 to 6 days)
**Goal:** catch real-world bugs.
**Tasks**
1. Reach the unit, integration, component, and E2E coverage in section 13.
2. Field-test checklist (13.5) on at least 3 to 4 devices across both platforms.
3. Performance and battery pass (13.6).
4. Accessibility pass with VoiceOver and TalkBack (9.9).
5. Optional: add Sentry (free tier) with `sendDefaultPii: false`, no location in breadcrumbs.
6. Run a 5 to 10 person beta (APK) for a week; triage feedback.
**Deliverables:** test report and beta build.
**Done when:** the beta runs a week with no crash-level bugs and all checklist items in 13.5 pass.

---

### Phase 8: Distribution and the unavoidable costs (2 to 4 days)
**Goal:** get it into people's hands, paying only when it's worth it.
**Stage A (free):** build an Android APK (14.3), attach it to a GitHub Release, share the link. For iOS without paying, only your own device via Xcode (needs a Mac, builds expire after 7 days).
**Stage B (paid, optional):** Google Play ($25 one-time), then Apple ($99/year) only once there is real demand (14.4 to 14.6).
**Deliverables:** APK release; store listings if you choose to pay.
**Done when:** a stranger can install and use the app from your link.

---

## 13. Testing Plan

### 13.1 Unit tests (Jest, pure logic)

**Geo** (tolerances in brackets):
| Case | Expected |
|---|---|
| Same point | distance 0 |
| (0,0) to (0,1) | 111.19 km [±0.1], bearing 90° |
| (0,0) to (1,0) | 111.19 km, bearing 0° |
| Saskatoon (52.1332, −106.6700) to Regina (50.4452, −104.6189) | about 236 km [±3], bearing about 143° [±1.5] |
| London (51.5074, −0.1278) to Paris (48.8566, 2.3522) | about 343.5 km [±2], bearing about 148.5° [±2] |
| North Pole (90,0) to (0,0) | bearing 180° |
| Date line (0,179.5) to (0,−179.5) | about 111.19 km, bearing 90° |

**Angles and smoothing:**
- `shortestDelta(359, 1) = 2`; `shortestDelta(1, 359) = −2`; `shortestDelta(0, 180)` is ±180.
- `nextUnwrapped` across 350 → 10 → 350 stays continuous (never jumps by ±340).
- Smoother fed 359, 1, 359, 1, … converges near 0°, never near 180°.
- `relativeAngle` stays in [0, 360).

**Selection:**
- Picks the nearest eligible store.
- Excludes closed unless `includeClosed`; includes `unknown`.
- Stickiness: a new store 10% closer does not switch; 20% closer but only 30 m closer does not switch; 20% and 60 m closer switches.
- Current target that closes is dropped.
- Empty list returns `null`.

**Normalization:** node, way with `center`, missing name falls back through `name:en`/`brand`/`operator`/"Liquor store", address assembly, excluded `disused:shop`, dedupe of node plus way within 40 m, drop invalid coordinates.

**Opening hours** (fixed `now`, region `ca`):
| Input | Check |
|---|---|
| `Mo-Sa 10:00-21:00; Su 12:00-18:00` | Wed 15:00 open, closes 21:00; Wed 22:00 closed, opens Thu 10:00 |
| `24/7` | always open |
| `Mo-Fr 09:00-02:00` | Sat 01:00 open (overnight) |
| `off` | closed |
| undefined | unknown |
| `by appointment` or garbage | unknown (no throw) |
| Open and closing in 45 min | label "Open · closes in 45 min" |

**Format:** metric and imperial boundary values (999 m, 1000 m, 9.95 km, 10 km; 0.09 mi, 0.1 mi), direction word buckets at each 22.5° edge.

**Cache:** coverage rule true/false cases, TTL fresh/stale, LRU eviction at 6th entry, corrupt JSON discarded.

### 13.2 Integration tests (mock `fetch`)
Success, empty result, HTTP 429, 504, timeout, malformed JSON, first endpoint failing and second succeeding, all endpoints failing (typed error), progressive radius stopping at the first radius with an eligible store, only-closed stores expanding the radius, cancellation of an in-flight request by a newer one.

### 13.3 Component tests (React Native Testing Library)
Age gate accept and decline, `Badge` variants show text and glyph, each state-machine state renders the right copy, Settings toggles change store values, Details screen redirects when there is no target.

### 13.4 E2E (Maestro)
Add an **E2E mode** (env flag, e.g. `EXPO_PUBLIC_E2E=1`) that injects a fixed location and fixture stores so flows are deterministic.
```yaml
appId: com.yourname.liquorcompass
---
- launchApp:
    clearState: true
- assertVisible: "Parley first, matey"
- tapOn: "Aye, I be of age"
- assertVisible: "Chart yer position"
- tapOn: "Allow location"
- assertVisible: "liquorCompass"
- assertVisible: "Unroll the chart"
- tapOn: "Unroll the chart"
- assertVisible: "The Chart"
- tapOn: "Back to compass"
- tapOn: "Settings"
- assertVisible: "Captain's Quarters"
```
Flows: happy path, age decline, permission denied then Open Settings visible, driving overlay (injected speed), offline banner (airplane mode).

### 13.5 Field-test checklist
- [ ] At least 3 to 4 devices, both platforms, different ages and magnetometer quality.
- [ ] Walk toward a known store: needle stays on it, distance decreases smoothly.
- [ ] Cross north (heading 359 to 1): no spin.
- [ ] Indoors, near metal, near a car: calibration banner appears and clears after a figure-8.
- [ ] Phone flat and upright.
- [ ] Standing still: needle stable, no flipping between near-equal stores.
- [ ] Passenger in a car: driving overlay appears, passenger override works, auto-resume works.
- [ ] Airplane mode: stale banner with last store.
- [ ] Permission revoked mid-session: lands on the denied screen.
- [ ] Spoofed locations: 3 or more cities, one rural, one with no stores within 75 km.
- [ ] Background for 10 minutes, then resume: sensors restart, data refreshes.
- [ ] Day and Night mode, 320 pt width, largest system font, Reduce Motion on, screen readers on.

### 13.6 Performance targets
- Cold start to first compass frame under about 2 s (cached) on a mid-range device.
- 10-minute session: acceptable battery drain (record before/after); sensors off in background.
- No dropped frames while the needle rotates (UI-thread animation, no per-tick `setState`).
- Memory flat over a 10-minute session (no leaking subscriptions).

---

## 14. CI/CD and Release

### 14.1 GitHub Actions (`.github/workflows/ci.yml`)
```yaml
name: CI
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm }
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm test -- --ci
```

### 14.2 `eas.json`
```json
{
  "cli": { "version": ">= 12.0.0", "appVersionSource": "remote" },
  "build": {
    "development": { "developmentClient": true, "distribution": "internal" },
    "preview": { "distribution": "internal", "android": { "buildType": "apk" } },
    "production": { "autoIncrement": true }
  }
}
```

### 14.3 Building
```bash
npm i -g eas-cli && eas login && eas build:configure
eas build -p android --profile preview            # cloud APK (free-tier queue limits apply)
eas build -p android --profile preview --local    # local APK (needs JDK + Android SDK)
```
Production Android uses an AAB for Play (`--profile production`). Local iOS builds require macOS.

### 14.4 Free distribution (Android)
Create a GitHub Release, attach the APK, and share the link. Testers must allow installs from unknown sources. Bump `version` for each release.

### 14.5 Google Play (one-time $25)
1. Create the developer account (new personal accounts may have extra closed-testing requirements; check current rules).
2. Create the app, upload an AAB to internal, then closed testing.
3. Complete the content rating, Data Safety form, target audience (adults), and privacy policy URL.
4. Promote to production.

### 14.6 Apple ($99/year)
1. Enroll in the Developer Program.
2. `eas build -p ios --profile production`, `eas submit -p ios`.
3. TestFlight beta, then App Store review. The age-rating questionnaire and privacy labels are the usual friction. Provide review notes explaining the age gate and that the app does not sell alcohol.

### 14.7 Store listing
- **Name:** liquorCompass: Treasure Map
- **Subtitle/short description:** "A pirate-treasure compass that points to the nearest liquor store."
- **Description (draft):** "Ahoy! liquorCompass turns the hunt for your nearest liquor store into a treasure map adventure. A red needle points the way, with the distance and whether the store looks open. Day and night map themes. Map data © OpenStreetMap contributors; locations and hours may be out of date. For adults of legal drinking age. Please drink responsibly."
- **Keywords:** compass, liquor, store finder, nearest, treasure map, pirate.
- **Category:** Navigation or Lifestyle (pick whichever the store accepts).
- **Screenshots:** compass (Day), compass close to arrival, details screen, Night mode. Check current required sizes.
- **Assets:** icon, privacy policy URL, support email, attribution line.

---

## 15. Risks and Edge-Case Catalog

### 15.1 Risks
| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Heading jitter or wrong direction on some devices | High | High | Vector smoothing, calibration flow, field-test 3 to 4 devices, magnetometer fallback only if needed |
| Needle flips between near-equal stores | High | Medium | Stickiness (6.5), tested |
| Overpass slow, rate-limited, or down | Medium | High | Caching, endpoint failover, small radii, one in-flight request, offline mode |
| OSM missing stores or hours, especially rural | High | Medium | "Hours unknown" is eligible; progressive radius; accuracy disclaimers |
| `opening_hours` library bundling or performance trouble | Medium | Medium | Isolated behind one function; swap or lazy-load |
| Store rejection (alcohol category, age gate, privacy) | Medium | High | Neutral store-locator positioning, honest questionnaires, review notes, responsible-use text |
| Expo Go lacks a needed native module | Low | Medium | Switch to a development build |
| Battery drain | Medium | Medium | Balanced accuracy, throttling, sensors off in background, keep-awake only on the compass |
| Encouraging impaired driving | Low | High | Driving gate, copy rules, responsible-use text |
| Free-tier changes (EAS, Sentry, mirrors) | Medium | Low | Keep local-build path; Sentry optional; endpoints in config |

### 15.2 Edge cases (each needs a defined behavior)
1. GPS jitter while standing still: distance interval of 10 m plus stickiness stops target flips.
2. Store at the user's exact location: arrival state; avoid a divide-by-zero or undefined bearing (use the last bearing).
3. Two stores with identical coordinates (mall): keep the first by id order; deterministic.
4. Node plus building outline for the same shop: dedupe (7.3).
5. Store with no name: "Liquor store".
6. Heading `-1` or `NaN`: fall back to magnetic; if both are unusable, hide the needle and show the calibration banner.
7. Speed `null` or `-1`: treat as not driving.
8. Mock or spoofed location (developer settings): works; no special handling.
9. Permission revoked mid-session: subscription errors are caught; navigate to the denied screen.
10. Location services off: separate copy from "denied".
11. Airplane mode at launch with no cache: error state with "Try again".
12. App backgrounded 30+ minutes: on resume re-check permission, restart watchers, refetch if stale.
13. Time zone and DST changes: compute status with the device's current time; recompute on resume.
14. Phone locale 24-hour vs 12-hour: format hours accordingly.
15. Very large distances (over 75 km): "desert" state, not a giant number.
16. Polar regions or date line: haversine and bearing handle them; covered by tests.
17. Corrupt or old cache and persisted settings: discard cache; run the settings migration.
18. Large font size: layouts scroll; nothing clips.
19. Phone held vertically: heading may be unreliable; the calibration banner and docs cover it.
20. Rapid screen focus changes: subscriptions are idempotent, with no duplicates.
21. Wrong country's public-holiday rules: `region` is passed; if unresolved, treat as unknown.
22. Overpass returns elements with partial tags or `center` missing: drop quietly, log in dev only.

---

## 16. Timeline, Definition of Done, v2 Backlog

### 16.1 Timeline (solo, part-time)
| Phase | Rough time |
|---|---|
| 0: Definition and wireframes | done |
| 1: Setup | 1 to 2 days |
| 2: Location and heading | 4 to 5 days |
| 3: Overpass data layer | 3 to 5 days |
| 4: Compass UI and screens | 4 to 5 days |
| 5: Fun layer | 3 to 5 days |
| 6: Safety, legal, privacy | 2 to 3 days |
| 7: Testing and hardening | 4 to 6 days |
| 8: Distribution | 2 to 4 days (plus store review if paying) |

About **5 to 8 weeks** part-time. Biggest risks: heading smoothing (Phase 2) and Overpass reliability plus target stability (Phase 3).

### 16.2 Definition of Done for v1
- [ ] All 8 MVP items in 1.1 work on iOS and Android devices.
- [ ] All 10 compass states in 8.4 and all rows in 9.6 verified.
- [ ] Unit, integration, component, and E2E tests pass in CI.
- [ ] Field checklist 13.5 fully ticked.
- [ ] Both themes, 320 pt width, large text, Reduce Motion, VoiceOver, and TalkBack verified.
- [ ] Privacy policy live; attribution and disclaimers visible in-app.
- [ ] No API keys, no location history stored, no analytics.
- [ ] A 5 to 10 person beta ran a week with no crash-level bugs.
- [ ] APK released on GitHub.

### 16.3 v2 backlog
Walking ETA, other categories (coffee, pizza, pharmacy), favorites, AR camera view, home-screen widget, Watch app, friends sharing a meeting point, more map themes (Retro Radar, Neon Arcade), localization (using `copy.ts`), optional lightweight backend if Overpass limits bite, optional anonymous analytics (opt-in).

---

## 17. Appendices

### A. Decision log
| Decision | Choice | Reason |
|---|---|---|
| Backend | None | Overpass needs no key; saves cost and ops |
| Data | OSM/Overpass | Free, no billing account |
| Storage | AsyncStorage | Works in Expo Go; MMKV later if needed |
| Needle model | Two layers, dial rotates by `-heading`, needle by `bearing - heading` | Keeps the dial tied to real-world north |
| Unknown hours | Eligible, labeled | OSM hours are often missing; never wrongly "closed" |
| Mini map | Decorative SVG | No tiles, no network, no licensing issues |
| Analytics | None in v1 | Simplest honest privacy story |
| Age gate | Neutral, self-attested | Legal age varies; no birthdate collected |

### B. First-day checklist
1. Run the commands in 3.2; confirm the app opens in Expo Go.
2. Set up the folders, TypeScript strictness, ESLint, Prettier, Jest.
3. Push to GitHub with CI green.
4. Load the fonts and render the themed component gallery.
5. Write `geo.ts` and its tests using the vectors in 13.1.

### C. Where the pieces are specified
Algorithms: 6. Data: 7. State: 8. Screens and states: 9. Tests: 13. Release: 14.