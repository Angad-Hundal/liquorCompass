import { create } from 'zustand';
import type { LatLng, Store, PlacesFailure } from '@/utils/types';

export type FetchState = 'idle' | 'searching' | 'error' | 'ok' | 'limited';
export interface SessionState {
  stores: Store[];
  fetchState: FetchState;
  searchRadius: number | null;
  lastFetchAt: number | null;
  lastFetchCenter: LatLng | null;
  requestCount: number;
  error: PlacesFailure | null;
  currentTargetId: string | null;
  isStale: boolean;
  isOffline: boolean;
  setSession: (patch: Partial<Omit<SessionState, 'setSession' | 'updateStoreHours' | 'reset'>>) => void;
  updateStoreHours: (storeId: string, openingHours: Store['openingHours']) => void;
  reset: () => void;
}
const initial = {
  stores: [] as Store[], fetchState: 'idle' as FetchState, searchRadius: null,
  lastFetchAt: null, lastFetchCenter: null, requestCount: 0, error: null,
  currentTargetId: null, isStale: false, isOffline: false,
};
export const useSessionStore = create<SessionState>((set) => ({
  ...initial,
  setSession: (patch) => set(patch),
  updateStoreHours: (storeId, openingHours) =>
    set((state) => ({
      stores: state.stores.map((store) =>
        store.id === storeId ? { ...store, openingHours } : store,
      ),
    })),
  reset: () => set(initial),
}));
