import React, { useEffect, useMemo, useState } from 'react';
import { Building2, Clock3, Mail, RefreshCw, Shield, Users } from 'lucide-react';
import { useChai } from '../context/ChaiContext';
import { api } from '../services/api';
import type {
  SuperAdminAuditLog,
  SuperAdminOrganization,
  SuperAdminUser,
} from '../services/api';

const PAGE_SIZE = 50;

const organizationId = (organization: SuperAdminOrganization) =>
  organization.id ?? organization.organization_id;

const userId = (user: SuperAdminUser) => user.id ?? user.user_id;

const formatDate = (value?: string) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
};

const isSuperAdminUser = (user: SuperAdminUser) =>
  user.is_superadmin === true || user.is_super_admin === true;

const Pager: React.FC<{
  offset: number;
  total: number;
  count: number;
  onChange: (offset: number) => void;
}> = ({ offset, total, count, onChange }) => (
  <div className="flex items-center justify-between border-t border-border-app px-4 py-3 text-xs text-text-secondary">
    <span>{count ? `${offset + 1}–${offset + count} of ${total}` : 'No results'}</span>
    <div className="flex gap-2">
      <button
        type="button"
        disabled={offset === 0}
        onClick={() => onChange(Math.max(0, offset - PAGE_SIZE))}
        className="rounded-md border border-border-app px-3 py-1.5 font-medium text-text-primary hover:bg-hover-app disabled:cursor-not-allowed disabled:opacity-40"
      >
        Previous
      </button>
      <button
        type="button"
        disabled={offset + count >= total || count === 0}
        onClick={() => onChange(offset + PAGE_SIZE)}
        className="rounded-md border border-border-app px-3 py-1.5 font-medium text-text-primary hover:bg-hover-app disabled:cursor-not-allowed disabled:opacity-40"
      >
        Next
      </button>
    </div>
  </div>
);

export const SuperAdmin: React.FC = () => {
  const { addToast } = useChai();
  const [activeTab, setActiveTab] = useState<'organizations' | 'activity'>('organizations');
  const [refreshKey, setRefreshKey] = useState(0);
  const [organizations, setOrganizations] = useState<SuperAdminOrganization[]>([]);
  const [organizationsTotal, setOrganizationsTotal] = useState(0);
  const [organizationsOffset, setOrganizationsOffset] = useState(0);
  const [organizationsLoading, setOrganizationsLoading] = useState(true);
  const [organizationsError, setOrganizationsError] = useState('');
  const [selectedOrganizationId, setSelectedOrganizationId] = useState('');
  const [organizationSearch, setOrganizationSearch] = useState('');

  const [users, setUsers] = useState<SuperAdminUser[]>([]);
  const [usersTotal, setUsersTotal] = useState(0);
  const [usersOffset, setUsersOffset] = useState(0);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState('');

  const [auditLogs, setAuditLogs] = useState<SuperAdminAuditLog[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditOffset, setAuditOffset] = useState(0);
  const [auditOrganizationId, setAuditOrganizationId] = useState('');
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState('');

  const [pendingReset, setPendingReset] = useState<SuperAdminUser | null>(null);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState('');

  useEffect(() => {
    let active = true;
    api.getSuperAdminOrganizations(PAGE_SIZE, organizationsOffset)
      .then(result => {
        if (!active) return;
        setOrganizations(result.items);
        setOrganizationsTotal(result.total ?? organizationsOffset + result.items.length);
        setSelectedOrganizationId(current => current || String(organizationId(result.items[0] ?? {}) ?? ''));
      })
      .catch(error => {
        if (active) setOrganizationsError(error instanceof Error ? error.message : 'Could not load organizations.');
      })
      .finally(() => {
        if (active) setOrganizationsLoading(false);
      });
    return () => { active = false; };
  }, [organizationsOffset, refreshKey]);

  useEffect(() => {
    if (!selectedOrganizationId) return;
    let active = true;
    api.getSuperAdminUsers(selectedOrganizationId, PAGE_SIZE, usersOffset)
      .then(result => {
        if (!active) return;
        setUsers(result.items);
        setUsersTotal(result.total ?? usersOffset + result.items.length);
      })
      .catch(error => {
        if (active) setUsersError(error instanceof Error ? error.message : 'Could not load organization users.');
      })
      .finally(() => {
        if (active) setUsersLoading(false);
      });
    return () => { active = false; };
  }, [selectedOrganizationId, usersOffset, refreshKey]);

  useEffect(() => {
    if (activeTab !== 'activity') return;
    let active = true;
    api.getSuperAdminAuditLogs(auditOrganizationId || undefined, PAGE_SIZE, auditOffset)
      .then(result => {
        if (!active) return;
        setAuditLogs(result.items);
        setAuditTotal(result.total ?? auditOffset + result.items.length);
      })
      .catch(error => {
        if (active) setAuditError(error instanceof Error ? error.message : 'Could not load audit activity.');
      })
      .finally(() => {
        if (active) setAuditLoading(false);
      });
    return () => { active = false; };
  }, [activeTab, auditOrganizationId, auditOffset, refreshKey]);

  const filteredOrganizations = useMemo(() => {
    const query = organizationSearch.trim().toLowerCase();
    if (!query) return organizations;
    return organizations.filter(organization =>
      [organization.name, organization.domain, organization.slug, organization.type, organization.organization_type]
        .some(value => value?.toLowerCase().includes(query)),
    );
  }, [organizations, organizationSearch]);

  const selectedOrganization = organizations.find(item => String(organizationId(item) ?? '') === selectedOrganizationId);

  const handleResetRequest = async () => {
    const id = pendingReset && userId(pendingReset);
    if (id === undefined || id === null) return;
    setResetLoading(true);
    setResetError('');
    try {
      await api.requestSuperAdminPasswordReset(id);
      addToast(`Password reset email sent to ${pendingReset?.email ?? 'the customer'}`, 'success');
      setPendingReset(null);
    } catch (error) {
      setResetError(error instanceof Error ? error.message : 'Could not send password reset email.');
    } finally {
      setResetLoading(false);
    }
  };

  if (api.getSuperAdminStatus() === false) {
    return (
      <section className="mx-auto max-w-2xl rounded-xl border border-warning-app/30 bg-surface-app p-6">
        <div className="flex items-start gap-3">
          <Shield className="mt-0.5 h-5 w-5 shrink-0 text-warning-app" />
          <div>
            <h1 className="font-heading text-lg font-semibold">Super-admin access required</h1>
            <p className="mt-1 text-sm leading-6 text-text-secondary">
              Sign in with an account provisioned as a super-admin to access cross-organization support.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-primary-app/20 bg-primary-app/5 px-3 py-1 text-xs font-medium text-primary-app">
            <Shield className="h-3.5 w-3.5" />
            Platform operations
          </div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">Super-admin</h1>
          <p className="mt-1 text-sm text-text-secondary">Support customer accounts across organizations.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setOrganizationsLoading(true);
            setOrganizationsError('');
            setUsersLoading(Boolean(selectedOrganizationId));
            setUsersError('');
            setAuditLoading(activeTab === 'activity');
            setAuditError('');
            setOrganizationsOffset(0);
            setUsersOffset(0);
            setAuditOffset(0);
            setRefreshKey(value => value + 1);
          }}
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border-app bg-surface-app px-3 text-sm font-medium hover:bg-hover-app"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-xl border border-border-app bg-surface-app p-4">
          <div className="rounded-lg bg-primary-app/10 p-2 text-primary-app"><Building2 className="h-5 w-5" /></div>
          <div><p className="text-xs text-text-secondary">Organizations</p><p className="text-lg font-semibold">{organizationsTotal}</p></div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-border-app bg-surface-app p-4">
          <div className="rounded-lg bg-accent-app/10 p-2 text-accent-app"><Users className="h-5 w-5" /></div>
          <div><p className="text-xs text-text-secondary">Users in selected organization</p><p className="text-lg font-semibold">{usersTotal}</p></div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-border-app bg-surface-app p-4">
          <div className="rounded-lg bg-success-app/10 p-2 text-success-app"><Clock3 className="h-5 w-5" /></div>
          <div><p className="text-xs text-text-secondary">Audit records loaded</p><p className="text-lg font-semibold">{auditLogs.length}</p></div>
        </div>
      </div>

      <div className="flex gap-1 border-b border-border-app" role="tablist" aria-label="Super-admin sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'organizations'}
          onClick={() => setActiveTab('organizations')}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium ${activeTab === 'organizations' ? 'border-primary-app text-primary-app' : 'border-transparent text-text-secondary hover:text-text-primary'}`}
        >
          Organizations & users
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'activity'}
          onClick={() => setActiveTab('activity')}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium ${activeTab === 'activity' ? 'border-primary-app text-primary-app' : 'border-transparent text-text-secondary hover:text-text-primary'}`}
        >
          Audit activity
        </button>
      </div>

      {activeTab === 'organizations' ? (
        <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          <section className="min-w-0 overflow-hidden rounded-xl border border-border-app bg-surface-app">
            <div className="flex flex-col gap-3 border-b border-border-app p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-semibold">Organizations</h2>
                <p className="mt-0.5 text-xs text-text-secondary">Select an organization to review its users.</p>
              </div>
              <input
                type="search"
                aria-label="Search organizations"
                value={organizationSearch}
                onChange={event => setOrganizationSearch(event.target.value)}
                placeholder="Search organizations"
                className="min-h-10 w-full rounded-lg border border-border-app bg-bg-app px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary-app/30 sm:max-w-56"
              />
            </div>
            {organizationsError && <p role="alert" className="m-4 rounded-lg border border-danger-app/30 bg-danger-app/5 p-3 text-sm text-danger-app">{organizationsError}</p>}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="sticky top-0 z-10 bg-hover-app/60 text-xs text-text-secondary">
                  <tr><th className="px-4 py-3 font-medium">Organization</th><th className="px-4 py-3 font-medium">Domain / type</th><th className="px-4 py-3 font-medium">Created</th></tr>
                </thead>
                <tbody className="divide-y divide-border-app">
                  {organizationsLoading ? (
                    <tr><td colSpan={3} className="px-4 py-8 text-center text-sm text-text-secondary">Loading organizations…</td></tr>
                  ) : filteredOrganizations.length === 0 ? (
                    <tr><td colSpan={3} className="px-4 py-10 text-center text-sm text-text-secondary">{organizationsError ? 'Organization list unavailable.' : 'No organizations found.'}</td></tr>
                  ) : filteredOrganizations.map((organization, index) => {
                    const id = organizationId(organization);
                    const selected = String(id ?? '') === selectedOrganizationId;
                    return (
                      <tr key={String(id ?? organization.slug ?? index)} className={selected ? 'bg-primary-app/5' : 'hover:bg-hover-app/40'}>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => {
                              const nextId = String(id ?? '');
                              if (nextId !== selectedOrganizationId || usersOffset !== 0) {
                                setUsersLoading(true);
                                setUsersError('');
                                setSelectedOrganizationId(nextId);
                              }
                              setUsersOffset(0);
                              setPendingReset(null);
                            }}
                            className="text-left font-medium text-text-primary hover:text-primary-app focus-visible:underline"
                          >
                            {organization.name || organization.slug || `Organization ${id ?? ''}`}
                          </button>
                          <span className="mt-0.5 block text-xs text-text-secondary">ID {id ?? '—'}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="block text-text-primary">{organization.domain || '—'}</span>
                          <span className="text-xs text-text-secondary">{organization.organization_type || organization.type || '—'}</span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-text-secondary">{formatDate(organization.created_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pager
              offset={organizationsOffset}
              total={organizationsTotal}
              count={organizations.length}
              onChange={offset => { setOrganizationsLoading(true); setOrganizationsError(''); setOrganizationsOffset(offset); }}
            />
          </section>

          <section className="min-w-0 overflow-hidden rounded-xl border border-border-app bg-surface-app">
            <div className="border-b border-border-app p-4">
              <h2 className="font-semibold">Organization users</h2>
              <p className="mt-0.5 text-xs text-text-secondary">
                {selectedOrganization?.name || (selectedOrganizationId ? `Organization ${selectedOrganizationId}` : 'Choose an organization')}
              </p>
            </div>
            {pendingReset && (
              <div className="m-4 rounded-lg border border-warning-app/30 bg-warning-app/5 p-3">
                <p className="text-sm font-medium">Send a one-time reset link to {pendingReset.email}?</p>
                <p className="mt-1 text-xs text-text-secondary">The link expires in 30 minutes. Passwords are never displayed or changed by admins.</p>
                {resetError && <p role="alert" className="mt-2 text-sm text-danger-app">{resetError}</p>}
                <div className="mt-3 flex gap-2">
                  <button type="button" disabled={resetLoading} onClick={handleResetRequest} className="inline-flex items-center gap-2 rounded-md bg-primary-app px-3 py-2 text-xs font-semibold text-action-app hover:opacity-90 disabled:opacity-50">
                    <Mail className="h-3.5 w-3.5" />{resetLoading ? 'Sending…' : 'Confirm and send'}
                  </button>
                  <button type="button" disabled={resetLoading} onClick={() => { setPendingReset(null); setResetError(''); }} className="rounded-md border border-border-app px-3 py-2 text-xs font-medium hover:bg-hover-app disabled:opacity-50">Cancel</button>
                </div>
              </div>
            )}
            {usersError && <p role="alert" className="m-4 rounded-lg border border-danger-app/30 bg-danger-app/5 p-3 text-sm text-danger-app">{usersError}</p>}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="sticky top-0 z-10 bg-hover-app/60 text-xs text-text-secondary">
                  <tr><th className="px-4 py-3 font-medium">Account</th><th className="px-4 py-3 font-medium">Phone</th><th className="px-4 py-3 font-medium">Access</th><th className="px-4 py-3 text-right font-medium">Support</th></tr>
                </thead>
                <tbody className="divide-y divide-border-app">
                  {!selectedOrganizationId ? (
                    <tr><td colSpan={4} className="px-4 py-10 text-center text-sm text-text-secondary">
                      {organizationsLoading ? 'Loading organizations…' : 'Select an organization to review its users.'}
                    </td></tr>
                  ) : usersLoading ? (
                    <tr><td colSpan={4} className="px-4 py-8 text-center text-sm text-text-secondary">Loading users…</td></tr>
                  ) : users.length === 0 ? (
                    <tr><td colSpan={4} className="px-4 py-10 text-center text-sm text-text-secondary">{usersError ? 'User list unavailable.' : 'No users in this organization.'}</td></tr>
                  ) : users.map((user, index) => {
                    const id = userId(user);
                    const protectedAdmin = isSuperAdminUser(user);
                    return (
                      <tr key={String(id ?? user.email ?? index)} className="hover:bg-hover-app/30">
                        <td className="px-4 py-3">
                          <span className="block font-medium">{user.full_name || user.name || 'Unnamed account'}</span>
                          <span className="text-xs text-text-secondary">{user.email || '—'}</span>
                        </td>
                        <td className="px-4 py-3 text-xs text-text-secondary">{user.phone_number || '—'}</td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2 py-1 text-[11px] font-medium ${protectedAdmin ? 'bg-primary-app/10 text-primary-app' : 'bg-hover-app text-text-secondary'}`}>
                            {protectedAdmin ? 'Super-admin' : 'Customer'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={protectedAdmin || id === undefined}
                            title={protectedAdmin ? 'Admin-initiated resets are blocked for super-admin accounts' : undefined}
                            onClick={() => { setPendingReset(user); setResetError(''); }}
                            className="rounded-md border border-border-app px-2.5 py-1.5 text-xs font-medium text-text-primary hover:bg-hover-app disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            Send reset
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pager
              offset={usersOffset}
              total={usersTotal}
              count={users.length}
              onChange={offset => { setUsersLoading(true); setUsersError(''); setUsersOffset(offset); }}
            />
          </section>
        </div>
      ) : (
        <section className="overflow-hidden rounded-xl border border-border-app bg-surface-app">
          <div className="flex flex-col gap-3 border-b border-border-app p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold">Audit activity</h2>
              <p className="mt-0.5 text-xs text-text-secondary">Organization and account support actions are recorded here.</p>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-text-secondary">
              Organization
              <select
                value={auditOrganizationId}
                onChange={event => {
                  setAuditLoading(true);
                  setAuditError('');
                  setAuditOrganizationId(event.target.value);
                  setAuditOffset(0);
                }}
                className="min-h-10 rounded-lg border border-border-app bg-bg-app px-3 text-sm text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-primary-app/30"
              >
                <option value="">All organizations</option>
                {organizations.map((organization, index) => {
                  const id = organizationId(organization);
                  return <option key={String(id ?? index)} value={id ?? ''}>{organization.name || organization.slug || `Organization ${id ?? ''}`}</option>;
                })}
              </select>
            </label>
          </div>
          {auditError && <p role="alert" className="m-4 rounded-lg border border-danger-app/30 bg-danger-app/5 p-3 text-sm text-danger-app">{auditError}</p>}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="sticky top-0 z-10 bg-hover-app/60 text-xs text-text-secondary">
                <tr><th className="px-4 py-3 font-medium">Action</th><th className="px-4 py-3 font-medium">Organization</th><th className="px-4 py-3 font-medium">Actor / target</th><th className="px-4 py-3 font-medium">Time</th></tr>
              </thead>
              <tbody className="divide-y divide-border-app">
                {auditLoading ? (
                  <tr><td colSpan={4} className="px-4 py-8 text-center text-sm text-text-secondary">Loading audit activity…</td></tr>
                ) : auditLogs.length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-10 text-center text-sm text-text-secondary">{auditError ? 'Audit activity unavailable.' : 'No activity recorded yet.'}</td></tr>
                ) : auditLogs.map((log, index) => (
                  <tr key={String(log.id ?? `${log.action}-${log.created_at}-${index}`)} className="hover:bg-hover-app/30">
                    <td className="px-4 py-3">
                      <span className="block font-medium">{log.action || 'Administrative action'}</span>
                      {log.details && <span className="mt-0.5 block text-xs text-text-secondary">{log.details}</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-text-secondary">{log.organization_id ?? '—'}</td>
                    <td className="px-4 py-3 text-xs text-text-secondary">{log.actor_user_id ?? '—'} / {log.target_user_id ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-text-secondary">{formatDate(log.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager
            offset={auditOffset}
            total={auditTotal}
            count={auditLogs.length}
            onChange={offset => { setAuditLoading(true); setAuditError(''); setAuditOffset(offset); }}
          />
        </section>
      )}
    </div>
  );
};
