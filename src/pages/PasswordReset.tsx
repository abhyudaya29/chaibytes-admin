import { useState } from 'react';
import { ArrowLeft, KeyRound, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { api } from '../services/api';

interface PasswordResetProps {
  onComplete: () => void;
}

export const PasswordReset: React.FC<PasswordResetProps> = ({ onComplete }) => {
  const token = new URLSearchParams(window.location.search).get('token') || '';
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState(token ? '' : 'This reset link is invalid or missing its token. Request a new reset email.');
  const [loading, setLoading] = useState(false);
  const [complete, setComplete] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');

    if (!token) {
      setError('This reset link is missing its token. Request a new reset email.');
      return;
    }
    if (password.length < 12) {
      setError('Use at least 12 characters for your new password.');
      return;
    }
    if (password !== confirmation) {
      setError('The passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await api.confirmPasswordReset(token, password);
      setComplete(true);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not reset your password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg-app px-4 py-10 text-text-primary">
      <section className="w-full max-w-md rounded-2xl border border-border-app bg-surface-app p-6 shadow-sm sm:p-8">
        <div className="mb-8 flex items-center justify-between gap-4">
          <BrandLogo />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border-app px-3 py-1.5 text-xs font-medium text-text-secondary">
            <ShieldCheck className="h-3.5 w-3.5" />
            Secure reset
          </span>
        </div>

        {complete ? (
          <div className="space-y-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-success-app/10 text-success-app">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-heading text-2xl font-semibold">Password updated</h1>
              <p className="mt-2 text-sm leading-6 text-text-secondary">
                Your password has been changed. Sign in again to continue.
              </p>
            </div>
            <button type="button" onClick={onComplete} className="w-full rounded-lg bg-primary-app px-4 py-3 text-sm font-semibold text-action-app hover:opacity-90">
              Return to sign in
            </button>
          </div>
        ) : (
          <>
            <div className="mb-6">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-primary-app/10 text-primary-app">
                <KeyRound className="h-5 w-5" />
              </div>
              <h1 className="font-heading text-2xl font-semibold">Choose a new password</h1>
              <p className="mt-2 text-sm leading-6 text-text-secondary">
                Use at least 12 characters. Reset links expire after 30 minutes and can only be used once.
              </p>
            </div>

            {error && <p role="alert" className="mb-4 rounded-lg border border-danger-app/30 bg-danger-app/5 px-3 py-2.5 text-sm text-danger-app">{error}</p>}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="reset-password" className="mb-1.5 block text-sm font-medium">New password</label>
                <input
                  id="reset-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  required
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                  className="w-full rounded-lg border border-border-app bg-bg-app px-3 py-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary-app/40"
                />
              </div>
              <div>
                <label htmlFor="reset-password-confirm" className="mb-1.5 block text-sm font-medium">Confirm new password</label>
                <input
                  id="reset-password-confirm"
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  required
                  value={confirmation}
                  onChange={event => setConfirmation(event.target.value)}
                  className="w-full rounded-lg border border-border-app bg-bg-app px-3 py-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary-app/40"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !token}
                className="w-full rounded-lg bg-primary-app px-4 py-3 text-sm font-semibold text-action-app hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? 'Updating password…' : 'Update password'}
              </button>
            </form>

            <a href="/" className="mt-5 inline-flex items-center gap-2 text-sm text-text-secondary hover:text-text-primary">
              <ArrowLeft className="h-4 w-4" />
              Back to sign in
            </a>
          </>
        )}
      </section>
    </main>
  );
};
