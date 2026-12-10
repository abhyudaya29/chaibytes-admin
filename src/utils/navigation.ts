export const navPaths: Record<string, string> = {
  Dashboard: '/',
  'Contact Leads': '/leads',
  Bookings: '/bookings',
  Subscribers: '/subscribers',
  Blogs: '/content',
  Clients: '/clients',
  Assets: '/assets',
  Settings: '/settings',
  'Team settings': '/settings/team',
  'Email Overview': '/email',
  'Email Templates': '/email/templates',
  'Email Activity': '/email/activity',
  'Email Logs': '/email/activity',
  Integrations: '/settings/integrations',
  'Super admin': '/superadmin',
};

export const navigateTo = (path: string) => {
  if (window.location.pathname + window.location.search === path) return;
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
};
