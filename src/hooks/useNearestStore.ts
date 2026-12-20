import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { useFocusEffect } from 'expo-router';
import { E2E_MODE, REQUERY_AGE_MS, REQUERY_MOVE_M, REQUERY_RESUME_MS, REFRESH_COOLDOWN_MS, SEARCH_RADII_M, STATUS_TICK_MS } from '@/constants/config';
import { PlacesError } from '@/services/places';
import { searchStores } from '@/services/search';
import { useSettingsStore } from '@/store/settings';
import { useSessionStore } from '@/store/session';
import { pickTarget } from '@/utils/selection';
import { haversineDistance } from '@/utils/geo';
import type { LatLng, PlacesFailure } from '@/utils/types';
import { E2E_LOCATION, E2E_STORE } from '@/constants/e2e';

export function useNearestStore(coords: LatLng | null) {
  const includeClosed = useSettingsStore((state) => state.includeClosed);
  const session = useSessionStore();
  const { stores, currentTargetId, setSession } = session;
  const [now, setNow] = useState(() => new Date());
  const active = useRef(false);
  const online = useRef(true);
  const controller = useRef<AbortController | null>(null);
  const queryCenter = useRef<LatLng | null>(session.lastFetchCenter);
  const lastFetch = useRef(session.lastFetchAt ?? 0);
  const lastRefresh = useRef(0);
  const blockedUntil = useRef(0);
  const backgroundAt = useRef(0);
  const coordsRef = useRef(coords);
  const closedRef = useRef(includeClosed);
  const searchRef = useRef<((point: LatLng) => Promise<void>) | null>(null);
  const target = useMemo(() => coords ? pickTarget(coords, stores, { includeClosed, currentId: currentTargetId, now }) : null, [coords, stores, includeClosed, currentTargetId, now]);
  useEffect(() => { setSession({ currentTargetId: target?.store.id ?? null }); }, [setSession, target?.store.id]);

  const search = useCallback(async (point: LatLng) => {
    if (!active.current) return;
    if (Date.now() < blockedUntil.current) return;
    if (E2E_MODE) {
      const now = Date.now();
      setSession({
        stores: [E2E_STORE],
        fetchState: 'ok',
        searchRadius: SEARCH_RADII_M[0],
        lastFetchAt: now,
        lastFetchCenter: E2E_LOCATION,
        requestCount: 1,
        error: null,
        isStale: false,
        isOffline: false,
      });
      return;
    }
    controller.current?.abort();
    queryCenter.current = point;
    if (!online.current) {
      setSession({ stores: [], fetchState: 'error', isOffline: true, error: { code: 'NETWORK', message: 'Offline. Connect to find nearby stores.' } });
      return;
    }
    const request = new AbortController();
    controller.current = request;
    setSession({ fetchState: 'searching', searchRadius: SEARCH_RADII_M[0], requestCount: 0, error: null, isOffline: false, isStale: true });
    try {
      const result = await searchStores(point, closedRef.current, request.signal, (radius, count) => {
        if (!request.signal.aborted) setSession({ searchRadius: radius, requestCount: count });
      });
      if (request.signal.aborted) return;
      lastFetch.current = Date.now();
      setSession({ stores: result.stores, fetchState: result.limited ? 'limited' : 'ok', searchRadius: result.radius,
        requestCount: result.requestCount, lastFetchAt: lastFetch.current, lastFetchCenter: point, isStale: result.limited, error: null });
    } catch (cause) {
      if (request.signal.aborted) return;
      const error: PlacesFailure = cause instanceof PlacesError ? cause.failure : { code: 'NETWORK', message: 'Could not search for nearby stores.' };
      if (error.code === 'FREE_TIER_EXHAUSTED' && error.resetAt) blockedUntil.current = Date.parse(error.resetAt);
      setSession({ stores: [], fetchState: 'error', error, isStale: false });
    }
  }, [setSession]);

  useEffect(() => {
    coordsRef.current = coords; searchRef.current = search;
  }, [coords, search]);
  useEffect(() => {
    closedRef.current = includeClosed;
  }, [includeClosed]);

  useFocusEffect(useCallback(() => {
    active.current = true;
    if (coordsRef.current && (!queryCenter.current || haversineDistance(coordsRef.current, queryCenter.current) > REQUERY_MOVE_M || Date.now() - lastFetch.current > REQUERY_AGE_MS)) void searchRef.current?.(coordsRef.current);
    const timer = setInterval(() => setNow(new Date()), STATUS_TICK_MS);
    const unsubscribe = NetInfo.addEventListener((state) => {
      if (state.isConnected === null) return;
      const connected = state.isConnected && state.isInternetReachable !== false;
      const restored = !online.current && connected;
      online.current = connected;
      setSession({ isOffline: !connected });
      if (!connected) {
        controller.current?.abort();
        setSession({ stores: [], fetchState: 'error', error: { code: 'NETWORK', message: 'Offline. Connect to find nearby stores.' } });
      } else if (restored && coordsRef.current) void searchRef.current?.(coordsRef.current);
    });
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') { backgroundAt.current = Date.now(); controller.current?.abort(); return; }
      setNow(new Date());
      if (backgroundAt.current && Date.now() - backgroundAt.current > REQUERY_RESUME_MS && coordsRef.current) void searchRef.current?.(coordsRef.current);
      backgroundAt.current = 0;
    });
    return () => { active.current = false; clearInterval(timer); unsubscribe(); subscription.remove(); controller.current?.abort(); };
  }, [setSession]));

  useEffect(() => {
    if (!coords || !active.current) return;
    if (!queryCenter.current || haversineDistance(coords, queryCenter.current) > REQUERY_MOVE_M) void search(coords);
  }, [coords, search]);

  const refresh = useCallback(() => {
    if (!coords || Date.now() - lastRefresh.current < REFRESH_COOLDOWN_MS) return;
    lastRefresh.current = Date.now(); void search(coords);
  }, [coords, search]);

  return { target, fetchState: session.fetchState, searchRadius: session.searchRadius, isStale: session.isStale,
    isOffline: session.isOffline, error: session.error, requestCount: session.requestCount, refresh };
}
