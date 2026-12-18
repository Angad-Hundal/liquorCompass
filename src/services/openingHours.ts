import opening_hours from 'opening_hours';
import type { OpenStatus, Store } from '@/utils/types';

function timeLabel(date: Date) {
  return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}
function relativeDay(date: Date, now: Date) {
  const days = Math.floor((new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86_400_000);
  if (days === 1) return 'tomorrow ';
  if (days > 1) return `${date.toLocaleDateString(undefined, { weekday: 'short' })} `;
  return '';
}
const unknown = (): OpenStatus => ({ kind: 'unknown', label: 'Hours unknown' });
export function getOpenStatus(store: Store, now = new Date(), region?: string): OpenStatus {
  if (!store.openingHours) return unknown();
  try {
    const hours = new opening_hours(store.openingHours, { lat: String(store.lat), lon: String(store.lng), address: { country_code: region?.toLowerCase() } });
    if (hours.getUnknown(now)) return unknown();
    const isOpen = hours.getState(now);
    const next = hours.getNextChange(now);
    if (!next) return { kind: isOpen ? 'open' : 'closed', label: isOpen ? 'Open' : 'Closed' };
    if (isOpen) {
      const minutes = Math.max(0, Math.round((next.getTime() - now.getTime()) / 60_000));
      return { kind: 'open', closesAt: next, label: minutes < 60 ? `Open · closes in ${minutes} min` : `Open · closes ${timeLabel(next)}` };
    }
    return { kind: 'closed', opensAt: next, label: `Closed · opens ${relativeDay(next, now)}${timeLabel(next)}` };
  } catch { return unknown(); }
}
