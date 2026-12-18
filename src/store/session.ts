export type FetchState = 'idle' | 'searching' | 'error' | 'ok';

// Session-only data is added with the location and Overpass phases.
export interface SessionState {
  fetchState: FetchState;
  currentTargetId: string | null;
}
