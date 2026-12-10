import { useEffect, useRef, useState } from 'react';
import { CalendarCheck, ChevronRight, RefreshCcw } from 'lucide-react';
import { api } from '../services/api';
import type { CrmLead, GoogleCalendarStatus } from '../services/api';
import { BookingError, BookingLink, BookingSkeleton } from '../components/booking/BookingUI';
import { GoogleCalendar } from '../components/booking/GoogleCalendar';
import { useCalendarStatus } from '../components/booking/useCalendarStatus';
import { LeadBooking } from '../components/booking/LeadBooking';
import { WeeklyHours } from '../components/booking/WeeklyHours';
import { bookingError, formatBookingDate } from '../utils/booking';
import type { TherapistTeam } from '../services/api';
import { assigneeLabel, getBookingMember, getMemberCalendar, isTeamOwner } from '../utils/therapistTeam';
import './bookings.css';

const pageSize = 50;
const views = [
  { label: 'Requests', path: '/bookings' },
  { label: 'Weekly hours', path: '/bookings/hours' },
  { label: 'Google Calendar', path: '/bookings/calendar' },
];

export function Bookings({ path }: { path: string }) {
  const { calendar, setCalendar, error, retry } = useCalendarStatus();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [team, setTeam] = useState<TherapistTeam | null>(null);
  const [teamError, setTeamError] = useState('');
  const [teamLoading, setTeamLoading] = useState(api.isTherapistOrganization());
  const [teamAttempt, setTeamAttempt] = useState(0);
  const therapistOrganization = api.isTherapistOrganization();
  const selectedPath = path === '/settings/google' ? '/bookings/calendar' : path;
  const calendarView = selectedPath === '/bookings/calendar';
  const isOwner = isTeamOwner(team);

  useEffect(() => {
    if (!therapistOrganization) return;
    let active = true;
    api.getTherapistTeam().then(value => {
      if (active) setTeam(value);
    }).catch(reason => {
      if (active) setTeamError(bookingError(reason, 'Could not load therapist team.'));
    }).finally(() => {
      if (active) setTeamLoading(false);
    });
    return () => { active = false; };
  }, [therapistOrganization, teamAttempt]);

  const statusLabel = !calendar ? 'Checking calendar…' : !calendar.connected ? 'Calendar disconnected'
    : calendar.availability_authorized ? 'Calendar connected' : 'Calendar needs permission';

  return <div className="booking-ui booking-workspace">
    <header className="booking-page-header">
      <div>
        <h1>Bookings</h1>
        <p>Review website requests and manage when visitors can book a session.</p>
      </div>
      {!error && <BookingLink to={therapistOrganization ? "/settings/team" : "/bookings/calendar"} className={`booking-health ${calendar?.availability_authorized ? 'booking-success-text' : calendar ? 'booking-warning-text' : ''}`}>
        <span aria-hidden="true" />{statusLabel}
      </BookingLink>}
    </header>
    <nav className="booking-nav" aria-label="Booking workspace">
      {views.map(view => <BookingLink key={view.path} to={view.path} current={selectedPath === view.path}>{view.label}</BookingLink>)}
    </nav>
    {error && <BookingError retry={retry}>{error}</BookingError>}
    {teamError && <BookingError retry={() => { setTeamError(''); setTeamLoading(true); setTeamAttempt(value => value + 1); }}>{teamError}</BookingError>}
    {calendarView ? calendar ? <GoogleCalendar calendar={calendar} hideUpcoming={therapistOrganization} onDisconnect={() => setCalendar({ connected: false })} />
      : !error && <BookingSkeleton label="Checking calendar connection" />
      : selectedPath === '/bookings/hours' && therapistOrganization && teamLoading
        ? <BookingSkeleton label="Checking schedule permissions" />
      : selectedPath === '/bookings/hours' && therapistOrganization && !team
        ? <section className="booking-panel"><h2>Schedule unavailable</h2><p>Confirm your team permissions before changing the organization schedule.</p></section>
      : selectedPath === '/bookings/hours' ? <WeeklyHours readOnly={therapistOrganization && !isOwner} />
      : <RequestQueue calendar={calendar} team={team} therapistOrganization={therapistOrganization}
        canEditHours={!therapistOrganization || isOwner} selectedId={selectedId} onSelect={setSelectedId} />}
  </div>;
}

function RequestQueue({ calendar, team, therapistOrganization, canEditHours, selectedId, onSelect }: {
  calendar: GoogleCalendarStatus | null; team: TherapistTeam | null; therapistOrganization: boolean;
  canEditHours: boolean; selectedId: string | null; onSelect: (id: string) => void;
}) {
  const [offset, setOffset] = useState(0);
  const [result, setResult] = useState<{ items: CrmLead[]; total: number } | null>(null);
  const [queueError, setQueueError] = useState('');
  const [lead, setLead] = useState<CrmLead | null>(null);
  const [detailError, setDetailError] = useState('');
  const [revision, setRevision] = useState(0);
  const [detailRevision, setDetailRevision] = useState(0);
  const [mutating, setMutating] = useState(false);
  const detailRegion = useRef<HTMLElement>(null);
  const bookingMember = lead ? getBookingMember(lead, team) : undefined;

  useEffect(() => {
    let active = true;
    api.getPendingBookings(offset, pageSize).then(page => {
      if (!active) return;
      if (offset > 0 && offset >= page.total) {
        setOffset(Math.max(0, Math.floor((page.total - 1) / pageSize) * pageSize));
        return;
      }
      setResult(page);
    }).catch(reason => {
      if (active) setQueueError(bookingError(reason, 'Could not load booking requests.'));
    });
    return () => { active = false; };
  }, [offset, revision]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    api.getCrmLead(selectedId).then(value => {
      if (active) setLead(value);
    }).catch(reason => {
      if (active) setDetailError(bookingError(reason, 'Could not load the selected request.'));
    });
    return () => { active = false; };
  }, [selectedId, detailRevision]);

  useEffect(() => {
    if (!result?.items.length || mutating) return;
    const now = Date.now();
    const expiry = Math.min(...result.items.map(item => Date.parse(item.booking_hold_until ?? '')).filter(time => time > now));
    if (!Number.isFinite(expiry)) return;
    const timer = window.setTimeout(() => setRevision(value => value + 1), expiry - now + 1000);
    return () => window.clearTimeout(timer);
  }, [result, mutating]);

  function refreshQueue() {
    setQueueError('');
    setRevision(value => value + 1);
  }

  function selectRequest(id: string) {
    if (id !== selectedId) {
      setLead(null);
      setDetailError('');
      onSelect(id);
    }
    detailRegion.current?.focus();
  }

  function refreshLead() {
    setDetailError('');
    setLead(null);
    setDetailRevision(value => value + 1);
  }

  function changePage(value: number) {
    setResult(null);
    setQueueError('');
    setOffset(value);
  }

  return <div className="booking-queue-grid">
    <section className="booking-panel booking-queue">
      <div className="booking-section-header">
        <div><h2>Pending requests {result && <span className="booking-count">{result.total}</span>}</h2><p>Requested times currently on hold.</p></div>
        <button type="button" className="booking-button booking-icon" aria-label="Refresh pending requests" onClick={refreshQueue} disabled={mutating}><RefreshCcw size={17} /></button>
      </div>
      {queueError && <BookingError retry={refreshQueue}>{queueError}</BookingError>}
      {!result && !queueError && <BookingSkeleton label="Loading pending requests" />}
      {result && (result.items.length ? <ul className="booking-request-list">
        {result.items.map(item => <li key={item.id}>
          <button type="button" aria-pressed={selectedId === item.id} disabled={mutating} onClick={() => selectRequest(item.id)}>
            <div>
              <strong>{item.name}</strong>
              <span>{item.requested_start_time ? formatBookingDate(item.requested_start_time, item.requested_timezone, true) : item.email}</span>
              {team && <span className="booking-assigned-label">{assigneeLabel(item, team)}</span>}
            </div>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </li>)}
      </ul> : <div className="booking-empty">
        <CalendarCheck size={23} aria-hidden="true" /><h3>No pending requests</h3>
        <p>When a visitor chooses a time on your website, the request appears here.</p>
        {canEditHours && <BookingLink to="/bookings/hours" className="booking-button">Manage weekly hours</BookingLink>}
      </div>)}
      {result && result.total > pageSize && <div className="booking-pagination">
        <span>{offset + 1}–{offset + result.items.length} of {result.total}</span>
        <div className="booking-actions">
          <button type="button" className="booking-button" disabled={!offset || mutating} onClick={() => changePage(offset - pageSize)}>Previous</button>
          <button type="button" className="booking-button" disabled={offset + pageSize >= result.total || mutating} onClick={() => changePage(offset + pageSize)}>Next</button>
        </div>
      </div>}
    </section>
    <section hidden={Boolean(result && !result.total && !selectedId)} className="booking-panel booking-request" ref={detailRegion} tabIndex={-1} aria-label="Selected booking request">
      {!selectedId ? <div className="booking-empty">
        <CalendarCheck size={28} aria-hidden="true" /><h2>Review a request</h2><p>Select a visitor to see the time they requested and confirm or decline it.</p>
      </div> : detailError ? <BookingError retry={refreshLead}>{detailError}</BookingError>
        : !lead ? <BookingSkeleton label="Loading booking request" />
        : <>
          <div className="booking-person">
            <h2>{lead.name}</h2><p>{lead.email}</p>
            {team && <p className="booking-assigned-label">Therapist: {assigneeLabel(lead, team)}</p>}
          </div>
          <LeadBooking key={lead.id} lead={lead}
            calendar={therapistOrganization ? getMemberCalendar(bookingMember, calendar) : calendar}
            calendarMemberName={bookingMember?.full_name}
            canConnectCalendar={!therapistOrganization || Boolean(bookingMember?.is_current_user)}
            queue onPeek={refreshLead} onBusyChange={setMutating} onLeadChange={updated => {
            setLead(updated);
            refreshQueue();
          }} />
        </>}
    </section>
  </div>;
}
