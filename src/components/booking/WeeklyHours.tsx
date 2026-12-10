import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { CalendarRange, Plus, X } from 'lucide-react';
import { api } from '../../services/api';
import type { BookingSettings } from '../../services/api';
import { useChai } from '../../context/ChaiContext';
import { bookingError, localTimezone, validTimezone } from '../../utils/booking';
import { BookingError, BookingSkeleton } from './BookingUI';

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
type WindowDraft = BookingSettings['weekly_hours'][number] & { key: number };
const timePattern = '(?:[01][0-9]|2[0-3]):[0-5][0-9]';
const startRegex = new RegExp(`^${timePattern}$`);
const endRegex = new RegExp(`^(?:${timePattern}|24:00)$`);

function windowError(window: WindowDraft) {
  if (!startRegex.test(window.start) || !endRegex.test(window.end)) return 'Use HH:MM. Midnight can be entered as 24:00 for the end.';
  if (window.end <= window.start) return 'Enter an end time after the start.';
  return '';
}

export function WeeklyHours({ readOnly = false }: { readOnly?: boolean }) {
  const [result, setResult] = useState<{ settings: BookingSettings | null } | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    api.getBookingSettings().then(settings => {
      if (active) setResult({ settings });
    }).catch(reason => {
      if (active) setError(bookingError(reason, 'Could not load weekly hours.'));
    });
    return () => { active = false; };
  }, [attempt]);

  if (error) return <BookingError retry={() => { setError(''); setAttempt(value => value + 1); }}>{error}</BookingError>;
  if (!result) return <BookingSkeleton label="Loading weekly hours" />;
  if (!readOnly) return <HoursForm initial={result.settings} />;
  const settings = result.settings;
  return <section className="booking-panel">
    <div className="booking-panel-heading">
      <CalendarRange size={22} aria-hidden="true" />
      <div><h2>Organization schedule</h2><p>Your organization owner manages these hours.</p></div>
    </div>
    {!settings ? <p>Weekly hours haven’t been set.</p> : <>
      <p>Time zone: {settings.timezone} · {settings.slot_duration_minutes}-minute sessions</p>
      <dl>{weekdays.map((day, weekday) => {
        const times = settings.weekly_hours.filter(window => window.weekday === weekday);
        return <div key={day} className="booking-day">
          <dt><strong>{day}</strong></dt>
          <dd>{times.length ? times.map(window => `${window.start}–${window.end}`).join(', ') : 'Closed'}</dd>
        </div>;
      })}</dl>
    </>}
  </section>;
}

function HoursForm({ initial }: { initial: BookingSettings | null }) {
  const { addToast } = useChai();
  const [settings, setSettings] = useState(initial);
  const [timezone, setTimezone] = useState(initial?.timezone ?? localTimezone);
  const [duration, setDuration] = useState(String(initial?.slot_duration_minutes ?? 60));
  const [gap, setGap] = useState(String(initial?.gap_minutes ?? 0));
  const [cap, setCap] = useState(initial?.max_slots_per_day?.toString() ?? '');
  const [hold, setHold] = useState(String(initial?.hold_minutes ?? 1440));
  const [windows, setWindows] = useState<WindowDraft[]>(() => initial?.weekly_hours.map((window, key) => ({ ...window, key })) ?? []);
  const [nextKey, setNextKey] = useState(windows.length);
  const [checkingZone, setCheckingZone] = useState(false);
  const [touched, setTouched] = useState<number[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const zoneError = checkingZone && !validTimezone(timezone.trim());

  function add(weekday: number) {
    setWindows(previous => [...previous, { key: nextKey, weekday, start: '', end: '' }]);
    setNextKey(nextKey + 1);
  }

  function update(key: number, field: 'start' | 'end', value: string) {
    setWindows(previous => previous.map(window => window.key === key ? { ...window, [field]: value } : window));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError('');
    setCheckingZone(true);
    setTouched(windows.map(window => window.key));
    if (!validTimezone(timezone.trim()) || windows.some(windowError)) {
      setError('Check the time zone and weekly hours before saving.');
      return;
    }
    const ordered = [...windows].sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start));
    const overlap = ordered.find((window, index) => {
      const previous = ordered[index - 1];
      return previous?.weekday === window.weekday && previous.end > window.start;
    });
    if (overlap) {
      setError(`${weekdays[overlap.weekday]} has overlapping hours. Adjust the windows so they do not overlap.`);
      return;
    }
    const payload: BookingSettings = {
      timezone: timezone.trim(),
      slot_duration_minutes: Number(duration),
      gap_minutes: Number(gap),
      max_slots_per_day: cap === '' ? null : Number(cap),
      hold_minutes: Number(hold),
      weekly_hours: ordered.map(({ weekday, start, end }) => ({ weekday, start, end })),
    };
    setSaving(true);
    try {
      setSettings(await api.saveBookingSettings(payload));
      addToast('Weekly hours saved', 'success');
    } catch (reason) {
      setError(bookingError(reason, 'Could not save weekly hours.'));
    } finally {
      setSaving(false);
    }
  }

  const closed = settings && settings.weekly_hours.length === 0;
  const summary = !settings ? 'Weekly hours haven’t been set.' : closed ? 'The public schedule is closed.' : `Public hours saved in ${settings.timezone}.`;

  return <form className="booking-form booking-hours" onSubmit={save}>
    <div className="booking-panel booking-schedule">
      <div className="booking-panel-heading">
        <CalendarRange size={22} aria-hidden="true" />
        <div><h2>Weekly hours</h2><p>{summary} Add one or more windows for each day you accept bookings.</p></div>
      </div>
      <fieldset disabled={saving}>
        {weekdays.map((day, weekday) => {
          const dayWindows = windows.filter(window => window.weekday === weekday);
          return <div key={day} className="booking-day">
            <h3>{day}</h3>
            <div className="booking-windows">
              {!dayWindows.length && <p>Closed</p>}
              {dayWindows.map((window, index) => {
                const validation = touched.includes(window.key) ? windowError(window) : '';
                const errorId = `hours-error-${window.key}`;
                return <div key={window.key}>
                  <div className="booking-window">
                    <label>
                      <span>Start <span className="sr-only">{day}, window {index + 1}</span></span>
                      <input required maxLength={5} placeholder="09:00" value={window.start}
                        aria-invalid={Boolean(validation)} aria-describedby={validation ? errorId : undefined}
                        onBlur={() => setTouched(current => [...current, window.key])}
                        onChange={event => update(window.key, 'start', event.target.value)} />
                    </label>
                    <label>
                      <span>End <span className="sr-only">{day}, window {index + 1}</span></span>
                      <input required maxLength={5} placeholder="17:00" value={window.end}
                        aria-invalid={Boolean(validation)} aria-describedby={validation ? errorId : undefined}
                        onBlur={() => setTouched(current => [...current, window.key])}
                        onChange={event => update(window.key, 'end', event.target.value)} />
                    </label>
                    <button type="button" className="booking-button booking-icon" aria-label={`Remove ${day} window ${index + 1}`}
                      onClick={() => setWindows(current => current.filter(item => item.key !== window.key))}><X size={16} /></button>
                  </div>
                  {validation && <p id={errorId} className="booking-invalid">{validation}</p>}
                </div>;
              })}
              <button type="button" className="booking-button" disabled={windows.length >= 70} aria-label={`Add hours for ${day}`} onClick={() => add(weekday)}>
                <Plus size={16} /> Add hours
              </button>
            </div>
          </div>;
        })}
      </fieldset>
      <p>Use 24-hour times. Enter 24:00 to end a window at midnight. Removing every window closes the public schedule when saved.</p>
    </div>
    <div className="booking-panel booking-rules">
      <h2>Booking rules</h2>
      <p>These settings apply to newly offered times. Existing requests and bookings stay on record.</p>
      <fieldset disabled={saving}>
        <label>Time zone<input required maxLength={64} placeholder="Asia/Kolkata" value={timezone}
          aria-invalid={zoneError} aria-describedby={zoneError ? 'schedule-zone-error' : undefined}
          onBlur={() => setCheckingZone(true)} onChange={event => setTimezone(event.target.value)} />
          {zoneError && <span id="schedule-zone-error" className="booking-invalid">Enter an IANA time zone such as Asia/Kolkata or UTC.</span>}
        </label>
        <label>Slot duration (minutes)<input type="number" required min={5} max={1440} value={duration} onChange={event => setDuration(event.target.value)} /></label>
        <label>Gap between slots (minutes)<input type="number" required min={0} max={1440} value={gap} onChange={event => setGap(event.target.value)} /></label>
        <label>Daily slot limit<input type="number" min={1} max={288} placeholder="No limit" value={cap} onChange={event => setCap(event.target.value)} />
          <small>The earliest slots count toward the limit before calendar conflicts are removed.</small>
        </label>
        <label>Request hold (minutes)<input type="number" required min={5} max={10080} value={hold} onChange={event => setHold(event.target.value)} />
          <small>The hold also ends when the requested time starts.</small>
        </label>
      </fieldset>
      {error && <BookingError>{error}</BookingError>}
      <button className="booking-button booking-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save weekly hours'}</button>
    </div>
  </form>;
}
