# Places request service

Run the app with ./start.sh. It starts the local Places service alongside Expo and stops it when Expo exits. The service can also be run separately with npm run places:serve.

The service loads `GOOGLE_PLACES_API_KEY`, `PLACES_MONTHLY_USED`, and optionally `PLACES_DETAILS_MONTHLY_USED` from the project root `.env` file. The tracked `.env.example` shows the placeholders. Replace the key placeholder in the local `.env`.
- `PLACES_MONTHLY_USED` is the baseline count of **Nearby Search Pro** events already used in the current billing month when the ledger is first created (cap: **5,000/month**).
- `PLACES_DETAILS_MONTHLY_USED` (defaults to `0`) is the baseline count of **Place Details Enterprise** events used for on-demand opening hours via `POST /places/hours` (cap: **1,000/month**).
Use zero only when there has been no prior usage. Without `PLACES_MONTHLY_USED`, requests pause with a usage unavailable error.

The service stores both SKU counters in `server/.usage/monthly.json` by default (legacy `{ month, used }` ledgers are migrated automatically with `used` mapped to `nearbyPro`). `PLACES_USAGE_FILE` can select a persistent file. This implementation supports one service process and one shared ledger. It counts every attempted Google request, including retries, and stops each SKU before exceeding its monthly free cap. Counters roll over at the start of the UTC month. Google billing reports may lag and other callers can consume the same allowance outside this service. Reconcile usage before relying on the limit.

The local service listens on port 3001 by default. In Expo development the app uses the Expo host address. `EXPO_PUBLIC_PLACES_SERVICE_URL` can specify a different service URL. A deployed app needs a reachable service URL and persistent counter storage.
