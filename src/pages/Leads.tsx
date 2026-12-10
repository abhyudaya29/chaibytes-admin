import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  Mail,
  Phone,
  Plus,
  RefreshCcw,
  Search,
  Send,
  UserPlus,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, CrmRequestError } from '../services/api';
import type {
  CrmEmailMessage,
  CrmEmailTemplate,
  CrmLead,
  CrmLeadStatus,
  TherapistTeam,
} from '../services/api';
import { useChai } from '../context/ChaiContext';
import { BookingError, BookingLink, BookingSkeleton } from '../components/booking/BookingUI';
import { LeadBooking } from '../components/booking/LeadBooking';
import { useCalendarStatus } from '../components/booking/useCalendarStatus';
import { useActiveHold } from '../components/booking/useActiveHold';
import { assigneeLabel, getBookingMember, getMemberCalendar, isTeamOwner } from '../utils/therapistTeam';

const statuses: CrmLeadStatus[] = ['new', 'contacted', 'booked', 'closed', 'lost'];

const statusMeta: Record<CrmLeadStatus, { label: string; dot: string; chart: string }> = {
  new: { label: 'New', dot: 'bg-accent-app', chart: 'var(--accent-app)' },
  contacted: { label: 'Contacted', dot: 'bg-primary-app', chart: 'var(--primary-app)' },
  booked: { label: 'Booked', dot: 'bg-emerald-500', chart: '#10b981' },
  closed: { label: 'Closed', dot: 'bg-text-secondary', chart: 'var(--text-secondary)' },
  lost: { label: 'Lost', dot: 'bg-red-500', chart: '#ef4444' },
};

const sourceOptions = ['manual', 'lead_form', 'booking', 'newsletter', 'contact_page', 'landing_page', 'landing_website'];
const pageSize = 50;

const sourceLabel = (source: string) => source.replaceAll('_', ' ');

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-app/50 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-app';

const controlCls =
  'min-h-11 w-full rounded-lg border border-border-app bg-surface-app px-3 py-2.5 text-sm text-text-primary shadow-sm outline-none transition placeholder:text-text-secondary/60 focus:border-primary-app focus:ring-2 focus:ring-primary-app/20';

export const Leads: React.FC = () => {
  const { addToast } = useChai();
  const [leads, setLeads] = useState<CrmLead[]>([]);
  const [templates, setTemplates] = useState<CrmEmailTemplate[]>([]);
  const [selectedLead, setSelectedLead] = useState<CrmLead | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isNewLeadOpen, setNewLeadOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [teamFilter, setTeamFilter] = useState('');
  const [team, setTeam] = useState<TherapistTeam | null>(null);
  const [teamError, setTeamError] = useState('');
  const [teamAttempt, setTeamAttempt] = useState(0);
  const [listError, setListError] = useState('');
  const [listRevision, setListRevision] = useState(0);
  const [assigning, setAssigning] = useState(false);
  const [assignmentError, setAssignmentError] = useState('');
  const assignmentLock = useRef(false);
  const [offset, setOffset] = useState(0);
  const [emailMessages, setEmailMessages] = useState<CrmEmailMessage[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [detailError, setDetailError] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);
  const detailSequence = useRef(0);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    source: 'manual',
    status: 'new' as CrmLeadStatus,
    notes: '',
  });

  const therapistOrganization = api.isTherapistOrganization();
  const isOwner = isTeamOwner(team);
  const assignableMembers = team?.members.filter(member => member.is_active) ?? [];

  const activeLeads = leads.filter(lead => lead.status !== 'closed' && lead.status !== 'lost').length;
  const bookedLeads = leads.filter(lead => lead.status === 'booked').length;
  const conversionRate = leads.length ? Math.round((bookedLeads / leads.length) * 100) : 0;
  const hasFilters = Boolean(search || statusFilter || sourceFilter || teamFilter);
  const teamQuery = useMemo(
    () => teamFilter === 'unassigned'
      ? { unassigned: true }
      : teamFilter
        ? { assigned_user_id: teamFilter }
        : {},
    [teamFilter],
  );

  const leadsByStatus = useMemo(
    () =>
      statuses.reduce(
        (acc, status) => {
          acc[status] = leads.filter(lead => lead.status === status);
          return acc;
        },
        {} as Record<CrmLeadStatus, CrmLead[]>,
      ),
    [leads],
  );

  const statusChartData = useMemo(
    () =>
      statuses.map(status => ({
        status,
        name: statusMeta[status].label,
        value: leadsByStatus[status].length,
        fill: statusMeta[status].chart,
      })),
    [leadsByStatus],
  );

  const sourceChartData = useMemo(
    () =>
      sourceOptions
        .map(source => ({
          source: sourceLabel(source),
          leads: leads.filter(lead => lead.source === source).length,
        }))
        .filter(item => item.leads > 0),
    [leads],
  );

  const loadLeads = () => {
    setLoading(true);
    setListRevision(revision => revision + 1);
  };

  useEffect(() => {
    let cancelled = false;
    const timeout = window.setTimeout(() => {
      setListError('');
      api
        .getCrmLeadPage({
          search,
          status: statusFilter,
          source: sourceFilter,
          ...teamQuery,
          limit: pageSize,
          offset,
        })
        .then(page => {
          if (cancelled) return;
          if (offset > 0 && offset >= page.total) {
            setOffset(Math.max(0, Math.floor((page.total - 1) / pageSize) * pageSize));
            return;
          }
          setLeads(page.items);
          setTotalCount(page.total);
        })
        .catch(error => {
          if (cancelled) return;
          setLeads([]);
          setTotalCount(0);
          setListError(error instanceof CrmRequestError && error.status === 403
            ? 'You do not have access to this lead queue.'
            : error instanceof Error ? error.message : 'Could not load leads.');
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [search, statusFilter, sourceFilter, teamQuery, offset, listRevision]);

  useEffect(() => {
    if (!therapistOrganization) return;
    let active = true;
    api.getTherapistTeam().then(value => {
      if (active) setTeam(value);
    }).catch(error => {
      if (active) setTeamError(error instanceof Error ? error.message : 'Could not load team members.');
    });
    return () => { active = false; };
  }, [therapistOrganization, teamAttempt]);

  useEffect(() => {
    api.getCrmTemplates(false).then(setTemplates).catch(() => setTemplates([]));
  }, []);

  useEffect(() => {
    if (!isNewLeadOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNewLeadOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isNewLeadOpen]);

  const handleCreateLead = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      const created = await api.createCrmLead(form);
      loadLeads();
      setForm({ name: '', email: '', phone: '', source: 'manual', status: 'new', notes: '' });
      setNewLeadOpen(false);
      addToast('Lead created. Follow-up automations started.', 'success');
      inspectLead(created);
    } catch (error) {
      addToast(error instanceof Error ? error.message : 'Failed to create lead', 'error');
    }
  };

  const updateLead = async (lead: CrmLead, updates: Partial<CrmLead>) => {
    try {
      const updated = await api.updateCrmLead(lead.id, updates);
      setLeads(prev => prev.map(item => (item.id === updated.id ? updated : item)));
      setSelectedLead(current => current?.id === updated.id ? updated : current);
      addToast('Lead updated', 'success');
    } catch (error) {
      handleLeadActionError(lead.id, error, 'Could not update the lead.');
    }
  };

  const applyLead = (updated: CrmLead) => {
    setLeads(current => current.map(lead => lead.id === updated.id ? updated : lead));
    setSelectedLead(current => current?.id === updated.id ? updated : current);
  };

  const inspectLead = async (lead: CrmLead, preserveAssignmentError = false) => {
    const sequence = ++detailSequence.current;
    setSelectedLead(lead);
    setDrawerOpen(true);
    setEmailMessages([]);
    setSelectedTemplateId('');
    setDetailError('');
    if (!preserveAssignmentError) setAssignmentError('');
    setDetailLoading(true);
    try {
      const detail = await api.getCrmLead(lead.id);
      if (detailSequence.current !== sequence) return;
      setSelectedLead(detail);
      api.getCrmEmailMessages({ lead_id: detail.id, status: 'sent', limit: 100, offset: 0 })
        .then(messages => { if (detailSequence.current === sequence) setEmailMessages(messages); })
        .catch(() => {});
    } catch (error) {
      if (detailSequence.current === sequence) {
        const denied = error instanceof CrmRequestError && [403, 404].includes(error.status);
        setDetailError(denied ? 'This lead is no longer available to your account.'
          : error instanceof Error ? error.message : 'Could not load this lead.');
        if (denied) loadLeads();
      }
    } finally {
      if (detailSequence.current === sequence) setDetailLoading(false);
    }
  };

  const changeAssignee = async (assigned_user_id: string | null) => {
    if (!selectedLead || !isOwner || assignmentLock.current || bookingBusy || detailError || detailLoading) return;
    assignmentLock.current = true;
    setAssigning(true);
    setAssignmentError('');
    try {
      const updated = await api.updateCrmLead(selectedLead.id, { assigned_user_id });
      applyLead(updated);
      loadLeads();
      addToast(assigned_user_id === null ? 'Assignment cleared' : 'Therapist assigned', 'success');
    } catch (error) {
      setAssignmentError(error instanceof CrmRequestError && error.status === 403
        ? 'Only the organization owner can change the assignment.'
        : error instanceof Error ? error.message : 'Could not change the assignment.');
      if (error instanceof CrmRequestError && [404, 409].includes(error.status)) {
        loadLeads();
        await inspectLead(selectedLead, true);
      }
    } finally {
      setAssigning(false);
      assignmentLock.current = false;
    }
  };

  const handleLeadActionError = (leadId: string, error: unknown, fallback: string) => {
    if (error instanceof CrmRequestError && error.status === 404) {
      loadLeads();
      if (selectedLead?.id === leadId) {
        setEmailMessages([]);
        setDetailError('This lead is no longer available to your account.');
      }
      return;
    }
    addToast(error instanceof Error ? error.message : fallback, 'error');
  };

  const sendTemplate = async () => {
    if (!selectedLead || !selectedTemplateId || detailError || detailLoading) return;
    const sequence = detailSequence.current;
    try {
      await api.sendCrmLeadEmail(selectedLead.id, { template_id: selectedTemplateId });
      addToast('Email queued for lead', 'success');
      const messages = await api.getCrmEmailMessages({
        lead_id: selectedLead.id,
        status: 'sent',
        limit: 100,
        offset: 0,
      });
      if (detailSequence.current === sequence) setEmailMessages(messages);
    } catch (error) {
      handleLeadActionError(selectedLead.id, error, 'Could not send the email.');
    }
  };

  const retriggerAutomations = async () => {
    if (!selectedLead || detailError || detailLoading) return;
    try {
      await api.triggerCrmLeadAutomations(selectedLead.id, 'new_lead');
      addToast('Follow-up automations restarted', 'success');
    } catch (error) {
      handleLeadActionError(selectedLead.id, error, 'Could not restart automations.');
    }
  };

  const moveLead = (lead: CrmLead, direction: -1 | 1) => {
    const index = statuses.indexOf(lead.status);
    const next = statuses[index + direction];
    if (next && next !== 'booked' && lead.status !== 'booked') updateLead(lead, { status: next });
  };

  const clearFilters = () => {
    setLoading(true);
    setSearch('');
    setStatusFilter('');
    setSourceFilter('');
    setTeamFilter('');
    setOffset(0);
  };

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 pb-8">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-text-primary">{therapistOrganization ? 'Lead inbox' : 'Leads'}</h1>
          <p className="mt-1.5 max-w-xl text-sm leading-6 text-text-secondary">
            {therapistOrganization && team && !isOwner
              ? 'Review your assigned leads and manage their bookings.'
              : 'Review inquiries, follow up with leads, and manage their bookings.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <SecondaryButton onClick={loadLeads} disabled={loading}>
            <RefreshCcw
              className={`h-4 w-4 ${loading ? 'animate-spin motion-reduce:animate-none' : ''}`}
            />
            Refresh
          </SecondaryButton>
          <PrimaryButton onClick={() => setNewLeadOpen(true)}>
            <Plus className="h-4 w-4" />
            Add lead
          </PrimaryButton>
        </div>
      </header>

      <section className="booking-ui booking-panel">
        <div className="booking-section-header">
          <div><h2>Website booking requests</h2><p>Review held times and send Google Meet invitations.</p></div>
          <BookingLink to="/bookings" className="booking-button">Open requests</BookingLink>
        </div>
      </section>

      {/* Stats */}
      {!therapistOrganization && <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border-app bg-border-app shadow-sm sm:grid-cols-4">
        <Stat label="Leads in view" value={String(totalCount)} />
        <Stat label="Active" value={String(activeLeads)} />
        <Stat label="Booked" value={String(bookedLeads)} />
        <Stat label="Booking rate" value={`${conversionRate}%`} />
      </dl>}

      {/* Filters */}
      <div className="space-y-2">
        <div className="flex flex-col gap-2 lg:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
            <input
              type="search"
              aria-label="Search leads"
              value={search}
              onChange={event => {
                setLoading(true);
                setSearch(event.target.value);
                setOffset(0);
              }}
              onKeyDown={event => {
                if (event.key === 'Enter') loadLeads();
              }}
              placeholder="Search by name, email or notes"
              className={`${controlCls} pl-9`}
            />
          </div>
          <Select
            label="Filter by status"
            value={statusFilter}
            onChange={value => {
              setLoading(true);
              setStatusFilter(value);
              setOffset(0);
            }}
            options={[
              { value: '', label: 'All statuses' },
              ...statuses.map(status => ({ value: status, label: statusMeta[status].label })),
            ]}
            className="lg:w-44"
          />
          <Select
            label="Filter by source"
            value={sourceFilter}
            onChange={value => {
              setLoading(true);
              setSourceFilter(value);
              setOffset(0);
            }}
            options={[
              { value: '', label: 'All sources' },
              ...sourceOptions.map(source => ({ value: source, label: sourceLabel(source) })),
            ]}
            className="lg:w-44"
          />
          {therapistOrganization && isOwner && <select
            aria-label="Filter by therapist"
            className={`${controlCls} lg:w-56`}
            value={teamFilter}
            onChange={event => {
              setLoading(true);
              setTeamFilter(event.target.value);
              setOffset(0);
            }}
          >
            <option value="">All organization leads</option>
            <option value="unassigned">Unassigned leads</option>
            {(team?.members ?? []).map(member => <option key={member.user_id} value={member.user_id}>
              {member.full_name}{member.is_active ? '' : ' (inactive)'}
            </option>)}
          </select>}
          {hasFilters && (
            <SecondaryButton onClick={clearFilters}>
              <X className="h-4 w-4" />
              Clear filters
            </SecondaryButton>
          )}
        </div>
        <p className="px-0.5 text-sm text-text-secondary" aria-live="polite">
          {loading ? 'Loading leads…' : !listError && (
            `${totalCount} ${totalCount === 1 ? 'lead' : 'leads'}${hasFilters ? (totalCount === 1 ? ' matches your filters' : ' match your filters') : ''}`
          )}
        </p>
      </div>

      {teamError && <div className="booking-ui"><BookingError retry={() => { setTeamError(''); setTeamAttempt(value => value + 1); }}>{teamError}</BookingError></div>}
      {listError ? <div className="booking-ui"><BookingError retry={loadLeads}>{listError}</BookingError></div>
        : therapistOrganization ? <section aria-label="Lead inbox results" className="booking-ui booking-panel lead-inbox-results" aria-busy={loading}>
          {loading ? <BookingSkeleton label="Loading leads" /> : !leads.length ? <div className="booking-empty">
            <h2>{hasFilters ? 'No matching leads' : 'No leads yet'}</h2>
            <p>{hasFilters ? 'Change your filters to see more leads.' : 'New inquiries will appear here as they come in.'}</p>
          </div> : <ul>
            {leads.map(lead => <li key={lead.id}>
              <button type="button" className="lead-inbox-row" onClick={() => void inspectLead(lead)}>
                <Avatar name={lead.name} />
                <span className="lead-inbox-person"><strong>{lead.name}</strong><span>{lead.email}</span></span>
                <span className="lead-inbox-assignee">{assigneeLabel(lead, team)}</span>
                <span className="lead-inbox-status"><span className={statusMeta[lead.status]?.dot} aria-hidden="true" />{statusMeta[lead.status]?.label ?? lead.status}</span>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </li>)}
          </ul>}
        </section> : <div className="-mx-1 flex gap-4 overflow-x-auto px-1 pb-3">
        {statuses.map(status => {
          const stageLeads = leadsByStatus[status];
          const meta = statusMeta[status];

          return (
            <section
              key={status}
              aria-label={`${meta.label} leads`}
              className="flex w-72 shrink-0 flex-col rounded-xl border border-border-app bg-hover-app/20"
            >
              <header className="flex items-center justify-between px-3.5 py-3">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
                  <h2 className="text-sm font-semibold text-text-primary">{meta.label}</h2>
                </div>
                <span className="rounded-md bg-hover-app px-1.5 py-0.5 text-xs font-medium tabular-nums text-text-secondary">
                  {loading ? '–' : stageLeads.length}
                </span>
              </header>

              <div className="flex-1 space-y-2 px-2.5 pb-2.5">
                {loading ? (
                  <>
                    <LeadSkeleton />
                    <LeadSkeleton />
                  </>
                ) : stageLeads.length === 0 ? (
                  <div className="flex min-h-[112px] items-center justify-center rounded-lg border border-dashed border-border-app px-4 text-center text-xs text-text-secondary">
                    No {meta.label.toLowerCase()} leads
                  </div>
                ) : (
                  stageLeads.map(lead => (
                    <LeadCard
                      key={lead.id}
                      lead={lead}
                      status={status}
                      selected={drawerOpen && selectedLead?.id === lead.id}
                      onOpen={() => inspectLead(lead)}
                      onPrevious={() => moveLead(lead, -1)}
                      onNext={() => moveLead(lead, 1)}
                      onSchedule={() => inspectLead(lead)}
                    />
                  ))
                )}
              </div>
            </section>
          );
        })}
      </div>}

      {/* Pagination */}
      {!listError && (!therapistOrganization || totalCount > pageSize || offset > 0) && <div className="flex flex-col gap-3 border-t border-border-app pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-text-secondary">
          {leads.length ? `Leads ${offset + 1} to ${offset + leads.length} of ${totalCount}` : 'No leads on this page'}
        </p>
        <div className="flex gap-2">
          <SecondaryButton
            disabled={offset === 0 || loading}
            onClick={() => {
              setLoading(true);
              setOffset(current => Math.max(0, current - pageSize));
            }}
          >
            <ArrowLeft className="h-4 w-4" />
            Previous
          </SecondaryButton>
          <SecondaryButton
            disabled={offset + pageSize >= totalCount || loading}
            onClick={() => {
              setLoading(true);
              setOffset(current => current + pageSize);
            }}
          >
            Next
            <ArrowRight className="h-4 w-4" />
          </SecondaryButton>
        </div>
      </div>}

      {/* Lead drawer */}
      {drawerOpen && selectedLead && (
        <LeadInspector
          key={selectedLead.id}
          detailError={detailError}
          onRetry={() => void inspectLead(selectedLead)}
          onLeadChange={applyLead}
          bookingBusy={bookingBusy}
          onBookingBusyChange={setBookingBusy}
          assigning={assigning}
          assignmentError={assignmentError}
          therapistOrganization={therapistOrganization}
          selectedLead={selectedLead}
          team={therapistOrganization ? team : null}
          isOwner={isOwner}
          assignedTherapist={assigneeLabel(selectedLead, team)}
          assignableMembers={assignableMembers}
          templates={templates}
          selectedTemplateId={selectedTemplateId}
          setSelectedTemplateId={setSelectedTemplateId}
          emailMessages={emailMessages}
          detailLoading={detailLoading}
          onClose={() => { detailSequence.current++; setDrawerOpen(false); }}
          onStatusChange={status => updateLead(selectedLead, { status })}
          onAssigneeChange={changeAssignee}
          onNotesChange={notes => setSelectedLead({ ...selectedLead, notes })}
          onNotesBlur={() => { if (leads.find(lead => lead.id === selectedLead.id)?.notes !== selectedLead.notes) void updateLead(selectedLead, { notes: selectedLead.notes || '' }); }}
          onSendTemplate={sendTemplate}
          onRetrigger={retriggerAutomations}
        />
      )}

      {/* Create lead */}
      {isNewLeadOpen && (
        <ModalShell title="Add lead" onClose={() => setNewLeadOpen(false)}>
          <form onSubmit={handleCreateLead} className="space-y-5">
            <ModalHeader
              icon={<UserPlus className="h-5 w-5" />}
              title="Add lead"
              subtitle="Enter their details. Follow-up automations start as soon as you save."
              onClose={() => setNewLeadOpen(false)}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Name" required>
                <input
                  required
                  placeholder="Jane Smith"
                  value={form.name}
                  onChange={event => setForm({ ...form, name: event.target.value })}
                  className={controlCls}
                />
              </Field>
              <Field label="Email" required>
                <input
                  required
                  type="email"
                  placeholder="jane@example.com"
                  value={form.email}
                  onChange={event => setForm({ ...form, email: event.target.value })}
                  className={controlCls}
                />
              </Field>
              <Field label="Phone">
                <input
                  placeholder="+91 98765 43210"
                  value={form.phone}
                  onChange={event => setForm({ ...form, phone: event.target.value })}
                  className={controlCls}
                />
              </Field>
              <Field label="Source">
                <Select
                  label="Lead source"
                  value={form.source}
                  onChange={value => setForm({ ...form, source: value })}
                  options={sourceOptions.map(source => ({ value: source, label: sourceLabel(source) }))}
                />
              </Field>
            </div>

            <Field label="Notes">
              <textarea
                placeholder="Anything worth remembering about this lead"
                rows={4}
                value={form.notes}
                onChange={event => setForm({ ...form, notes: event.target.value })}
                className={`${controlCls} resize-none`}
              />
            </Field>

            <div className="flex justify-end gap-2 border-t border-border-app pt-4">
              <SecondaryButton type="button" onClick={() => setNewLeadOpen(false)}>
                Cancel
              </SecondaryButton>
              <PrimaryButton type="submit">Add lead</PrimaryButton>
            </div>
          </form>
        </ModalShell>
      )}

      {!therapistOrganization && <details className="rounded-xl border border-border-app bg-surface-app p-4">
        <summary className="cursor-pointer text-sm font-semibold">Pipeline analytics for this page</summary>
        <div className="mt-3">
        <Card>
          <CardHeader
            icon={<BarChart3 className="h-4 w-4" />}
            title="Lead analytics"
            description="Pipeline health by stage and lead source"
          />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[0.9fr_1.1fr]">
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusChartData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={54}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {statusChartData.map(entry => (
                      <Cell key={entry.status} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="h-56">
              {sourceChartData.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sourceChartData} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                    <CartesianGrid stroke="var(--border-app)" vertical={false} />
                    <XAxis dataKey="source" tickLine={false} axisLine={false} fontSize={10} stroke="var(--text-secondary)" />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={10} stroke="var(--text-secondary)" />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="leads" fill="var(--primary-app)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <EmptyPanel>No source data yet.</EmptyPanel>
              )}
            </div>
          </div>
        </Card>

        </div>
      </details>}
    </div>
  );
};

/* ---------- Lead card ---------- */

const LeadCard = ({
  lead,
  selected,
  status,
  onOpen,
  onPrevious,
  onNext,
  onSchedule,
}: {
  lead: CrmLead;
  selected: boolean;
  status: CrmLeadStatus;
  onOpen: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onSchedule: () => void;
}) => {
  const index = statuses.indexOf(status);
  const held = useActiveHold(lead);

  return (
    <article
      className={`overflow-hidden rounded-lg border bg-surface-app shadow-sm transition-colors ${
        selected ? 'border-primary-app ring-2 ring-primary-app/15' : 'border-border-app hover:border-text-secondary/40'
      }`}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Open ${lead.name}`}
        className={`flex w-full gap-3 p-3 text-left ${focusRing} rounded-t-lg`}
      >
        <Avatar name={lead.name} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-text-primary">{lead.name}</span>
          <span className="block truncate text-xs text-text-secondary">{lead.email}</span>
          <span className="mt-2 block line-clamp-2 text-xs leading-5 text-text-secondary">
            {lead.notes || `From ${sourceLabel(lead.source)}`}
          </span>
        </span>
      </button>

      <div className="flex items-center justify-between border-t border-border-app px-3 py-1.5">
        <span className="text-xs text-text-secondary">{new Date(lead.created_at).toLocaleDateString()}</span>
        <div className="flex items-center">
          {index > 0 && statuses[index - 1] !== 'booked' && status !== 'booked' && !held && (
            <IconButton label="Move to previous stage" onClick={onPrevious}>
              <ArrowLeft className="h-4 w-4" />
            </IconButton>
          )}
          {held || status === 'contacted' || status === 'booked' ? (
            <IconButton label={held ? "Review booking request" : "Open booking details"} onClick={onSchedule} accent>
              <CalendarDays className="h-4 w-4" />
            </IconButton>
          ) : (
            index < statuses.length - 1 && (
              <IconButton label="Move to next stage" onClick={onNext} accent>
                <ArrowRight className="h-4 w-4" />
              </IconButton>
            )
          )}
        </div>
      </div>
    </article>
  );
};

/* ---------- Lead drawer ---------- */

const LeadInspector = ({
  selectedLead,
  team,
  isOwner,
  assignedTherapist,
  assigning,
  assignmentError,
  therapistOrganization,
  assignableMembers,
  templates,
  selectedTemplateId,
  setSelectedTemplateId,
  emailMessages,
  detailLoading,
  onClose,
  onStatusChange,
  onAssigneeChange,
  onNotesChange,
  onNotesBlur,
  detailError,
  onRetry,
  onLeadChange,
  bookingBusy,
  onBookingBusyChange,
  onSendTemplate,
  onRetrigger,
}: {
  selectedLead: CrmLead;
  team: TherapistTeam | null;
  isOwner: boolean;
  assignedTherapist: string;
  assigning: boolean;
  assignmentError: string;
  therapistOrganization: boolean;
  assignableMembers: TherapistTeam['members'];
  templates: CrmEmailTemplate[];
  selectedTemplateId: string;
  setSelectedTemplateId: (value: string) => void;
  emailMessages: CrmEmailMessage[];
  detailLoading: boolean;
  onClose: () => void;
  onStatusChange: (status: CrmLeadStatus) => void;
  onAssigneeChange: (userId: string | null) => void;
  onNotesChange: (notes: string) => void;
  onNotesBlur: () => void;
  detailError: string;
  onRetry: () => void;
  onLeadChange: (lead: CrmLead) => void;
  bookingBusy: boolean;
  onBookingBusyChange: (busy: boolean) => void;
  onSendTemplate: () => void;
  onRetrigger: () => void;
}) => {
  const calendar = useCalendarStatus();
  const held = useActiveHold(selectedLead);
  const dialog = useRef<HTMLDialogElement>(null);
  const assignedMember = getBookingMember(selectedLead, team);
  const calendarForLead = therapistOrganization ? getMemberCalendar(assignedMember, calendar.calendar) : calendar.calendar;
  const canConnectLeadCalendar = !therapistOrganization || Boolean(assignedMember?.is_current_user);
  const busy = bookingBusy || assigning;

  useEffect(() => {
    const node = dialog.current;
    const trigger = document.activeElement;
    node?.showModal();
    return () => {
      node?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);

  return (
    <dialog ref={dialog} aria-label={detailError || detailLoading ? 'Lead profile' : `${selectedLead.name} profile`}
      onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-lg border-l border-border-app bg-surface-app text-text-primary backdrop:bg-black/55">
      <aside className="flex h-full flex-col">
        <div className="flex items-start justify-between gap-3 border-b border-border-app px-6 py-5">
          <div className="flex min-w-0 items-center gap-3">
            {!detailLoading && !detailError && <Avatar name={selectedLead.name} large />}
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold text-text-primary">{detailLoading || detailError ? 'Lead profile' : selectedLead.name}</h2>
              <p className="mt-0.5 text-xs capitalize text-text-secondary">
                {!detailLoading && !detailError && `From ${sourceLabel(selectedLead.source)}`}
              </p>
            </div>
          </div>
          <IconButton label="Close lead profile" onClick={() => { if (!busy) onClose(); }}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>

        <div className="flex-1 space-y-7 overflow-y-auto overscroll-contain px-4 py-6 sm:px-6">
          {detailError ? <div className="booking-ui"><BookingError retry={onRetry}>{detailError}</BookingError></div>
            : detailLoading ? <div className="booking-ui"><BookingSkeleton label="Loading lead details" /></div>
              : <>
              <ul className="space-y-2.5">
                <ContactRow icon={<Mail />} value={selectedLead.email} />
                {selectedLead.phone && <ContactRow icon={<Phone />} value={selectedLead.phone} />}
                <ContactRow icon={<Clock3 />} value={`Added ${new Date(selectedLead.created_at).toLocaleString()}`} />
                {therapistOrganization && <ContactRow icon={<UserPlus />} value={`Therapist: ${assignedTherapist}`} />}
              </ul>

              <div className="booking-ui space-y-3">
                {isOwner && team && <Field label="Assigned therapist" hint={selectedLead.status === 'booked' ? 'Cancel the confirmed booking before changing its therapist.' : undefined}>
                  <select
                    aria-label="Assign therapist to lead"
                    value={String(selectedLead.assigned_user_id ?? '')}
                    disabled={selectedLead.status === 'booked' || busy}
                    onChange={event => onAssigneeChange(event.target.value || null)}
                    className={controlCls}
                  >
                    <option value="">Unassigned (owner’s calendar)</option>
                    {selectedLead.assigned_user_id != null && !assignableMembers.some(member => member.user_id === String(selectedLead.assigned_user_id)) &&
                      <option value={String(selectedLead.assigned_user_id)} disabled>{assignedTherapist}</option>}
                    {assignableMembers.map(member => <option key={member.user_id} value={member.user_id}>{member.full_name}</option>)}
                  </select>
                </Field>}
                {assignmentError && <BookingError>{assignmentError}</BookingError>}
                {assigning && <p role="status">Updating assignment…</p>}
                {!therapistOrganization && calendar.error && <BookingError retry={calendar.retry}>{calendar.error}</BookingError>}
                <LeadBooking
                  lead={selectedLead}
                  calendar={calendarForLead}
                  calendarMemberName={assignedMember?.full_name}
                  canConnectCalendar={canConnectLeadCalendar}
                  onLeadChange={onLeadChange}
                  onBusyChange={onBookingBusyChange}
                  disabled={assigning}
                />
              </div>

              <Field label="Status">
                {busy || selectedLead.status === 'booked' || held
                  ? <span className="block text-sm text-text-secondary">{statusMeta[selectedLead.status].label}</span>
                  : <Select
                    label="Lead status"
                    value={selectedLead.status}
                    onChange={value => onStatusChange(value as CrmLeadStatus)}
                    options={statuses.filter(status => status !== 'booked')
                      .map(status => ({ value: status, label: statusMeta[status].label }))}
                  />}
              </Field>

              <Field label="Notes" hint="Saved when you click away.">
                <textarea
                  rows={4}
                  disabled={busy}
                  value={selectedLead.notes || ''}
                  onChange={event => onNotesChange(event.target.value)}
                  onBlur={onNotesBlur}
                  placeholder="Add notes about this lead"
                  className={`${controlCls} resize-none`}
                />
              </Field>

              <Section title="Follow-up" description="Send a template or restart automations">
                <div className="space-y-2">
                  <Select
                    label="Email template"
                    value={selectedTemplateId}
                    onChange={setSelectedTemplateId}
                    options={[
                      { value: '', label: 'Choose an email template' },
                      ...templates.map(template => ({ value: template.id, label: template.name })),
                    ]}
                  />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <PrimaryButton onClick={onSendTemplate} disabled={busy || !selectedTemplateId}>
                      <Send className="h-4 w-4" />
                      Send email
                    </PrimaryButton>
                    <SecondaryButton onClick={onRetrigger} disabled={busy}>
                      <RefreshCcw className="h-4 w-4" />
                      Restart automations
                    </SecondaryButton>
                  </div>
                </div>
              </Section>

              <Section title={`Sent emails (${emailMessages.length})`}>
                {emailMessages.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border-app p-4 text-center text-xs text-text-secondary">
                    No emails sent to this lead yet. Choose a template above to send one.
                  </p>
                ) : (
                  <ul className="divide-y divide-border-app overflow-hidden rounded-lg border border-border-app">
                    {emailMessages.map(message => (
                      <li key={message.id} className="p-3">
                        <p className="line-clamp-2 text-sm font-medium text-text-primary">
                          {message.subject || message.template_name || 'Email message'}
                        </p>
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-text-secondary">
                          <Clock3 className="h-3.5 w-3.5" />
                          {new Date(message.sent_at || message.created_at).toLocaleString()}
                          <span className="ml-auto capitalize text-emerald-500">{message.status}</span>
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
          </>}
        </div>
      </aside>
    </dialog>
  );
};

/* ---------- Building blocks ---------- */

const Card = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <section className={`rounded-xl border border-border-app bg-surface-app p-5 shadow-sm ${className}`}>
    {children}
  </section>
);

const CardHeader = ({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
}) => (
  <div className="mb-5 flex items-start justify-between gap-4">
    <div>
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-app/10 text-primary-app [&>svg]:h-4 [&>svg]:w-4">
          {icon}
        </span>
        <h2 className="text-sm font-semibold text-text-primary">{title}</h2>
      </div>
      {description && <p className="mt-1 text-xs text-text-secondary">{description}</p>}
    </div>
  </div>
);

const Select = ({
  label,
  value,
  onChange,
  options,
  className = '',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  className?: string;
}) => {
  const [open, setOpen] = useState(false);
  const selected = options.find(option => option.value === value) || options[0];

  return (
    <div className={`relative ${className}`} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(current => !current)}
        className={`flex w-full items-center justify-between gap-2 rounded-lg border border-border-app bg-surface-app px-3 py-2.5 text-left text-sm text-text-primary shadow-sm transition hover:bg-hover-app ${focusRing}`}
      >
        <span className="truncate capitalize">{selected?.label || label}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-text-secondary transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div
          role="listbox"
          aria-label={label}
          className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-border-app bg-surface-app p-1 shadow-xl"
        >
          {options.map(option => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={option.value === value}
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-sm transition hover:bg-hover-app ${
                option.value === value ? 'font-medium text-primary-app' : 'text-text-primary'
              }`}
            >
              <span className="truncate capitalize">{option.label}</span>
              {option.value === value && <CheckCircle2 className="h-3.5 w-3.5" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const EmptyPanel = ({ children }: { children: React.ReactNode }) => (
  <div className="flex min-h-40 items-center justify-center rounded-lg border border-dashed border-border-app bg-hover-app/20 p-4 text-center text-xs text-text-secondary">
    {children}
  </div>
);

const ChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border-app bg-surface-app px-3 py-2 text-xs shadow-xl">
      {label && <p className="mb-1 font-medium text-text-primary">{label}</p>}
      {payload.map((item: any) => (
        <p key={item.dataKey || item.name} className="flex items-center gap-2 text-text-secondary">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color || item.payload?.fill }} />
          <span>{item.name || item.dataKey}: </span>
          <span className="font-medium text-text-primary">{item.value}</span>
        </p>
      ))}
    </div>
  );
};

const Section = ({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) => (
  <section className="border-t border-border-app pt-6">
    <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
    {description && <p className="mt-0.5 text-xs text-text-secondary">{description}</p>}
    <div className="mt-3">{children}</div>
  </section>
);

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="bg-surface-app px-5 py-4">
    <dt className="text-xs text-text-secondary">{label}</dt>
    <dd className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-text-primary">{value}</dd>
  </div>
);

const Avatar = ({ name, large }: { name: string; large?: boolean }) => (
  <span
    aria-hidden="true"
    className={`flex shrink-0 items-center justify-center rounded-full bg-primary-app/10 font-semibold text-primary-app ${
      large ? 'h-11 w-11 text-base' : 'h-9 w-9 text-sm'
    }`}
  >
    {name.slice(0, 1).toUpperCase()}
  </span>
);

const ContactRow = ({ icon, value }: { icon: React.ReactNode; value: string }) => (
  <li className="flex min-w-0 items-center gap-2.5 text-sm text-text-secondary">
    <span className="shrink-0 [&>svg]:h-4 [&>svg]:w-4">{icon}</span>
    <span className="min-w-0 break-all">{value}</span>
  </li>
);

const LeadSkeleton = () => (
  <div className="animate-pulse rounded-lg border border-border-app bg-surface-app p-3 motion-reduce:animate-none">
    <div className="flex gap-3">
      <div className="h-9 w-9 rounded-full bg-hover-app" />
      <div className="flex-1 space-y-2">
        <div className="h-3 w-24 rounded bg-hover-app" />
        <div className="h-3 w-36 rounded bg-hover-app" />
      </div>
    </div>
    <div className="mt-3 h-3 w-full rounded bg-hover-app" />
  </div>
);

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement>;

const PrimaryButton = ({ className = '', ...props }: ButtonProps) => (
  <button
    {...props}
    className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary-app px-3.5 py-2 text-sm font-medium text-action-app shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 dark:text-black ${focusRing} ${className}`}
  />
);

const SecondaryButton = ({ className = '', ...props }: ButtonProps) => (
  <button
    {...props}
    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-border-app bg-surface-app px-3.5 py-2 text-sm font-medium text-text-primary transition hover:bg-hover-app disabled:cursor-not-allowed disabled:opacity-50 ${focusRing} ${className}`}
  />
);

const IconButton = ({
  label,
  accent,
  className = '',
  children,
  ...props
}: ButtonProps & { label: string; accent?: boolean }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    {...props}
    className={`flex h-8 w-8 items-center justify-center rounded-md transition hover:bg-hover-app ${
      accent ? 'text-primary-app' : 'text-text-secondary hover:text-text-primary'
    } ${focusRing} ${className}`}
  >
    {children}
  </button>
);

const ModalShell = ({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
    <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} />
    <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border-app bg-surface-app p-6 shadow-2xl">
      {children}
    </div>
  </div>
);

const ModalHeader = ({
  icon,
  title,
  subtitle,
  onClose,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onClose: () => void;
}) => (
  <div className="flex items-start justify-between gap-4">
    <div className="flex items-start gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-app/10 text-primary-app ring-1 ring-primary-app/20">
        {icon}
      </span>
      <div>
        <h2 className="text-base font-semibold text-text-primary">{title}</h2>
        <p className="mt-0.5 text-xs leading-5 text-text-secondary">{subtitle}</p>
      </div>
    </div>
    <IconButton label="Close" onClick={onClose}>
      <X className="h-4 w-4" />
    </IconButton>
  </div>
);

const Field = ({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) => (
  <label className="block space-y-1.5">
    <span className="text-sm font-medium text-text-primary">
      {label}
      {required && (
        <span aria-hidden="true" className="ml-0.5 text-red-400">
          *
        </span>
      )}
    </span>
    {children}
    {hint && <span className="block text-xs text-text-secondary">{hint}</span>}
  </label>
);
