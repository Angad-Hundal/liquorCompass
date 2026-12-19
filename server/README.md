# Places request service

Run the app with ./start.sh. It starts the local Places service alongside Expo and stops it when Expo exits. The service can also be run separately with npm run places:serve.

The service loads GOOGLE_PLACES_API_KEY and PLACES_MONTHLY_USED from the project root .env file. The tracked .env.example shows the placeholders. Replace the key placeholder in the local .env. PLACES_MONTHLY_USED is the number of Nearby Search Enterprise events already used in the current billing month when the ledger is first created. Use zero only when there has been no prior usage. Without a baseline, requests pause with a usage unavailable error.

The service stores its counter in server/.usage/monthly.json by default. PLACES_USAGE_FILE can select a persistent file. This implementation supports one service process and one shared ledger. It counts every attempted Google request, including retries, and stops at 1,000. The counter rolls over at the start of the UTC month. Google billing reports may lag and other callers can consume the same allowance outside this service. The counter cannot guarantee zero Google charges when usage occurs outside it or billing periods differ. Reconcile usage before relying on the limit.

The local service listens on port 3001 by default. In Expo development the app uses the Expo host address. EXPO_PUBLIC_PLACES_SERVICE_URL can specify a different service URL. A deployed app needs a reachable service URL and persistent counter storage.
