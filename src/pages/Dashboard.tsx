import { useEffect, useState } from 'react';
import { ArrowRight, CalendarDays, ContactRound, FolderOpen, Inbox, Mail, PenLine, Users } from 'lucide-react';
import { BookingLink } from '../components/booking/BookingUI';
import { useCalendarStatus } from '../components/booking/useCalendarStatus';
import { api } from '../services/api';

const workspaceGroups = [
  {
    title: 'People',
    links: [
      { to: '/leads', label: 'Leads', description: 'Follow up on new enquiries', icon: Inbox },
      { to: '/clients', label: 'Clients', description: 'Find client and project details', icon: ContactRound },
      { to: '/settings/team', label: 'Teams', description: 'Manage therapists and invitations', icon: Users },
    ],
  },
  {
    title: 'Communications',
    links: [
      { to: '/email', label: 'Email', description: 'Check delivery and manage templates', icon: Mail },
      { to: '/content', label: 'Content', description: 'Write and publish articles', icon: PenLine },
      { to: '/assets', label: 'Assets', description: 'Find and upload workspace files', icon: FolderOpen },
    ],
  },
];

export function Dashboard() {
  const { calendar } = useCalendarStatus();
  const [pending, setPending] = useState<{ total: number } | 'error' | null>(null);

  useEffect(() => {
    let current = true;
    api.getPendingBookings(0, 1).then(({ total }) => {
      if (current) setPending({ total });
    }).catch(() => {
      if (current) setPending('error');
    });
    return () => { current = false; };
  }, []);

  const calendarNeedsAttention = calendar && (!calendar.connected || !calendar.availability_authorized);
  const organizationName = api.getCrmOrgData().name;

  return (
    <div className="portal-overview">
      <header className="portal-overview-header">
        <h1>Workspace overview</h1>
        {typeof organizationName === 'string' && organizationName.trim() && <p>{organizationName}</p>}
      </header>

      <section className="portal-bookings" aria-labelledby="overview-bookings">
        <div className="portal-bookings-main">
          <div className="portal-bookings-content">
            <span className="portal-bookings-icon"><CalendarDays size={25} strokeWidth={1.7} aria-hidden="true" /></span>
            <div>
              <h2 id="overview-bookings">Booking requests</h2>
              <p role="status">
                {pending === 'error' ? 'The request count is unavailable.' : pending === null ? 'Checking for pending requests…'
                  : pending.total === 0 ? 'No requests waiting for review.' : `${pending.total} ${pending.total === 1 ? 'request' : 'requests'} waiting for review.`}
              </p>
            </div>
          </div>
          <BookingLink to="/bookings" className="portal-button portal-button-primary">
            Open bookings <ArrowRight size={16} aria-hidden="true" />
          </BookingLink>
        </div>
        {calendarNeedsAttention && (
          <div className="portal-bookings-calendar">
            <p>{calendar.connected ? 'Google Calendar needs permission to check busy times.' : 'Google Calendar is disconnected.'}</p>
            <BookingLink to="/bookings/calendar">{calendar.connected ? 'Reconnect calendar' : 'Connect calendar'}</BookingLink>
          </div>
        )}
      </section>

      <div className="portal-destinations">
        {workspaceGroups.map(group => (
          <section key={group.title} className="portal-destination-group">
            <h2>{group.title}</h2>
            <ul>
              {group.links.map(({ to, label, description, icon: Icon }) => (
                <li key={to}>
                  <BookingLink to={to} className="portal-destination">
                    <Icon size={19} aria-hidden="true" />
                    <span><strong>{label}</strong><span>{description}</span></span>
                    <ArrowRight className="portal-destination-arrow" size={17} aria-hidden="true" />
                  </BookingLink>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
