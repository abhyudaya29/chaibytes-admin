import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { CalendarDays, ExternalLink, Video } from 'lucide-react';
import { api, CrmRequestError } from '../../services/api';
import type { CrmLead, GoogleCalendarBooking, GoogleCalendarStatus, CreateGoogleCalendarBookingPayload } from '../../services/api';
import { useChai } from '../../context/ChaiContext';
import { bookingError, externalLink, formatBookingDate, formatBookingRange, localDateTime, localTimezone, resolveLocalDateTime, validTimezone } from '../../utils/booking';
import { BookingDialog, BookingError, BookingLink, BookingSkeleton } from './BookingUI';
import { useActiveHold } from './useActiveHold';

interface LeadBookingProps {
  lead: CrmLead;
  calendar: GoogleCalendarStatus | null;
  onLeadChange: (lead: CrmLead) => void;
  calendarMemberName?: string;
  canConnectCalendar?: boolean;
  queue?: boolean;
  disabled?: boolean;
  onPeek?: () => void;
  onBusyChange?: (busy: boolean) => void;
}

export function LeadBooking({
  lead,
  calendar,
  onLeadChange,
  calendarMemberName,
  canConnectCalendar = true,
  queue,
  disabled = false,
  onPeek,
  onBusyChange,
}: LeadBookingProps) {
  const { addToast } = useChai();
  const [booking, setBooking] = useState<GoogleCalendarBooking | null>(null);
  const [loading, setLoading] = useState(true);
  const [readError, setReadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [action, setAction] = useState<'confirm' | 'decline' | 'cancel' | 'save' | null>(null);
  const [decision, setDecision] = useState<'decline' | 'cancel' | null>(null);
  const [editing, setEditing] = useState(false);
  const locked = useRef(false);
  const headingId = useId();
  const held = useActiveHold(lead);
  const expiry = lead.booking_hold_until;
  const canConfirm = Boolean(calendar?.connected && calendar.availability_authorized);
  const connectLabel = calendar?.connected ? 'Reconnect Google Calendar' : 'Connect Google Calendar';
  const calendarPath = api.isTherapistOrganization() ? '/settings/team' : '/bookings/calendar';

  useEffect(() => {
    let current = true;
    api.getCrmLeadBooking(lead.id).then(value => {
      if (current) setBooking(value);
    }).catch(error => {
      if (current) setReadError(bookingError(error, 'Could not load booking.'));
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, [lead.id]);

  async function refreshBooking() {
    setLoading(true);
    setReadError('');
    try {
      const [nextLead, nextBooking] = await Promise.all([api.getCrmLead(lead.id), api.getCrmLeadBooking(lead.id)]);
      setBooking(nextBooking);
      onLeadChange(nextLead);
    } catch (error) {
      setReadError(bookingError(error, 'Could not reload the booking.'));
    } finally {
      setLoading(false);
    }
  }

  async function mutate(kind: NonNullable<typeof action>, payload?: CreateGoogleCalendarBookingPayload) {
    if (locked.current || disabled) return;
    locked.current = true;
    setAction(kind);
    onBusyChange?.(true);
    setActionError('');
    try {
      if (kind === 'decline') {
        onLeadChange(await api.updateCrmLead(lead.id, { status: 'lost' }));
        addToast('Booking request declined', 'success');
      } else if (kind === 'cancel') {
        await api.cancelCrmLeadBooking(lead.id);
        setBooking(null);
        onLeadChange({ ...lead, status: 'contacted', booking_hold_until: null });
        addToast('Booking cancelled', 'success');
      } else {
        const saved = booking && payload
          ? await api.rescheduleCrmLeadBooking(lead.id, payload)
          : await api.bookCrmLead(lead.id, payload);
        setBooking(saved);
        onLeadChange({ ...lead, status: 'booked', booking_hold_until: null });
        setEditing(false);
        addToast(booking ? 'Booking rescheduled' : 'Booking confirmed', 'success');
      }
      setDecision(null);
    } catch (error) {
      setActionError(bookingError(error, 'Could not save the booking.'));
      if (error instanceof CrmRequestError && error.status === 409) {
        try {
          const [currentLead, currentBooking] = await Promise.all([api.getCrmLead(lead.id), api.getCrmLeadBooking(lead.id)]);
          setBooking(currentBooking);
          onLeadChange(currentLead);
        } catch {
          // Keep the original error visible for retry.
        }
      }
    } finally {
      locked.current = false;
      setAction(null);
      onBusyChange?.(false);
    }
  }

  const busy = Boolean(action) || disabled;
  const closed = lead.status === 'lost' || lead.status === 'closed';
  const bookedRange = booking && formatBookingRange(booking.start_time, booking.end_time, booking.timezone);
  const requestRange = lead.requested_start_time && lead.requested_end_time
    ? formatBookingRange(lead.requested_start_time, lead.requested_end_time, lead.requested_timezone) : null;
  const showManual = !booking && !held && !closed && lead.status !== 'booked';
  const canEdit = booking ? Boolean(calendar?.connected) : canConfirm;
  const meet = externalLink(booking?.meet_url);
  const calendarEvent = externalLink(booking?.calendar_html_link);

  return <section className="booking-ui booking-detail" aria-labelledby={headingId}>
    <h3 id={headingId}>{queue ? 'Booking details' : 'Session booking'}</h3>
    {loading ? <BookingSkeleton label="Loading booking details" /> : readError ? (
      <BookingError retry={refreshBooking}>{readError}</BookingError>
    ) : <>
      {(booking || requestRange) && <div className="booking-ticket">
        <CalendarDays aria-hidden="true" size={22} />
        <div>
          <p className={booking ? 'booking-success-text' : held ? 'booking-warning-text' : ''}>
            {booking ? 'Booking confirmed' : held ? 'Requested time · On hold' : 'Original requested time'}
          </p>
          <strong>{bookedRange || requestRange}</strong>
          <p>{booking?.timezone || lead.requested_timezone}</p>
          {held && expiry && <p>Held until {formatBookingDate(expiry, lead.requested_timezone, true)}</p>}
          {!booking && !held && requestRange && <p>{closed ? 'This request is closed.' : 'This time is no longer held.'}</p>}
        </div>
      </div>}
      {booking && requestRange && <details className="booking-meta">
        <summary>Original request</summary>
        <p>{requestRange} · {lead.requested_timezone}</p>
      </details>}
      {held && <p>Confirm this time to create a Google Meet link and invite {lead.email}.</p>}
      {lead.status === 'booked' && !booking && <p>This lead has no linked calendar event. Refresh to check again.</p>}
      {!closed && (held || showManual || booking) && calendar && (!calendar.connected || (!booking && !calendar.availability_authorized)) && (
        <div className="booking-notice">
          <p>{canConnectCalendar
            ? calendar.connected
              ? 'Google Calendar needs permission to check for busy times.'
              : 'Connect your Google Calendar to manage bookings.'
            : `${calendarMemberName || 'The assigned therapist'} needs a connected Google Calendar with booking permissions.`}</p>
          {canConnectCalendar && <BookingLink to={calendarPath} className="booking-button">{connectLabel}</BookingLink>}
        </div>
      )}
      {actionError && !decision && <BookingError>{actionError}</BookingError>}
      {held && <div className="booking-actions">
        <button type="button" className="booking-button booking-primary" disabled={busy || !canConfirm} onClick={() => void mutate('confirm')}>
          {action === 'confirm' ? 'Confirming…' : 'Confirm booking'}
        </button>
        <button type="button" className="booking-button booking-danger" disabled={busy} onClick={() => { setActionError(''); setDecision('decline'); }}>Decline request</button>
      </div>}
      {booking && <div className="booking-actions">
        {meet && <a className="booking-button booking-primary" href={meet} target="_blank" rel="noreferrer"><Video size={16} /> Join Google Meet</a>}
        {calendarEvent && <a className="booking-button" href={calendarEvent} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Open in Calendar</a>}
        {!editing && <button type="button" className="booking-button" disabled={busy || !canEdit} onClick={() => { setActionError(''); setEditing(true); }}>Reschedule</button>}
        <button type="button" className="booking-button booking-danger" disabled={busy || !calendar?.connected} onClick={() => { setActionError(''); setDecision('cancel'); }}>Cancel booking</button>
      </div>}
      {showManual && !editing && <button type="button" className="booking-button booking-primary" disabled={busy || !canEdit} onClick={() => { setActionError(''); setEditing(true); }}>Schedule booking</button>}
      {editing && (booking || showManual) && <ManualBooking
        booking={booking} preferredZone={lead.requested_timezone} busy={busy} canSave={canEdit}
        onCancel={() => { setEditing(false); setActionError(''); }} onSave={payload => void mutate('save', payload)}
      />}
      {!booking && !held && closed && !requestRange && <p>This lead is closed.</p>}
      {onPeek && <button type="button" className="booking-button" disabled={busy} onClick={onPeek}>Refresh request details</button>}
      {decision && <BookingDialog
        title={decision === 'decline' ? 'Decline this request?' : 'Cancel this booking?'}
        busy={busy} onClose={() => { setDecision(null); setActionError(''); }}
      >
        <p>{decision === 'decline'
          ? `Release ${requestRange} and mark the lead as lost.`
          : `Remove the Google Calendar event for ${bookedRange} and return the lead to Contacted.`}</p>
        {actionError && <BookingError>{actionError}</BookingError>}
        <div className="booking-actions">
          <button type="button" autoFocus className="booking-button" disabled={busy} onClick={() => { setDecision(null); setActionError(''); }}>
            {decision === 'decline' ? 'Keep request' : 'Keep booking'}
          </button>
          <button type="button" className="booking-button booking-danger" disabled={busy} onClick={() => void mutate(decision)}>
            {action ? 'Saving…' : decision === 'decline' ? 'Decline request' : 'Cancel booking'}
          </button>
        </div>
      </BookingDialog>}
    </>}
  </section>;
}

function ManualBooking({ booking, preferredZone, busy, canSave, onSave, onCancel }: {
  booking: GoogleCalendarBooking | null; preferredZone?: string | null; busy: boolean; canSave: boolean;
  onSave: (payload: CreateGoogleCalendarBookingPayload) => void; onCancel: () => void;
}) {
  const initialZone = booking?.timezone || preferredZone || localTimezone();
  const [zone, setZone] = useState(validTimezone(initialZone) ? initialZone : localTimezone);
  const [start, setStart] = useState(() => booking ? localDateTime(new Date(booking.start_time), zone) : '');
  const [end, setEnd] = useState(() => booking ? localDateTime(new Date(booking.end_time), zone) : '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !canSave) return;
    setError('');
    try {
      const timezone = zone.trim();
      if (!validTimezone(timezone)) throw new Error('Enter an IANA time zone such as Asia/Kolkata or UTC.');
      const startsAt = resolveLocalDateTime(start, timezone);
      const endsAt = resolveLocalDateTime(end, timezone);
      if (startsAt.getTime() <= Date.now()) throw new Error('Choose a start time in the future.');
      if (endsAt <= startsAt) throw new Error('Choose an end time after the start time.');
      onSave({ start_time: startsAt.toISOString(), end_time: endsAt.toISOString(), timezone, title: title.trim() || undefined, description: description.trim() || undefined });
    } catch (reason) {
      setError(bookingError(reason, 'Check the booking times.'));
    }
  }

  return <form className="booking-form booking-manual" onSubmit={submit}>
    <h3>{booking ? 'Reschedule booking' : 'Schedule booking'}</h3>
    <p>{booking ? 'The existing Google Calendar event will be updated.' : 'Staff can schedule a booking outside the public weekly hours.'}</p>
    <fieldset disabled={busy}>
      <label>Time zone<input required maxLength={64} value={zone} onChange={event => setZone(event.target.value)} /></label>
      <div className="booking-fields">
        <label>Start<input required type="datetime-local" value={start} onChange={event => setStart(event.target.value)} /></label>
        <label>End<input required type="datetime-local" value={end} onChange={event => setEnd(event.target.value)} /></label>
      </div>
      <details className="booking-meta">
        <summary>Invitation details</summary>
        <label>Title<input maxLength={255} value={title} onChange={event => setTitle(event.target.value)} /></label>
        <label>Description<textarea rows={3} value={description} onChange={event => setDescription(event.target.value)} /></label>
      </details>
    </fieldset>
    {error && <BookingError>{error}</BookingError>}
    <div className="booking-actions">
      <button type="submit" className="booking-button booking-primary" disabled={busy || !canSave}>
        {busy ? 'Saving…' : booking ? 'Save new time' : 'Confirm booking'}
      </button>
      <button type="button" className="booking-button" disabled={busy} onClick={onCancel}>Discard changes</button>
    </div>
  </form>;
}
