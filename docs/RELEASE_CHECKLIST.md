# Phase 8 release checklist

## Before a release

- [ ] Set `EXPO_PUBLIC_PLACES_SERVICE_URL` to a public HTTPS request-service URL in EAS.
- [ ] Deploy the request service with persistent usage-ledger storage.
- [ ] Reconcile Google Cloud billing before using the monthly allowance.
- [ ] Publish and verify the privacy policy URL.
- [ ] Run `npm run release:check`.
- [ ] Regenerate third-party licenses with `npm run licenses:generate`.
- [ ] Confirm the app version and Android package / iOS bundle identifier.
- [ ] Complete the physical-device checklist in [TEST_REPORT.md](./TEST_REPORT.md).

## Android APK

1. Install EAS CLI: `npm install --global eas-cli`
2. Sign in: `eas login`
3. Configure/build: `npm run build:apk`
4. Download the APK from the EAS build.
5. Create a GitHub Release.
6. Attach the APK and state the Android version and install instructions.
7. Ask a stranger or external tester to install and verify the link.

Testers must allow installs from unknown sources. The request service and privacy policy must be publicly reachable.

## Android Play Store (optional)

- [ ] Create or use the Google Play developer account.
- [ ] Build AAB: `npm run build:android:production`
- [ ] Submit or upload to Internal testing.
- [ ] Complete content rating and target audience.
- [ ] Complete Data Safety and privacy-policy URL.
- [ ] Complete closed testing requirements.
- [ ] Promote to production.

## Apple App Store (optional)

- [ ] Enroll in the Apple Developer Program.
- [ ] Build: `npm run build:ios:production`
- [ ] Submit with `npm run submit:ios`
- [ ] Complete TestFlight beta.
- [ ] Complete age rating and App Privacy details.
- [ ] Explain the store-locator and age-gate behavior in review notes.
