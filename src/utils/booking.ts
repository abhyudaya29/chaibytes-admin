import { CrmRequestError } from '../services/api';
import type { CrmLead } from '../services/api';

export const localTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

export function validTimezone(zone: string) {
  if (!zone || /^[+-]/.test(zone)) return false;
  try {
    new Intl.DateTimeFormat(undefined, { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

export function activeHold(lead: CrmLead, now: number) {
  return (lead.status === 'new' || lead.status === 'contacted')
    && Boolean(lead.requested_start_time && lead.requested_end_time && lead.requested_timezone)
    && Date.parse(lead.booking_hold_until ?? '') > now
    && Date.parse(lead.requested_start_time ?? '') > now;
}

export function formatBookingDate(value: string, zone?: string | null, includeTime = false) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    ...(includeTime && { timeStyle: 'short' as const }),
    timeZone: zone && validTimezone(zone) ? zone : undefined,
  }).format(new Date(value));
}

export function formatBookingRange(start: string, end: string, zone?: string | null) {
  const formatter = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: zone && validTimezone(zone) ? zone : undefined,
  });
  return formatter.formatRange(new Date(start), new Date(end));
}

export function eventTime(start?: string | null, end?: string | null) {
  if (!start || !end || !Number.isFinite(Date.parse(start)) || !Number.isFinite(Date.parse(end))) return 'Time unavailable';
  if (start.length === 10) {
    const first = new Date(`${start}T00:00:00Z`);
    const last = new Date(Date.parse(`${end}T00:00:00Z`) - 86_400_000);
    const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
    return `${date.formatRange(first, last)} · All day`;
  }
  return formatBookingRange(start, end);
}

export function localDateTime(date: Date, zone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`;
}

export function resolveLocalDateTime(input: string, zone: string) {
  const wallTime = Date.parse(`${input}Z`);
  if (!Number.isFinite(wallTime)) throw new Error('Choose a valid date and time.');
  // Look on both sides of a clock change so ambiguous and skipped times are visible.
  const offsets = [-1, 0, 1].map(day => {
    const sample = wallTime + day * 86_400_000;
    return Date.parse(`${localDateTime(new Date(sample), zone)}Z`) - sample;
  });
  const candidates = [...new Set(offsets)].map(offset => new Date(wallTime - offset))
    .filter(candidate => localDateTime(candidate, zone) === input);
  if (candidates.length !== 1) {
    throw new Error('One of these times falls in a clock change. Choose another time or enter the booking in UTC.');
  }
  return candidates[0];
}

export function bookingError(error: unknown, fallback: string) {
  if (error instanceof TypeError) return `${fallback} Check your connection and retry.`;
  if (error instanceof CrmRequestError && error.status === 403) return 'Your account cannot access this organization. Switch organizations or contact an administrator.';
  if (error instanceof CrmRequestError && error.status === 409) return `${error.message.replace(/\.$/, '')}. Review the current request before trying again.`;
  if (error instanceof CrmRequestError && error.status >= 500) return `${error.message.replace(/\.$/, '')}. Try again. If Google access has expired, reconnect the calendar.`;
  return error instanceof Error ? error.message : fallback;
}

export function externalLink(value?: string | null) {
  return value && /^https:\/\//i.test(value) ? value : undefined;
}
