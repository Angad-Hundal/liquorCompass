import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { getLocales } from 'expo-localization';
import { useFocusEffect } from 'expo-router';
import { CACHE_TTL_MS, REQUERY_AGE_MS, REQUERY_MOVE_M, REQUERY_RESUME_MS, SEARCH_RADII_M, SHAKE_REQUERY_COOLDOWN_MS, STATUS_TICK_MS } from '@/constants/config';
import { loadCacheEntries, saveCacheEntry, touchCacheEntry, cacheEntryCoversUser, type CacheEntry } from '@/services/cache';
import { normalizeElements } from '@/services/normalize';
import { fetchOverpassElements, OverpassError } from '@/services/overpass';
import { useSettingsStore } from '@/store/settings';
import { useSessionStore } from '@/store/session';
import { eligibleCandidates, pickTarget } from '@/utils/selection';
import { haversineDistance } from '@/utils/geo';
import type { Candidate, LatLng, OverpassFailure } from '@/utils/types';

export function useNearestStore(coords: LatLng | null) {
  const includeClosed = useSettingsStore((state) => state.includeClosed);
  const { stores, fetchState, searchRadius, lastFetchAt, lastFetchCenter, currentTargetId, isStale, isOffline, error, setSession } = useSessionStore();
  const [now, setNow] = useState(() => new Date());
  const [online, setOnline] = useState(true);
  const active = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const lastRefresh = useRef(0);
  const lastActive = useRef(0);
  const coordsRef = useRef(coords);
  const queryCenterRef = useRef<LatLng | null>(null);
  const searchRef = useRef<((point: LatLng, force?: boolean) => Promise<void>) | null>(null);
  const region = getLocales()[0]?.regionCode;

  const target = useMemo<Candidate | null>(() => coords ? pickTarget(coords, stores, { includeClosed, currentId: currentTargetId, now, region: region ?? undefined }) : null, [coords, stores, includeClosed, currentTargetId, now, region]);
  useEffect(() => { setSession({ currentTargetId: target?.store.id ?? null }); }, [setSession, target?.store.id]);

  const consumeCache = useCallback(async (point: LatLng, entries?: CacheEntry[]) => {
    const available = entries ?? await loadCacheEntries();
    const rankedEntries = available.map((entry) => {
      const list = eligibleCandidates(point, entry.stores, { includeClosed, now: new Date(), region: region ?? undefined });
      const nearest = list[0]?.distance ?? null;
      return { entry, nearest, candidateCount: list.length };
    }).sort((a, b) => Number(b.candidateCount > 0) - Number(a.candidateCount > 0) || (a.nearest ?? Infinity) - (b.nearest ?? Infinity));
    const usable = rankedEntries.find(({ entry, nearest }) => nearest !== null && cacheEntryCoversUser(entry, point, nearest));
    const fallback = usable ?? rankedEntries.find((item) => item.candidateCount > 0);
    if (!fallback) return null;
    await touchCacheEntry(fallback.entry);
    const fresh = Date.now() - fallback.entry.fetchedAt < CACHE_TTL_MS;
    setSession({ stores: fallback.entry.stores, searchRadius: fallback.entry.radius, lastFetchAt: fallback.entry.fetchedAt, lastFetchCenter: { lat: fallback.entry.centerLat, lng: fallback.entry.centerLng }, isStale: !fresh || !usable, isOffline: !online });
    return { entry: fallback.entry, fresh: fresh && Boolean(usable) };
  }, [includeClosed, online, region, setSession]);

  const search = useCallback(async (point: LatLng, force = false) => {
    if (!active.current) return;
    controller.current?.abort();
    controller.current = null;
    queryCenterRef.current = point;
    const entries = await loadCacheEntries();
    const cached = await consumeCache(point, entries);
    const moved = lastFetchCenter ? haversineDistance(point, lastFetchCenter) > REQUERY_MOVE_M : true;
    const aged = !lastFetchAt || Date.now() - lastFetchAt > REQUERY_AGE_MS;
    if (!force && cached?.fresh && (!lastFetchCenter || (!moved && !aged))) {
      setSession({ fetchState: 'ok', error: null, isStale: false, isOffline: !online }); return;
    }
    if (!online) {
      setSession({ fetchState: cached || stores.length ? 'ok' : 'error', isOffline: true, isStale: true, error: cached || stores.length ? null : { code: 'NETWORK', message: 'You are offline and no cached stores are available.' } }); return;
    }
    const request = new AbortController(); controller.current = request;
    setSession({ fetchState: 'searching', searchRadius: SEARCH_RADII_M[0], isOffline: false, error: null });
    try {
      for (const radius of SEARCH_RADII_M) {
        if (request.signal.aborted) return;
        setSession({ searchRadius: radius });
        const elements = await fetchOverpassElements(point, radius, request.signal);
        const found = normalizeElements(elements);
        const eligible = eligibleCandidates(point, found, { includeClosed, now: new Date(), region: region ?? undefined });
        const entry: CacheEntry = { v: 1, centerLat: point.lat, centerLng: point.lng, radius, fetchedAt: Date.now(), stores: found };
        await saveCacheEntry(entry);
        if (eligible.length) {
          setSession({ stores: found, fetchState: 'ok', searchRadius: radius, lastFetchAt: entry.fetchedAt, lastFetchCenter: point, error: null, isStale: false, isOffline: false }); return;
        }
        if (radius === SEARCH_RADII_M[SEARCH_RADII_M.length - 1]) {
          setSession({ stores: found, fetchState: 'ok', searchRadius: radius, lastFetchAt: entry.fetchedAt, lastFetchCenter: point, error: null, isStale: false, isOffline: false }); return;
        }
      }
    } catch (cause) {
      if (request.signal.aborted) return;
      const failure: OverpassFailure = cause instanceof OverpassError ? { code: cause.code, message: cause.message } : { code: 'NETWORK', message: 'Could not search for nearby stores.' };
      setSession({ fetchState: cached || stores.length ? 'ok' : 'error', error: failure, isStale: true, isOffline: false });
    }
  }, [consumeCache, includeClosed, lastFetchAt, lastFetchCenter, online, region, setSession, stores.length]);

  const refresh = useCallback(() => {
    if (!coords || Date.now() - lastRefresh.current < SHAKE_REQUERY_COOLDOWN_MS) return;
    lastRefresh.current = Date.now(); void search(coords, true);
  }, [coords, search]);

  useEffect(() => { coordsRef.current = coords; searchRef.current = search; }, [coords, search]);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const connected = Boolean(state.isConnected && state.isInternetReachable !== false);
      setOnline(connected); setSession({ isOffline: !connected });
    });
    const appState = AppState.addEventListener('change', (value) => {
      if (value === 'active') {
        const elapsed = lastActive.current ? Date.now() - lastActive.current : 0; lastActive.current = Date.now(); setNow(new Date());
        if (elapsed > REQUERY_RESUME_MS && coords) void search(coords);
      } else lastActive.current = Date.now();
    });
    return () => { unsubscribe(); appState.remove(); };
  }, [coords, search, setSession]);

  useFocusEffect(useCallback(() => {
    active.current = true;
    if (coordsRef.current) void searchRef.current?.(coordsRef.current);
    const timer = setInterval(() => setNow(new Date()), STATUS_TICK_MS);
    return () => { active.current = false; clearInterval(timer); controller.current?.abort(); };
  }, []));

  useEffect(() => {
    if (!coords || !active.current) return;
    const last = queryCenterRef.current ?? lastFetchCenter;
    if (!last || haversineDistance(coords, last) > REQUERY_MOVE_M) void search(coords);
  }, [coords, lastFetchCenter, search]);

  return { target, fetchState, searchRadius, isStale, isOffline, error, refresh };
}
