import type { OpenStatus, Store } from '@/utils/types';
import { REQUERY_AGE_MS } from '@/constants/config';

function timeLabel(date: Date) {
  return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}
function transition(value?: string): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : undefined;
}
export function getOpenStatus(store: Store, now = new Date()): OpenStatus {
  if (store.businessStatus === 'CLOSED_TEMPORARILY') return { kind: 'closed', label: 'Temporarily closed' };
  const hours = store.openingHours;
  if (hours?.openNow === undefined || now.getTime() - hours.observedAt >= REQUERY_AGE_MS) return { kind: 'unknown', label: 'Hours unknown' };
  const next = transition(hours.openNow ? hours.nextCloseTime : hours.nextOpenTime);
  if (next && next.getTime() <= now.getTime()) return { kind: 'unknown', label: 'Hours unknown' };
  if (hours.openNow) {
    const minutes = next ? Math.ceil((next.getTime() - now.getTime()) / 60_000) : null;
    return { kind: 'open', closesAt: next, label: minutes === null ? 'Open' : minutes < 60 ? 'Open · closes in ' + minutes + ' min' : 'Open · closes ' + timeLabel(next!) };
  }
  return { kind: 'closed', opensAt: next, label: next ? 'Closed · opens ' + next.toLocaleDateString() + ' ' + timeLabel(next) : 'Closed' };
}
