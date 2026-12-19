import { createServer } from 'node:http';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const key = process.env.GOOGLE_PLACES_API_KEY;
const port = Number(process.env.PLACES_SERVICE_PORT || 3001);
const limits = {
  nearbyPro: 5000,
  detailsEnterprise: 1000,
};
const ledgerPath = resolve(process.env.PLACES_USAGE_FILE || 'server/.usage/monthly.json');
// Pro SKU fields (5,000 free/month). Opening hours are fetched on demand via Place Details.
const nearbyFields = 'places.id,places.displayName,places.location,places.formattedAddress,places.businessStatus,places.attributions';
const hoursFields = 'currentOpeningHours';
const placeIdPattern = /^[A-Za-z0-9_-]{1,256}$/;
let queue = Promise.resolve();

function period() {
  const now = new Date();
  const month = now.getUTCFullYear() + '-' + String(now.getUTCMonth() + 1).padStart(2, '0');
  const resetAt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString();
  return { month, resetAt };
}
async function saveLedger(ledger) {
  await mkdir(dirname(ledgerPath), { recursive: true });
  await writeFile(ledgerPath + '.tmp', JSON.stringify(ledger));
  await rename(ledgerPath + '.tmp', ledgerPath);
}
function normalizeLedger(raw, currentMonth) {
  if (!raw || typeof raw.month !== 'string' || !/^\d{4}-\d{2}$/.test(raw.month) || raw.month > currentMonth) {
    throw new Error('Invalid usage counter');
  }
  if (raw.month !== currentMonth) {
    return { month: currentMonth, nearbyPro: 0, detailsEnterprise: 0 };
  }
  // Support migrating legacy single-counter ledgers ({ month, used }).
  const nearbyPro = Number.isSafeInteger(raw.nearbyPro)
    ? raw.nearbyPro
    : Number.isSafeInteger(raw.used)
      ? raw.used
      : null;
  const detailsEnterprise = Number.isSafeInteger(raw.detailsEnterprise)
    ? raw.detailsEnterprise
    : 0;
  if (nearbyPro === null || nearbyPro < 0 || detailsEnterprise < 0) {
    throw new Error('Invalid usage counter');
  }
  return { month: currentMonth, nearbyPro, detailsEnterprise };
}
async function reserve(sku) {
  const limit = limits[sku];
  const task = queue.then(async () => {
    const { month, resetAt } = period();
    let ledger;
    try {
      const parsed = JSON.parse(await readFile(ledgerPath, 'utf8'));
      ledger = normalizeLedger(parsed, month);
    } catch (error) {
      if (error.code !== 'ENOENT') throw new Error('Usage counter unavailable');
      const baseline = process.env.PLACES_MONTHLY_USED;
      if (baseline === undefined || !/^\d+$/.test(baseline)) throw new Error('Initial monthly usage is required');
      const detailsBaseline = process.env.PLACES_DETAILS_MONTHLY_USED ?? '0';
      if (!/^\d+$/.test(detailsBaseline)) throw new Error('Invalid details monthly usage');
      ledger = { month, nearbyPro: Number(baseline), detailsEnterprise: Number(detailsBaseline) };
    }
    if (ledger[sku] >= limit) {
      await saveLedger(ledger);
      return { allowed: false, resetAt };
    }
    ledger[sku]++;
    await saveLedger(ledger);
    return { allowed: true, resetAt };
  });
  queue = task.catch(() => undefined);
  return task;
}
function respond(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}
function failure(res, status, code, message, extra = {}) {
  respond(res, status, { error: { code, message, ...extra } });
}
async function readJsonBody(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 2048) throw new Error('Request too large');
  }
  return JSON.parse(raw);
}
createServer(async (req, res) => {
  if (req.method !== 'POST' || (req.url !== '/places/nearby' && req.url !== '/places/hours')) {
    failure(res, 404, 'BAD_RESPONSE', 'Route not found.'); return;
  }
  if (!key || key === 'YOUR_GOOGLE_API_KEY') {
    failure(res, 503, 'CONFIGURATION', 'Google Places is not configured.'); return;
  }

  if (req.url === '/places/hours') {
    let placeId;
    try {
      const input = await readJsonBody(req);
      placeId = typeof input?.placeId === 'string' ? input.placeId.trim() : '';
      if (!placeIdPattern.test(placeId)) throw new Error('Invalid placeId');
    } catch {
      failure(res, 400, 'BAD_RESPONSE', 'Invalid place ID.'); return;
    }
    let reservation;
    try { reservation = await reserve('detailsEnterprise'); }
    catch { failure(res, 503, 'USAGE_UNAVAILABLE', 'Monthly usage could not be determined.'); return; }
    if (!reservation.allowed) {
      failure(res, 429, 'FREE_TIER_EXHAUSTED', 'Monthly free opening hours allowance reached.', { resetAt: reservation.resetAt }); return;
    }
    try {
      const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, {
        method: 'GET',
        headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': hoursFields },
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) {
        failure(res, response.status === 429 ? 429 : 502, response.status === 429 ? 'RATE_LIMITED' : 'NETWORK', 'Google Places could not fetch opening hours.'); return;
      }
      const body = await response.json();
      respond(res, 200, { currentOpeningHours: body.currentOpeningHours ?? null });
    } catch (error) {
      failure(res, 502, error.name === 'TimeoutError' ? 'TIMEOUT' : 'BAD_RESPONSE', 'Google Places could not fetch opening hours.');
    }
    return;
  }

  let input;
  try {
    input = await readJsonBody(req);
    const { lat, lng, radius } = input;
    if (![lat, lng, radius].every(Number.isFinite) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || radius <= 0 || radius > 50000) throw new Error('Invalid search');
  } catch {
    failure(res, 400, 'BAD_RESPONSE', 'Invalid search coordinates or radius.'); return;
  }
  let reservation;
  try { reservation = await reserve('nearbyPro'); }
  catch { failure(res, 503, 'USAGE_UNAVAILABLE', 'Monthly usage could not be determined.'); return; }
  if (!reservation.allowed) {
    failure(res, 429, 'FREE_TIER_EXHAUSTED', 'Monthly free search allowance reached.', { resetAt: reservation.resetAt }); return;
  }
  try {
    const response = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': nearbyFields },
      body: JSON.stringify({
        includedTypes: ['liquor_store'], maxResultCount: 20, rankPreference: 'DISTANCE',
        locationRestriction: { circle: { center: { latitude: input.lat, longitude: input.lng }, radius: input.radius } },
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      failure(res, response.status === 429 ? 429 : 502, response.status === 429 ? 'RATE_LIMITED' : 'NETWORK', 'Google Places could not complete the search.'); return;
    }
    const body = await response.json();
    respond(res, 200, body);
  } catch (error) {
    failure(res, 502, error.name === 'TimeoutError' ? 'TIMEOUT' : 'BAD_RESPONSE', 'Google Places could not complete the search.');
  }
}).listen(port, () => console.info('Places service listening on port ' + port));
