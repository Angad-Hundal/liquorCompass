import { create } from 'zustand';
import type { LatLng, Store, OverpassFailure } from '@/utils/types';

export type FetchState = 'idle' | 'searching' | 'error' | 'ok';
export interface SessionState {
  stores: Store[];
  fetchState: FetchState;
  searchRadius: number | null;
  lastFetchAt: number | null;
  lastFetchCenter: LatLng | null;
  error: OverpassFailure | null;
  currentTargetId: string | null;
  isStale: boolean;
  isOffline: boolean;
  setSession: (patch: Partial<Omit<SessionState, 'setSession'>>) => void;
  reset: () => void;
}
const initial = {
  stores: [], fetchState: 'idle' as FetchState, searchRadius: null, lastFetchAt: null,
  lastFetchCenter: null, error: null, currentTargetId: null, isStale: false, isOffline: false,
};
export const useSessionStore = create<SessionState>((set) => ({
  ...initial,
  setSession: (patch) => set(patch),
  reset: () => set(initial),
}));
