import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { BookingError, BookingSkeleton } from '../components/booking/BookingUI';
import { api, CrmRequestError } from '../services/api';
import type { TeamInvitationVerification } from '../services/api';
import './bookings.css';
import './therapist-team.css';

function invalidInvitation(error: unknown) {
  return error instanceof CrmRequestError && [400, 404, 409, 410].includes(error.status);
}

export function AcceptTeamInvitation({ onAccepted }: { onAccepted: () => void }) {
  const [token, setToken] = useState(() => new URLSearchParams(window.location.search).get('token') || '');
  const [invitation, setInvitation] = useState<TeamInvitationVerification | null>(null);
  const [error, setError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(Boolean(token));
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    api.verifyTeamInvitation(token, controller.signal).then(value => {
      if (!controller.signal.aborted) setInvitation(value);
    }).catch(reason => {
      if (controller.signal.aborted) return;
      if (invalidInvitation(reason)) {
        window.history.replaceState(null, '', '/accept-team-invitation');
        setToken('');
      } else {
        setError('Could not verify the invitation. Try again.');
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [token, attempt]);

  async function accept(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!invitation || !token || submitting) return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password') ?? '');
    const full_name = String(form.get('full_name') ?? '').trim();
    const phone_number = String(form.get('phone_number') ?? '').trim();
    setError('');
    if (Array.from(password).length < 12 || new TextEncoder().encode(password).length > 72) {
      setPasswordError('Use at least 12 characters and no more than 72 bytes.');
      event.currentTarget.querySelector<HTMLInputElement>('#team-password')?.focus();
      return;
    }
    if (!full_name || !phone_number) {
      setError('Enter your full name and phone number.');
      return;
    }
    setSubmitting(true);
    try {
      await api.acceptTeamInvitation({ token, full_name, phone_number, password }, invitation);
      setToken('');
      setInvitation(null);
      onAccepted();
    } catch (reason) {
      if (invalidInvitation(reason)) {
        window.history.replaceState(null, '', '/accept-team-invitation');
        setToken('');
        setInvitation(null);
      } else {
        setError('Could not accept the invitation. Check your details and try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return <main className="booking-ui team-accept">
    <section className="booking-panel team-accept-panel">
      <BrandLogo />
      {loading ? <BookingSkeleton label="Verifying invitation" /> : !token ? <>
        <h1>Invitation link expired</h1>
        <p>Ask the organization owner to send you a new invitation.</p>
        <a href="/" className="booking-button">Go to sign in</a>
      </> : !invitation ? <>
        <h1>Join your team</h1>
        <BookingError retry={() => { setLoading(true); setError(''); setAttempt(value => value + 1); }}>{error}</BookingError>
      </> : <>
        <h1>Join {invitation.organization_name}</h1>
        <p>You’re accepting the invitation sent to <strong>{invitation.email}</strong>.</p>
        {error && <BookingError>{error}</BookingError>}
        <form onSubmit={accept} className="booking-form">
          <fieldset disabled={submitting}>
            <label>Full name<input name="full_name" autoComplete="name" required maxLength={160} /></label>
            <label>Phone number<input name="phone_number" type="tel" autoComplete="tel" required maxLength={32} /></label>
            <label>Password
              <input id="team-password" name="password" type="password" autoComplete="new-password" required
                minLength={12} maxLength={72} aria-describedby="team-password-help" aria-invalid={Boolean(passwordError)}
                onChange={() => setPasswordError('')} />
              <small id="team-password-help" className={passwordError ? 'booking-invalid' : undefined} aria-live="polite">
                {passwordError || 'At least 12 characters, up to 72 bytes.'}
              </small>
            </label>
          </fieldset>
          <button type="submit" disabled={submitting} className="booking-button booking-primary">
            {submitting ? 'Joining team…' : 'Accept invitation'} <ArrowRight size={17} aria-hidden="true" />
          </button>
        </form>
      </>}
    </section>
  </main>;
}
