import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent, MouseEvent } from 'react';
import { AlertDialog } from '@animate-ui/react/primitives/radix-ui/alert-dialog';
import { CalendarDays, Check, Copy, MailPlus, RefreshCcw } from 'lucide-react';
import { api, CrmRequestError } from '../services/api';
import type { GoogleCalendarStatus, TeamInvitation, TherapistTeam, TherapistTeamMember } from '../services/api';
import { useChai } from '../context/ChaiContext';
import { BookingError, BookingSkeleton } from '../components/booking/BookingUI';
import { isTeamOwner } from '../utils/therapistTeam';
import './bookings.css';
import './therapist-team.css';

function messageFor(error: unknown, fallback: string) {
  if (error instanceof CrmRequestError && error.status === 403) return 'Only the organization owner can perform this action.';
  return error instanceof Error ? error.message : fallback;
}

type Decision =
  | { type: 'disconnect' }
  | { type: 'revoke'; invitation: TeamInvitation }
  | { type: 'deactivate'; member: TherapistTeamMember };

type InviteResult = Awaited<ReturnType<typeof api.inviteTherapist>>;

function CalendarBadge({ connected, authorized }: { connected: boolean; authorized?: boolean }) {
  return <span className={`team-calendar-status ${connected && authorized !== false ? 'is-connected' : 'is-disconnected'}`}>
    <span aria-hidden="true" />
    {!connected ? 'Disconnected' : authorized === false ? 'Permission needed' : 'Connected'}
  </span>;
}

function expiryLabel(value: string) {
  return new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function TeamSettings() {
  const { addToast } = useChai();
  const [team, setTeam] = useState<TherapistTeam | null>(null);
  const [calendar, setCalendar] = useState<GoogleCalendarStatus | null>(null);
  const [invitations, setInvitations] = useState<TeamInvitation[]>([]);
  const [inviteResult, setInviteResult] = useState<InviteResult | null>(null);
  const [email, setEmail] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<'invite' | 'connect' | 'confirm' | null>(null);
  const [teamError, setTeamError] = useState('');
  const [calendarError, setCalendarError] = useState('');
  const [pendingError, setPendingError] = useState('');
  const [inviteError, setInviteError] = useState('');
  const [decisionError, setDecisionError] = useState('');
  const [decision, setDecision] = useState<Decision | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const refreshButton = useRef<HTMLButtonElement>(null);
  const dialogTrigger = useRef<HTMLButtonElement>(null);
  const loadSequence = useRef(0);
  const [oauthReturn] = useState(() => new URLSearchParams(window.location.search).get('connected') === 'true');
  const isOwner = isTeamOwner(team);

  const loadInvitations = useCallback(async () => {
    setPendingError('');
    try {
      setInvitations(await api.getTeamInvitations());
    } catch (error) {
      setPendingError(messageFor(error, 'Could not load pending invitations.'));
    }
  }, []);

  const loadTeam = useCallback(async () => {
    const sequence = ++loadSequence.current;
    setLoading(true);
    setTeamError('');
    setCalendarError('');
    try {
      const nextTeam = await api.getTherapistTeam();
      if (loadSequence.current !== sequence) return;
      setTeam(nextTeam);
      if (!isTeamOwner(nextTeam)) {
        setInviteResult(null);
        setInvitations([]);
      }
      const [status] = await Promise.allSettled([
        api.getGoogleCalendarStatus(),
        isTeamOwner(nextTeam) ? loadInvitations() : Promise.resolve(),
      ]);
      if (loadSequence.current !== sequence) return;
      if (status.status === 'fulfilled') setCalendar(status.value);
      else {
        setCalendar(null);
        setCalendarError(messageFor(status.reason, 'Could not load your calendar connection.'));
      }
    } catch (error) {
      if (loadSequence.current !== sequence) return;
      if (error instanceof CrmRequestError && [403, 404].includes(error.status)) {
        setTeam(null);
        setInviteResult(null);
      }
      if (error instanceof CrmRequestError && error.status === 403) {
        setTeamError('Your account does not have access to this team. Contact your workspace owner if you need access.');
      } else if (error instanceof CrmRequestError && error.status === 404 && !api.isTherapistOrganization()) {
        setTeamError('This workspace does not have a therapist team.');
      } else {
        setTeamError(error instanceof Error ? error.message : 'Could not load team settings.');
      }
    } finally {
      if (loadSequence.current === sequence) setLoading(false);
    }
  }, [loadInvitations]);

  const invalidateLoad = useCallback(() => { loadSequence.current++; }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadTeam(), 0);
    return () => {
      window.clearTimeout(timer);
      invalidateLoad();
    };
  }, [invalidateLoad, loadTeam]);

  useEffect(() => {
    if (oauthReturn && !loading && calendar?.connected && window.location.pathname === '/settings/google') {
      window.history.replaceState(null, '', '/settings/team');
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  }, [oauthReturn, loading, calendar]);

  async function connectCalendar() {
    setBusy('connect');
    setCalendarError('');
    try {
      window.location.assign(await api.getGoogleCalendarAuthorizationUrl());
    } catch (error) {
      setCalendarError(messageFor(error, 'Could not start the Google Calendar connection.'));
      setBusy(null);
    }
  }

  async function inviteTherapist(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isOwner || busy) return;
    setBusy('invite');
    setInviteError('');
    setCopied(false);
    setInviteResult(null);
    try {
      const result = await api.inviteTherapist(email.trim());
      setInviteResult(result);
      setEmail('');
      await loadInvitations();
    } catch (error) {
      setInviteError(error instanceof CrmRequestError && error.status === 409
        ? 'This email already belongs to a FlowNext user or has a pending invitation.'
        : messageFor(error, 'Could not create the invitation.'));
    } finally {
      setBusy(null);
    }
  }

  async function copyInvitation() {
    if (!isOwner || !inviteResult) return;
    try {
      await navigator.clipboard.writeText(inviteResult.acceptance_url);
      setCopied(true);
    } catch {
      setInviteError('Could not copy the link. Check your browser’s clipboard permissions and try again.');
    }
  }

  function openDecision(event: MouseEvent<HTMLButtonElement>, next: Decision) {
    dialogTrigger.current = event.currentTarget;
    setDecisionError('');
    setDecision(next);
    setDialogOpen(true);
  }

  async function confirmDecision() {
    if (!decision || busy || (decision.type !== 'disconnect' && !isOwner)) return;
    setBusy('confirm');
    setDecisionError('');
    try {
      if (decision.type === 'disconnect') {
        await api.disconnectGoogleCalendar();
        setCalendar({ connected: false });
        addToast('Google Calendar disconnected', 'success');
      } else if (decision.type === 'revoke') {
        await api.revokeTeamInvitation(decision.invitation.id);
        setInvitations(items => items.filter(item => item.id !== decision.invitation.id));
        setInviteResult(result => result?.email.toLowerCase() === decision.invitation.email.toLowerCase() ? null : result);
        addToast('Invitation revoked', 'success');
      } else {
        if (decision.member.is_current_user || decision.member.is_owner) return;
        await api.deactivateTherapist(decision.member.user_id);
        addToast('Therapist deactivated', 'success');
      }
      setDialogOpen(false);
      if (decision.type !== 'revoke') await loadTeam();
    } catch (error) {
      setDecisionError(messageFor(error, 'Could not complete this action.'));
    } finally {
      setBusy(null);
    }
  }

  const activeCount = team?.members.filter(member => member.is_active).length ?? 0;
  const authorized = calendar?.availability_authorized !== false;
  const confirmLabel = decision?.type === 'disconnect' ? 'Disconnect calendar'
    : decision?.type === 'revoke' ? 'Revoke invitation' : 'Deactivate therapist';

  return <div className="booking-ui booking-workspace therapist-team">
    <header className="booking-page-header">
      <div>
        <h1>Team settings</h1>
        <p>{team?.organization_name || 'Manage therapist access and calendar connections.'}</p>
      </div>
      <button ref={refreshButton} type="button" className="booking-button" onClick={() => void loadTeam()} disabled={loading || Boolean(busy)}>
        <RefreshCcw size={16} aria-hidden="true" /> {loading ? 'Refreshing…' : 'Refresh'}
      </button>
    </header>
    {teamError && <BookingError retry={() => void loadTeam()}>{teamError}</BookingError>}
    {loading && !team && <section className="booking-panel"><BookingSkeleton label="Loading therapist team" /></section>}
    {team && <>
      <section className="team-calendar-strip" aria-labelledby="team-calendar-heading">
        <span className="team-calendar-icon"><CalendarDays size={24} strokeWidth={1.75} aria-hidden="true" /></span>
        <div>
          <h2 id="team-calendar-heading">Your Google Calendar</h2>
          <p>{calendar?.connected
            ? calendar.google_email || 'This calendar manages your session bookings.'
            : 'Connect your calendar to accept session bookings.'}</p>
          {calendar?.connected && !authorized && <p>Reconnect to allow Google to check your busy times.</p>}
        </div>
        {calendar && <CalendarBadge connected={calendar.connected} authorized={calendar.availability_authorized} />}
        {calendar && <div className="booking-actions">
          {(!calendar.connected || !authorized) && <button type="button" className="booking-button booking-primary" disabled={Boolean(busy) || loading}
            onClick={() => void connectCalendar()}>
            {busy === 'connect' ? 'Opening Google…' : calendar.connected ? 'Reconnect Google Calendar' : 'Connect Google Calendar'}
          </button>}
          {calendar.connected && <button type="button" className="booking-button" disabled={Boolean(busy) || loading}
            onClick={event => openDecision(event, { type: 'disconnect' })}>Disconnect</button>}
        </div>}
        {calendarError && <BookingError retry={() => void loadTeam()}>{calendarError}</BookingError>}
        {oauthReturn && calendar?.connected && authorized && <span className="sr-only" role="status">Google Calendar connected.</span>}
      </section>

      <div className={`team-grid ${isOwner ? 'team-grid-owner' : ''}`}>
        <section className="booking-panel team-roster">
          <div className="booking-section-header">
            <div><h2>Team members</h2><p>{activeCount} active {activeCount === 1 ? 'member' : 'members'}</p></div>
          </div>
          {!team.members.length && <p>The team roster is empty.</p>}
          <ul>
            {team.members.map(member => {
              const currentStatus = member.is_current_user ? calendar : null;
              const connected = currentStatus?.connected ?? member.calendar_connected;
              const initials = member.full_name.trim().split(/\s+/).slice(0, 2).map(word => word[0]?.toUpperCase()).join('');
              return <li className="team-member" key={member.user_id}>
                <div className="team-member-person">
                  <span className="team-avatar" aria-hidden="true">{initials || '•'}</span>
                  <div>
                    <strong>{member.full_name || member.email}</strong>
                    {member.is_current_user && <span className="team-self">You</span>}
                    <p>{member.is_owner ? 'Owner' : 'Therapist'}{member.is_active ? '' : ' · Inactive'}</p>
                  </div>
                </div>
                <div className="team-member-calendar">
                  <CalendarBadge connected={connected} authorized={currentStatus?.availability_authorized ?? member.availability_authorized} />
                  {connected && <p>{currentStatus ? currentStatus.google_email : member.google_email}</p>}
                </div>
                {isOwner && !member.is_owner && !member.is_current_user && member.is_active && <button type="button"
                  className="booking-button booking-danger" disabled={Boolean(busy) || loading} aria-label={`Deactivate ${member.full_name || member.email}`}
                  onClick={event => openDecision(event, { type: 'deactivate', member })}>Deactivate</button>}
              </li>;
            })}
          </ul>
        </section>
        {isOwner && <section className="booking-panel team-invitations">
          <div className="booking-panel-heading">
            <MailPlus size={21} strokeWidth={1.75} aria-hidden="true" />
            <div><h2>Invite a therapist</h2><p>Send an invitation by email.</p></div>
          </div>
          <form className="booking-form team-invite-form" onSubmit={inviteTherapist}>
            <label>Email address
              <input type="email" autoComplete="off" required maxLength={254} value={email}
                onChange={event => setEmail(event.target.value)} />
            </label>
            <button type="submit" className="booking-button booking-primary" disabled={Boolean(busy) || loading}>
              {busy === 'invite' ? 'Creating invitation…' : 'Invite therapist'}
            </button>
          </form>
          {inviteError && <BookingError>{inviteError}</BookingError>}
          {inviteResult && <div className="team-invite-result">
            <div role="status"><strong>Invitation created</strong><p>{inviteResult.email}</p>
              <p>Expires {expiryLabel(inviteResult.expires_at)}</p></div>
            <button type="button" className="booking-button" onClick={() => void copyInvitation()}>
              {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
              {copied ? 'Link copied' : 'Copy acceptance link'}
            </button>
          </div>}
          <div className="team-pending">
            <h3>Pending invitations <span className="booking-count">{invitations.length}</span></h3>
            {pendingError && <BookingError retry={() => void loadInvitations()}>{pendingError}</BookingError>}
            {loading && !invitations.length ? <BookingSkeleton label="Loading invitations" /> : !invitations.length && !pendingError && <p>No invitations awaiting acceptance.</p>}
            <ul>{invitations.map(invitation => <li key={invitation.id}>
              <div><strong>{invitation.email}</strong><p>Expires {expiryLabel(invitation.expires_at)}</p></div>
              <button type="button" className="booking-button booking-danger" disabled={Boolean(busy) || loading}
                aria-label={`Revoke invitation for ${invitation.email}`}
                onClick={event => openDecision(event, { type: 'revoke', invitation })}>Revoke</button>
            </li>)}</ul>
          </div>
        </section>}
      </div>
    </>}
    <AlertDialog.Root open={dialogOpen} onOpenChange={open => { if (busy !== 'confirm') setDialogOpen(open); }}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="team-dialog-overlay" />
        <AlertDialog.Content className="booking-ui team-dialog" onCloseAutoFocus={event => {
          event.preventDefault();
          const trigger = dialogTrigger.current;
          (trigger?.isConnected && !trigger.disabled ? trigger : refreshButton.current)?.focus();
        }}>
          <AlertDialog.Title>{confirmLabel}?</AlertDialog.Title>
          <AlertDialog.Description>
            {decision?.type === 'disconnect' ? 'Your calendar will stop accepting new bookings until you reconnect it.'
              : decision?.type === 'revoke' ? `${decision.invitation.email} will no longer be able to use this invitation.`
                : `${decision?.member.full_name || decision?.member.email} will be signed out and lose access to the portal.`}
          </AlertDialog.Description>
          {decisionError && <BookingError>{decisionError}</BookingError>}
          <div className="booking-actions">
            <AlertDialog.Cancel className="booking-button" disabled={busy === 'confirm'}>Go back</AlertDialog.Cancel>
            <button type="button" className="booking-button booking-danger" disabled={busy === 'confirm'} onClick={() => void confirmDecision()}>
              {busy === 'confirm' ? 'Saving…' : confirmLabel}
            </button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  </div>;
}
