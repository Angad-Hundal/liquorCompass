import { ENDPOINT_COOLDOWN_MS, FETCH_ABORT_LONG_MS, FETCH_ABORT_MS, OVERPASS_ENDPOINTS, OVERPASS_LONG_TIMEOUT_S, OVERPASS_RETRY_DELAYS_MS, OVERPASS_TIMEOUT_S } from '@/constants/config';
import type { LatLng, OverpassErrorCode } from '@/utils/types';
import type { OverpassElement } from '@/services/normalize';

const cooldowns = new Map<string, number>();
let activeController: AbortController | null = null;
export class OverpassError extends Error {
  constructor(public code: OverpassErrorCode, message: string) { super(message); this.name = 'OverpassError'; }
}
export function buildOverpassQuery(center: LatLng, radius: number) {
  const timeout = radius > 30_000 ? OVERPASS_LONG_TIMEOUT_S : OVERPASS_TIMEOUT_S;
  return `[out:json][timeout:${timeout}];\nnwr["shop"="alcohol"](around:${radius},${center.lat.toFixed(5)},${center.lng.toFixed(5)});\nout center tags;`;
}
const sleep = (ms: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
  const timer = setTimeout(resolve, ms);
  signal?.addEventListener('abort', () => { clearTimeout(timer); reject(new OverpassError('ABORTED', 'Search cancelled.')); }, { once: true });
});
function abortError(signal?: AbortSignal): OverpassError { return new OverpassError(signal?.aborted ? 'ABORTED' : 'TIMEOUT', signal?.aborted ? 'Search cancelled.' : 'The Overpass request timed out.'); }
export async function fetchOverpassElements(center: LatLng, radius: number, externalSignal?: AbortSignal): Promise<OverpassElement[]> {
  activeController?.abort();
  const controller = new AbortController(); activeController = controller;
  const onAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onAbort, { once: true });
  let lastError: OverpassError = new OverpassError('NETWORK', 'Could not reach an Overpass server.');
  const timeoutMs = radius > 30_000 ? FETCH_ABORT_LONG_MS : FETCH_ABORT_MS;
  try {
    for (let round = 0; round <= OVERPASS_RETRY_DELAYS_MS.length; round++) {
      for (const endpoint of OVERPASS_ENDPOINTS) {
        if (controller.signal.aborted) throw abortError(controller.signal);
        if (round === 0 && (cooldowns.get(endpoint) ?? 0) > Date.now()) continue;
        const endpointController = new AbortController();
        const timeout = setTimeout(() => endpointController.abort(), timeoutMs);
        const relay = () => endpointController.abort();
        controller.signal.addEventListener('abort', relay, { once: true });
        try {
          const query = buildOverpassQuery(center, radius);
          const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'liquorCompass/1.0' }, body: `data=${encodeURIComponent(query)}`, signal: endpointController.signal });
          if (!response.ok) {
            const limited = response.status === 429;
            if (![429, 502, 503, 504].includes(response.status)) throw new OverpassError('BAD_RESPONSE', `Overpass returned HTTP ${response.status}.`);
            throw new OverpassError(limited ? 'RATE_LIMITED' : 'NETWORK', `Overpass returned HTTP ${response.status}.`);
          }
          let body: unknown;
          try { body = await response.json(); } catch { throw new OverpassError('BAD_RESPONSE', 'Overpass returned malformed JSON.'); }
          if (!body || typeof body !== 'object' || !Array.isArray((body as { elements?: unknown }).elements)) throw new OverpassError('BAD_RESPONSE', 'Overpass returned an invalid response.');
          cooldowns.delete(endpoint);
          return (body as { elements: OverpassElement[] }).elements;
        } catch (error) {
          if (controller.signal.aborted) throw abortError(controller.signal);
          const timedOut = endpointController.signal.aborted;
          lastError = error instanceof OverpassError ? error : timedOut ? new OverpassError('TIMEOUT', 'The Overpass request timed out.') : new OverpassError('NETWORK', 'Could not reach an Overpass server.');
          cooldowns.set(endpoint, Date.now() + ENDPOINT_COOLDOWN_MS);
        } finally { clearTimeout(timeout); controller.signal.removeEventListener('abort', relay); }
      }
      if (round < OVERPASS_RETRY_DELAYS_MS.length) await sleep(OVERPASS_RETRY_DELAYS_MS[round], controller.signal);
    }
    throw lastError;
  } finally {
    externalSignal?.removeEventListener('abort', onAbort);
    if (activeController === controller) activeController = null;
  }
}
export function resetOverpassStateForTests() { activeController?.abort(); activeController = null; cooldowns.clear(); }
