import { useEffect, useState } from 'react';
import { CalendarDays, ExternalLink, RefreshCcw } from 'lucide-react';
import { api } from '../../services/api';
import type { GoogleCalendarStatus, GoogleUpcomingMeetingsResponse } from '../../services/api';
import { useChai } from '../../context/ChaiContext';
import { bookingError, eventTime, externalLink, localTimezone } from '../../utils/booking';
import { BookingDialog, BookingError, BookingSkeleton } from './BookingUI';

export function GoogleCalendar({
  calendar,
  onDisconnect,
  hideUpcoming = false,
}: {
  calendar: GoogleCalendarStatus;
  onDisconnect: () => void;
  hideUpcoming?: boolean;
}) {
  const { addToast } = useChai();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [callback, setCallback] = useState(() => new URLSearchParams(window.location.search).get('connected') === 'true');

  async function connect() {
    setBusy(true);
    setCallback(false);
    setError('');
    try {
      window.location.assign(await api.getGoogleCalendarAuthorizationUrl());
    } catch (reason) {
      setError(bookingError(reason, 'Could not start the Google connection.'));
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    setError('');
    try {
      await api.disconnectGoogleCalendar();
      onDisconnect();
      setConfirming(false);
      setCallback(false);
      addToast('Google Calendar disconnected', 'success');
    } catch (reason) {
      setError(bookingError(reason, 'Could not disconnect Google Calendar.'));
    } finally {
      setBusy(false);
    }
  }

  const needsAccess = calendar.connected && !calendar.availability_authorized;

  return <div className={`booking-calendar-grid${hideUpcoming ? ' is-single' : ''}`}>
    <section className="booking-panel">
      <div className="booking-panel-heading">
        <CalendarDays size={22} aria-hidden="true" />
        <div><h2>Calendar connection</h2><p>This connection belongs to your signed-in account.</p></div>
      </div>
      {calendar.connected && calendar.google_email && <p className="booking-calendar-email">{calendar.google_email}</p>}
      {callback && calendar.connected && !needsAccess && <p className="booking-success-text" role="status">Google Calendar connected</p>}
      {needsAccess && <p className="booking-warning-text">Reconnect the same Google account and grant permission to check busy times.</p>}
      {!calendar.connected && <p>Connect Google Calendar to check availability, create events, and invite visitors with Google Meet.</p>}
      {error && !confirming && <BookingError>{error}</BookingError>}
      <div className="booking-actions">
        {(!calendar.connected || needsAccess) && <button type="button" className="booking-button booking-primary" disabled={busy} onClick={() => void connect()}>
          {busy && !confirming ? 'Opening Google…' : needsAccess ? 'Reconnect Google Calendar' : 'Connect Google Calendar'}
        </button>}
        {calendar.connected && <button type="button" className="booking-button booking-danger" disabled={busy}
          onClick={() => { setError(''); setConfirming(true); }}>Disconnect</button>}
      </div>
      {confirming && <BookingDialog title="Disconnect Google Calendar?" busy={busy} onClose={() => { setConfirming(false); setError(''); }}>
        <p>Bookings need a connected calendar. Reconnect the same Google account to manage the events you already created.</p>
        {error && <BookingError>{error}</BookingError>}
        <div className="booking-actions">
          <button type="button" autoFocus className="booking-button" disabled={busy} onClick={() => { setConfirming(false); setError(''); }}>Keep connected</button>
          <button type="button" className="booking-button booking-danger" disabled={busy} onClick={() => void disconnect()}>{busy ? 'Disconnecting…' : 'Disconnect'}</button>
        </div>
      </BookingDialog>}
    </section>
    {!hideUpcoming && <UpcomingEvents connected={calendar.connected} />}
  </div>;
}

function UpcomingEvents({ connected }: { connected: boolean }) {
  const [result, setResult] = useState<GoogleUpcomingMeetingsResponse | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!connected) return;
    let active = true;
    api.getGoogleUpcomingMeetings({ days: 7, limit: 50 }).then(data => {
      if (active) setResult(data);
    }).catch(reason => {
      if (active) setError(bookingError(reason, 'Could not load calendar events.'));
    });
    return () => { active = false; };
  }, [connected, attempt]);

  function refresh() {
    setError('');
    setResult(null);
    setAttempt(value => value + 1);
  }

  return <section className="booking-panel">
    <div className="booking-section-header">
      <div><h2>Upcoming events</h2><p>Next 7 days in Google Calendar · {localTimezone()}</p></div>
      {connected && <button type="button" className="booking-button booking-icon" aria-label="Refresh calendar events" onClick={refresh}><RefreshCcw size={17} /></button>}
    </div>
    {!connected ? <p>Connect Google Calendar to view your events here.</p>
      : error ? <BookingError retry={refresh}>{error}</BookingError>
      : !result ? <BookingSkeleton label="Loading upcoming events" />
      : !result.meetings.length ? <p>No calendar events in the next 7 days.</p>
      : <ul className="booking-events">
        {result.meetings.map(event => {
          const url = externalLink(event.html_link);
          return <li key={event.event_id}>
            <div><strong>{event.title || "Untitled event"}</strong><p>{eventTime(event.start, event.end)}</p></div>
            {url && <a className="booking-button booking-icon" href={url} target="_blank" rel="noreferrer" aria-label={`Open ${event.title} in Google Calendar`}><ExternalLink size={16} /></a>}
          </li>;
        })}
      </ul>}
  </section>;
}
