import { lazy, Suspense, useEffect, useState } from 'react';
import { Layout } from './components/Layout';
import { Auth } from './pages/Auth';
import { Dashboard } from './pages/Dashboard';
import { Blogs } from './pages/Blogs';
import { Newsletter } from './pages/Newsletter';
import { Leads } from './pages/Leads';
import { Bookings } from './pages/Bookings';
import { Clients } from './pages/Clients';
import { Media } from './pages/Media';
import { Settings } from './pages/Settings';
import { EmailOverview } from './pages/EmailOverview';
import { EmailTemplates } from './pages/EmailTemplates';
import { EmailTemplateDetail } from './pages/EmailTemplateDetail';
import { EmailActivity } from './pages/EmailActivity';
import { Integrations } from './pages/Integrations';
import { SuperAdmin } from './pages/SuperAdmin';
import { PasswordReset } from './pages/PasswordReset';
import { AcceptTeamInvitation } from './pages/AcceptTeamInvitation';

import { api } from './services/api';
import { BookingSkeleton } from './components/booking/BookingUI';

const TeamSettings = lazy(() => import('./pages/TeamSettings').then(module => ({ default: module.TeamSettings })));

function App() {
  const [isAuthenticated, setAuthenticated] = useState(() => Boolean(api.getCrmAccessToken()));
  const [location, setLocation] = useState(() => window.location.pathname);
  const [sessionExpired, setSessionExpired] = useState(false);
  const path = location;

  useEffect(() => {
    const handleRoute = () => setLocation(window.location.pathname);
    window.addEventListener('popstate', handleRoute);
    const expireSession = () => {
      api.clearCrmAuth();
      setSessionExpired(true);
      setAuthenticated(false);
    };
    window.addEventListener('crm-session-expired', expireSession);
    return () => {
      window.removeEventListener('popstate', handleRoute);
      window.removeEventListener('crm-session-expired', expireSession);
    };
  }, []);

  if (path === '/reset-password') {
    return <PasswordReset onComplete={() => {
      api.clearCrmAuth();
      window.history.replaceState({}, '', '/');
      setLocation('/');
      setAuthenticated(false);
    }} />;
  }

  if (path === '/accept-team-invitation') {
    return <AcceptTeamInvitation onAccepted={() => {
      setSessionExpired(false);
      window.history.replaceState(null, '', '/leads');
      setLocation('/leads');
      setAuthenticated(true);
    }} />;
  }

  if (!isAuthenticated) {
    return <Auth sessionExpired={sessionExpired} onAuthSuccess={() => {
      setSessionExpired(false);
      setAuthenticated(true);
    }} />;
  }

  const renderActivePage = () => {
    if (path === '/settings/team' || (path === '/settings/google' && api.isTherapistOrganization())) {
      return <Suspense fallback={<div className="booking-ui"><BookingSkeleton label="Loading team settings" /></div>}>
        <TeamSettings />
      </Suspense>;
    }
    if (path === '/leads') return <Leads />;
    if (path.startsWith('/bookings') || path === '/settings/google') return <Bookings path={path} />;
    if (path === '/subscribers') return <Newsletter />;
    if (path === '/content') return <Blogs />;
    if (path === '/clients') return <Clients />;
    if (path === '/assets') return <Media />;
    if (path === '/settings') return <Settings />;
    if (path === '/email') return <EmailOverview />;
    if (path === '/email/templates') return <EmailTemplates />;
    if (path.startsWith('/email/templates/')) {
      const templateId = decodeURIComponent(path.replace('/email/templates/', ''));
      return <EmailTemplateDetail templateId={templateId} />;
    }
    if (path === '/email/activity') return <EmailActivity />;
    if (path === '/settings/integrations') return <Integrations />;
    if (path === '/superadmin') return <SuperAdmin />;

    return <Dashboard />;
  };

  return (
    <Layout path={path} onLogout={() => {
      api.clearCrmAuth();
      window.history.replaceState({}, '', '/');
      setLocation('/');
      setAuthenticated(false);
    }}>
      {renderActivePage()}
    </Layout>
  );
}

export default App;
