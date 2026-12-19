import { createServer } from 'node:http';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const key = process.env.GOOGLE_PLACES_API_KEY;
const port = Number(process.env.PLACES_SERVICE_PORT || 3001);
const limit = 1000;
const ledgerPath = resolve(process.env.PLACES_USAGE_FILE || 'server/.usage/monthly.json');
const fields = 'places.id,places.displayName,places.location,places.formattedAddress,places.businessStatus,places.currentOpeningHours,places.attributions';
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
async function reserve() {
  const task = queue.then(async () => {
    const { month, resetAt } = period();
    let ledger;
    try { ledger = JSON.parse(await readFile(ledgerPath, 'utf8')); }
    catch (error) {
      if (error.code !== 'ENOENT') throw new Error('Usage counter unavailable');
      const baseline = process.env.PLACES_MONTHLY_USED;
      if (baseline === undefined || !/^\d+$/.test(baseline)) throw new Error('Initial monthly usage is required');
      ledger = { month, used: Number(baseline) };
    }
    if (!Number.isSafeInteger(ledger.used) || ledger.used < 0 || typeof ledger.month !== 'string' || !/^\d{4}-\d{2}$/.test(ledger.month) || ledger.month > month) throw new Error('Invalid usage counter');
    if (ledger.month !== month) ledger = { month, used: 0 };
    if (ledger.used >= limit) { await saveLedger(ledger); return { allowed: false, resetAt }; }
    ledger.used++;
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
createServer(async (req, res) => {
  if (req.method !== 'POST' || req.url !== '/places/nearby') {
    failure(res, 404, 'BAD_RESPONSE', 'Route not found.'); return;
  }
  let input;
  try {
    let raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 2048) throw new Error('Request too large');
    }
    input = JSON.parse(raw);
    const { lat, lng, radius } = input;
    if (![lat, lng, radius].every(Number.isFinite) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || radius <= 0 || radius > 50000) throw new Error('Invalid search');
  } catch {
    failure(res, 400, 'BAD_RESPONSE', 'Invalid search coordinates or radius.'); return;
  }
  if (!key || key === 'YOUR_GOOGLE_API_KEY') { failure(res, 503, 'CONFIGURATION', 'Google Places is not configured.'); return; }
  let reservation;
  try { reservation = await reserve(); }
  catch { failure(res, 503, 'USAGE_UNAVAILABLE', 'Monthly usage could not be determined.'); return; }
  if (!reservation.allowed) {
    failure(res, 429, 'FREE_TIER_EXHAUSTED', 'Monthly free search allowance reached.', { resetAt: reservation.resetAt }); return;
  }
  try {
    const response = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': fields },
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
