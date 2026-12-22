# liquorCompass

liquorCompass is an Expo / React Native compass that points to the nearest eligible liquor store. It combines device location and heading with Google Places data, with a pirate-treasure-map interface.

## Features

- Age gate and responsible-use messaging
- Live compass heading, distance, and direction hints
- Google Places store search with open/closed/unknown status
- Store details, Maps directions, sharing, and data disclaimers
- Day, night, and system themes
- Calibration, offline, low-accuracy, and driving-safety states
- E2E fixtures for deterministic Maestro tests

## Requirements

- Node.js 20
- npm
- Expo Go or a compatible development build
- A Google Places API key
- Optional: Expo Application Services (EAS) account for builds

## Setup

```bash
npm install
cp .env.example .env
```

Set `GOOGLE_PLACES_API_KEY`, `PLACES_MONTHLY_USED`, and `PLACES_DETAILS_MONTHLY_USED` in `.env`. Replace `GOOGLE_PLACES_API_KEY` with a real API key before starting the app.

Start Expo and the local Places request service:

```bash
./start.sh
```

Stop both processes with:

```bash
./stop.sh
```

For a standard Expo process only:

```bash
npm start
npm run places:serve
```

## Development

```bash
npm run lint
npm run typecheck
npm test -- --runInBand
npm run licenses:generate
```

Run the complete release validation:

```bash
npm run release:check
```

## E2E mode

Set `EXPO_PUBLIC_E2E=1` to use a fixed Saskatoon location and fixture store. Optional E2E speed:

```bash
EXPO_PUBLIC_E2E=1 EXPO_PUBLIC_E2E_SPEED=driving npm start
```

Maestro flows live in [`.maestro/`](./.maestro).

## Privacy and data

- Location is used only while the app is open.
- No location history, analytics, advertising identifiers, or accounts are stored by the app.
- Nearby-store coordinates and search parameters are sent to the request service and Google Places.
- Store responses are held in memory, not persisted by the app.

See the [privacy policy](./docs/privacy-policy.html), [Places service documentation](./server/README.md), and [store answers](./docs/STORE_ANSWERS.md).

## Distribution

The repository includes EAS profiles for:

- Android APK preview builds
- Android production/AAB builds
- iOS production builds

```bash
npm run build:apk
npm run build:apk:local
npm run build:android:production
npm run build:ios:production
```

Follow [RELEASE_CHECKLIST.md](./docs/RELEASE_CHECKLIST.md) for GitHub Releases and optional Play/App Store submissions. Store listing text is in [STORE_LISTING.md](./docs/STORE_LISTING.md).

## Testing and documentation

- [Master build plan](./docs/PLAN.md)
- [Phase 7 test report](./docs/TEST_REPORT.md)
