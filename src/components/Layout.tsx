import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { Button } from '@animate-ui/react/primitives/buttons/button';
import { Collapsible } from '@animate-ui/react/primitives/radix-ui/collapsible';
import { Dialog } from '@animate-ui/react/primitives/radix-ui/dialog';
import { DropdownMenu } from '@animate-ui/react/primitives/radix-ui/dropdown-menu';
import {
  CalendarDays, ChevronDown, ContactRound, FolderOpen, House, Inbox, LogOut,
  Mail, MailPlus, Menu, PenLine, Plug, Search, Settings, Shield, Users, X,
} from 'lucide-react';
import { useChai } from '../context/ChaiContext';
import { api } from '../services/api';
import { navigateTo, navPaths } from '../utils/navigation';
import { BrandLogo } from './BrandLogo';
import { ComposeEmail } from './ComposeEmail';
import { CommandPalette } from './CommandPalette';

interface LayoutProps {
  path: string;
  children: ReactNode;
  onLogout: () => void;
}

const workspaceLinks = [
  { name: 'Dashboard', label: 'Overview', icon: House },
  { name: 'Contact Leads', label: 'Leads', icon: Inbox },
  { name: 'Bookings', label: 'Bookings', icon: CalendarDays },
  { name: 'Clients', label: 'Clients', icon: ContactRound },
  { name: 'Team settings', label: 'Teams', icon: Users },
];

const publishingLinks = [
  { name: 'Blogs', label: 'Content', icon: PenLine },
  { name: 'Assets', label: 'Assets', icon: FolderOpen },
];

const emailLinks = [
  { name: 'Email Overview', label: 'Email overview' },
  { name: 'Subscribers', label: 'Subscribers' },
  { name: 'Email Templates', label: 'Templates' },
  { name: 'Email Activity', label: 'Delivery activity' },
];

const settingsLinks = [
  { name: 'Settings', label: 'Settings', icon: Settings },
  { name: 'Integrations', label: 'Integrations', icon: Plug },
];

function Navigation({ path, onNavigate, mobile }: { path: string; onNavigate?: () => void; mobile?: boolean }) {
  const emailActive = path === '/subscribers' || path === '/email' || path.startsWith('/email/');

  function follow(event: MouseEvent<HTMLAnchorElement>, to: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigateTo(to);
    onNavigate?.();
  }

  function renderLink({ name, label, icon: Icon }: { name: string; label: string; icon?: typeof House }) {
    const to = navPaths[name];
    const active = path === to
      || (name === 'Email Templates' && path.startsWith('/email/templates/'))
      || (name === 'Bookings' && path.startsWith('/bookings/'))
      || (path === '/settings/google' && name === (api.isTherapistOrganization() ? 'Team settings' : 'Bookings'));

    return (
      <a key={name} href={to} onClick={event => follow(event, to)} className="portal-nav-link" aria-current={active ? 'page' : undefined}>
        {Icon && <Icon size={18} aria-hidden="true" />}
        {label}
      </a>
    );
  }

  return (
    <>
      <div className="portal-brand">
        <a href="/" aria-label="ChaiBytes overview" onClick={event => follow(event, '/')}>
          <BrandLogo />
        </a>
        {mobile && <Dialog.Close asChild>
          <button type="button" className="portal-icon-button" aria-label="Close navigation"><X size={19} /></button>
        </Dialog.Close>}
      </div>
      <nav className="portal-nav" aria-label="Main navigation">
        <div className="portal-nav-group">
          <p>Workspace</p>
          {workspaceLinks.map(renderLink)}
        </div>
        <div className="portal-nav-group">
          <p>Communications</p>
          <Collapsible.Root key={String(emailActive)} defaultOpen={emailActive}>
            <Collapsible.Trigger className="portal-nav-link portal-nav-disclosure">
              <Mail size={18} aria-hidden="true" />
              Email
              <ChevronDown size={14} aria-hidden="true" />
            </Collapsible.Trigger>
            <Collapsible.Content>
              <div className="portal-nav-children">{emailLinks.map(renderLink)}</div>
            </Collapsible.Content>
          </Collapsible.Root>
          {publishingLinks.map(renderLink)}
        </div>
        <div className="portal-nav-group portal-nav-settings">
          {settingsLinks.map(renderLink)}
        </div>
      </nav>
    </>
  );
}

export function Layout({ path, children, onLogout }: LayoutProps) {
  const { theme, toggleTheme, setComposeOpen, setCommandPaletteOpen, setNewBlogOpen, setNewCampaignOpen, toasts, removeToast } = useChai();
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setMobileOpen(false);
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  useEffect(() => {
    if (path !== navPaths.Blogs) setNewBlogOpen(false);
    if (path !== navPaths.Subscribers) setNewCampaignOpen(false);
  }, [path, setNewBlogOpen, setNewCampaignOpen]);

  const mainRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    mainRef.current?.scrollTo(0, 0);
  }, [path]);

  const user = api.getCrmUserData();
  const initials = (user.full_name || user.email || 'Account').trim().split(/\s+/)
    .slice(0, 2).map(word => word[0]?.toUpperCase()).join('');

  return (
    <div className="portal-shell">
      <a href="#main-content" className="portal-skip-link">Skip to content</a>
      <aside className="portal-sidebar"><Navigation path={path} /></aside>

      <div className="portal-body">
        <header className="portal-topbar">
          <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
            <Dialog.Trigger asChild>
              <button type="button" className="portal-icon-button portal-mobile-trigger" aria-label="Open navigation">
                <Menu size={21} />
              </button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="portal-overlay portal-mobile-navigation" />
              <Dialog.Content data-side="left" className="portal-mobile-panel portal-mobile-navigation" aria-describedby={undefined}>
                <Dialog.Title className="sr-only">Navigation</Dialog.Title>
                <Navigation mobile path={path} onNavigate={() => setMobileOpen(false)} />
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>

          <Button type="button" hoverScale={1} onClick={() => setCommandPaletteOpen(true)} className="portal-search" aria-label="Search workspace" aria-haspopup="dialog" aria-keyshortcuts="Meta+K Control+K">
            <Search size={18} aria-hidden="true" />
            <span>Search workspace</span>
            <kbd aria-hidden="true">{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>
          </Button>

          <div className="portal-top-actions">
            <Button type="button" hoverScale={1} tapScale={0.97} className="portal-button portal-button-primary" onClick={() => setComposeOpen(true)} aria-label="Compose email">
              <MailPlus size={18} aria-hidden="true" />
              <span>Compose email</span>
            </Button>
            <DropdownMenu.Root>
              <DropdownMenu.Trigger className="portal-icon-button portal-account" aria-label="Account menu">
                <span aria-hidden="true">{initials}</span>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content className="portal-menu" align="end" sideOffset={8} collisionPadding={12}>
                  <DropdownMenu.Label className="portal-menu-label">{user.full_name || user.email || 'Account'}</DropdownMenu.Label>
                  <DropdownMenu.Item className="portal-menu-item" onSelect={() => navigateTo(navPaths.Settings)}>
                    <Settings size={16} aria-hidden="true" /> Settings
                  </DropdownMenu.Item>
                  {api.getSuperAdminStatus() !== false && (
                    <DropdownMenu.Item className="portal-menu-item" onSelect={() => navigateTo(navPaths['Super admin'])}>
                      <Shield size={16} aria-hidden="true" /> Super admin
                    </DropdownMenu.Item>
                  )}
                  <DropdownMenu.Item className="portal-menu-item" onSelect={toggleTheme}>
                    {theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
                  </DropdownMenu.Item>
                  <DropdownMenu.Separator className="portal-menu-separator" />
                  <DropdownMenu.Item className="portal-menu-item" onSelect={onLogout}>
                    <LogOut size={16} aria-hidden="true" /> Sign out
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="portal-main" ref={mainRef}>
          <div className="portal-page">{children}</div>
        </main>
      </div>

      <ComposeEmail />
      <CommandPalette />
      <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 left-4 z-50 ml-auto flex max-w-sm flex-col gap-2 sm:left-auto">
        {toasts.slice(-2).map(toast => (
          <div key={toast.id} className={`pointer-events-auto flex items-center justify-between gap-3 rounded-lg border bg-surface-app px-4 py-3 shadow-sm ${
            toast.type === 'success' ? 'border-success-app/40 text-success-app'
              : toast.type === 'error' ? 'border-danger-app/40 text-danger-app' : 'border-border-app text-text-primary'
          }`}>
            <span className="text-sm font-medium">{toast.message}</span>
            <button type="button" aria-label="Dismiss notification" onClick={() => removeToast(toast.id)} className="ml-2 rounded p-1"><X size={16} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
