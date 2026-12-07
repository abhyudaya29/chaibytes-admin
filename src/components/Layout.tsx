import React, { useEffect, useState } from 'react';
import { useChai } from '../context/ChaiContext';
import { BrandLogo } from './BrandLogo';
import { ComposeEmail } from './ComposeEmail';
import { CommandPalette } from './CommandPalette';
import { api } from '../services/api';
import {
  Menu, Bell, Search, Sun, Moon, CalendarDays,
  PenTool, Mail, FileText, Settings, User,
  Plus, ChevronDown, CheckSquare, Layers, FolderHeart, Send, LogOut, Users, LayoutTemplate, X
} from 'lucide-react';
import { navPaths } from '../utils/navigation';

interface LayoutProps {
  children: React.ReactNode;
  onLogout: () => void;
}

export const Layout: React.FC<LayoutProps> = ({ children, onLogout }) => {
  const {
    theme,
    toggleTheme,
    setActiveNav,
    setComposeOpen,
    setNewBlogOpen,
    setNewCampaignOpen,
    setCommandPaletteOpen,
    toasts,
    removeToast
  } = useChai();

  const [isSidebarOpen, setSidebarOpen] = useState(() => window.innerWidth >= 1024);
  const [isQuickActionsOpen, setQuickActionsOpen] = useState(false);
  const [isProfileOpen, setProfileOpen] = useState(false);
  const [isNotificationsOpen, setNotificationsOpen] = useState(false);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');
    const syncSidebar = (event: MediaQueryListEvent) => setSidebarOpen(event.matches);
    const closeSidebar = (event: KeyboardEvent) => {
      if (!desktop.matches && event.key === 'Escape') setSidebarOpen(false);
    };
    desktop.addEventListener('change', syncSidebar);
    window.addEventListener('keydown', closeSidebar);
    return () => {
      desktop.removeEventListener('change', syncSidebar);
      window.removeEventListener('keydown', closeSidebar);
    };
  }, []);


  const handleNavClick = (nav: string) => {
    setActiveNav(nav);
    if (window.innerWidth < 1024) setSidebarOpen(false);
  };

  const workspaceNavItems = [
    { name: 'Dashboard', label: 'Overview', icon: Layers },
    { name: 'Contact Leads', label: 'Leads', icon: CheckSquare },
    { name: 'Bookings', label: 'Bookings', icon: CalendarDays },
    { name: 'Subscribers', label: 'Subscribers', icon: Mail },
    { name: 'Blogs', label: 'Content', icon: PenTool },
    { name: 'Clients', label: 'Clients', icon: FolderHeart },
    { name: 'Assets', label: 'Assets', icon: FileText },
  ];

  const emailNavItems = [
    { name: 'Email Overview', label: 'Overview', icon: Mail },
    { name: 'Email Templates', label: 'Templates', icon: LayoutTemplate },
    { name: 'Email Activity', label: 'Activity', icon: Send },
  ];

  const settingsNavItems = [
    { name: 'Settings', label: 'Settings', icon: Settings },
    { name: 'Integrations', label: 'Integrations', icon: Settings },
  ];

  const platformNavItems = api.getSuperAdminStatus() !== false
    ? [{ name: 'Super admin', label: 'Super admin', icon: Users }]
    : [];

  const renderNavItem = (item: { name: string; label: string; icon: React.ElementType }) => {
    const Icon = item.icon;
    const currentPath = window.location.pathname;
    const active = navPaths[item.name] === currentPath
      || (item.name === 'Email Templates' && currentPath.startsWith('/email/templates/'))
      || (item.name === 'Bookings' && (currentPath.startsWith('/bookings/') || currentPath === '/settings/google'));
    return (
      <button
        key={item.name}
        aria-current={active ? "page" : undefined}
        aria-label={item.label}
        onClick={() => handleNavClick(item.name)}
        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
          active
            ? 'bg-primary-app/10 text-primary-app font-semibold'
            : 'text-text-secondary hover:text-text-primary hover:bg-hover-app/30'
        }`}
      >
        <Icon className="w-4 h-4 shrink-0" />
        {isSidebarOpen && <span className="text-sm">{item.label}</span>}
      </button>
    );
  };

  return (
    <div className="relative flex h-dvh w-full overflow-hidden bg-bg-app text-text-primary">

      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-surface-app focus:p-3">Skip to content</a>
      {isSidebarOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-20 bg-black/45 lg:hidden"
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex flex-col justify-between overflow-y-auto border-r border-border-app bg-sidebar-app lg:sticky lg:top-0 lg:h-full lg:translate-x-0 lg:transition-transform lg:duration-300 motion-reduce:transition-none ${
          isSidebarOpen ? 'w-72 translate-x-0' : 'invisible w-72 -translate-x-full lg:visible lg:w-20'
        }`}
      >
        <div className="p-4 space-y-6">
          {/* Logo & Brand Header */}
          <div className="flex items-center gap-3 px-1">
            <button type="button" onClick={() => handleNavClick('Dashboard')} aria-label="ChaiBytes overview" className="flex items-center rounded-lg">
              <BrandLogo compact={!isSidebarOpen} />
            </button>
            <button type="button" onClick={() => setSidebarOpen(false)} aria-label="Close navigation" className="ml-auto rounded-lg p-2 text-text-secondary hover:bg-hover-app lg:hidden">
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Navigation Section */}
          <nav className="space-y-4">
            <div>
              <span className={`text-[10px] uppercase font-bold text-text-secondary/70 tracking-widest px-3 block mb-3 ${!isSidebarOpen && 'sr-only'}`}>
                Workspace
              </span>
              <div className="space-y-1.5">
                {workspaceNavItems.map(renderNavItem)}
              </div>
            </div>

            <div>
              <span className={`text-[10px] uppercase font-bold text-text-secondary/70 tracking-widest px-3 block mb-3 ${!isSidebarOpen && 'sr-only'}`}>
                Email
              </span>
              <div className="space-y-1.5">
                {emailNavItems.map(renderNavItem)}
              </div>
            </div>

            <div>
              <span className={`text-[10px] uppercase font-bold text-text-secondary/70 tracking-widest px-3 block mb-3 ${!isSidebarOpen && 'sr-only'}`}>
                Settings
              </span>
              <div className="space-y-1.5">
                {settingsNavItems.map(renderNavItem)}
              </div>
            </div>
            {platformNavItems.length > 0 && (
              <div>
                <span className={`text-[10px] uppercase font-bold text-text-secondary/70 tracking-widest px-3 block mb-3 ${!isSidebarOpen && 'sr-only'}`}>
                  Platform
                </span>
                <div className="space-y-1.5">
                  {platformNavItems.map(renderNavItem)}
                </div>
              </div>
            )}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="p-5 border-t border-border-app/60">
          <div className="flex items-center justify-between">
            {isSidebarOpen && (
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-hover-app border border-border-app flex items-center justify-center text-xs text-primary-app font-semibold">
                  <Users className="w-4 h-4" />
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-text-primary leading-tight">Admin</span>
                  <span className="text-[10px] text-text-secondary">Authenticated</span>
                </div>
              </div>
            )}
            <button
              aria-label={isSidebarOpen ? "Collapse navigation" : "Expand navigation"}
              onClick={() => setSidebarOpen(!isSidebarOpen)}
              className="p-1.5 rounded-lg hover:bg-hover-app text-text-secondary ml-auto"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Panel Content Area */}
      <div className="relative z-10 flex h-full min-h-0 min-w-0 flex-1 flex-col">
        {/* Top Header bar */}
        <header className="relative z-20 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-border-app bg-surface-app/90 px-3 backdrop-blur-md sm:gap-4 sm:px-6">
          <button type="button" aria-expanded={isSidebarOpen} onClick={() => setSidebarOpen(true)} aria-label="Open navigation" className="shrink-0 rounded-lg border border-border-app p-3 text-text-secondary hover:bg-hover-app lg:hidden">
            <Menu className="h-4 w-4" />
          </button>
          
          {/* Left search click trigger */}
          <button
            type="button"
            aria-label="Quick search"
            onClick={() => setCommandPaletteOpen(true)}
            className="flex items-center bg-hover-app/50 border border-border-app rounded-lg px-3 min-h-11 py-2 sm:w-48 lg:w-72 cursor-pointer text-text-secondary hover:border-primary-app/40 transition-all"
          >
            <Search className="w-4 h-4 sm:mr-2" />
            <span className="hidden text-xs sm:inline">Quick search</span>
            <kbd className="hidden bg-surface-app border border-border-app px-1 py-0.5 rounded text-[9px] ml-auto font-mono sm:inline">⌘K</kbd>
          </button>

          {/* Right Header Panel Actions */}
          <div className="flex items-center gap-3">
            
            {/* Quick Actions Dropdown */}
            <div className="relative">
              <button
                onClick={() => setQuickActionsOpen(!isQuickActionsOpen)}
              className="flex items-center gap-1.5 px-3 py-2 border border-border-app rounded-lg bg-surface-app text-xs font-semibold text-text-primary hover:bg-hover-app transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Quick Actions</span>
                <ChevronDown className="w-3.5 h-3.5 text-text-secondary" />
              </button>
              {isQuickActionsOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setQuickActionsOpen(false)} />
                  <div className="absolute right-0 mt-2 w-56 bg-surface-app border border-border-app rounded-lg shadow-xl z-20 py-1.5 animate-in fade-in slide-in-from-top-1 duration-150">
                    <button
                      onClick={() => {
                        setNewBlogOpen(true);
                        setQuickActionsOpen(false);
                      }}
                      className="w-full text-left px-4.5 py-2 text-xs text-text-primary hover:bg-hover-app/60 flex items-center gap-2"
                    >
                      <PenTool className="w-3.5 h-3.5 text-primary-app" />
                      <span>New Blog</span>
                    </button>
                    <button
                      onClick={() => {
                        setNewCampaignOpen(true);
                        setQuickActionsOpen(false);
                      }}
                      className="w-full text-left px-4.5 py-2 text-xs text-text-primary hover:bg-hover-app/60 flex items-center gap-2"
                    >
                      <Mail className="w-3.5 h-3.5 text-accent-app" />
                      <span>New Campaign</span>
                    </button>
                    <button
                      onClick={() => {
                        setComposeOpen(true);
                        setQuickActionsOpen(false);
                      }}
                      className="w-full text-left px-4.5 py-2 text-xs text-text-primary hover:bg-hover-app/60 flex items-center gap-2"
                    >
                      <Plus className="w-3.5 h-3.5 text-success-app" />
                      <span>Manual Email</span>
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Premium Animated Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border-app bg-surface-app hover:bg-hover-app transition-all text-xs font-semibold text-text-primary"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-500 animate-spin-slow" />
                  <span className="hidden sm:inline">Light mode</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-indigo-500" />
                  <span className="hidden sm:inline">Dark mode</span>
                </>
              )}
            </button>

            {/* Notifications panel */}
            <div className="relative">
              <button
                onClick={() => setNotificationsOpen(!isNotificationsOpen)}
                className="p-2 border border-border-app rounded-lg bg-surface-app text-text-secondary hover:text-text-primary"
              >
                <Bell className="w-4 h-4" />
              </button>
              {isNotificationsOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setNotificationsOpen(false)} />
                  <div className="absolute right-0 mt-2 w-72 bg-surface-app border border-border-app rounded-lg shadow-xl z-20 p-4 space-y-3">
                    <span className="text-[10px] uppercase font-bold text-text-secondary tracking-wider">Alerts</span>
                    <div className="space-y-2.5">
                      <div className="text-xs border-b border-border-app/40 pb-2">
                        <span className="font-semibold block">New form submission</span>
                        <span className="text-text-secondary">A lead submitted a website form.</span>
                      </div>
                      <div className="text-xs">
                        <span className="font-semibold block">Email automation</span>
                        <span className="text-text-secondary">Resend template mapping is ready.</span>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                onClick={() => setProfileOpen(!isProfileOpen)}
                className="w-9 h-9 rounded-full bg-primary-app flex items-center justify-center text-action-app font-semibold text-xs border border-border-app"
              >
                F
              </button>
              {isProfileOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setProfileOpen(false)} />
                  <div className="absolute right-0 mt-2 w-48 bg-surface-app border border-border-app rounded-lg shadow-xl z-20 py-1.5">
                    <button
                      onClick={() => {
                        setActiveNav('Settings');
                        setProfileOpen(false);
                      }}
                      className="w-full text-left px-4.5 py-2 text-xs text-text-primary hover:bg-hover-app/60 flex items-center gap-2"
                    >
                      <User className="w-3.5 h-3.5" />
                      <span>Profile</span>
                    </button>
                    <button
                      onClick={() => {
                        setActiveNav('Settings');
                        setProfileOpen(false);
                      }}
                      className="w-full text-left px-4.5 py-2 text-xs text-text-primary hover:bg-hover-app/60 flex items-center gap-2"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>Preferences</span>
                    </button>
                    <button
                      onClick={onLogout}
                      className="w-full text-left px-4.5 py-2 text-xs text-red-400 hover:bg-hover-app/60 flex items-center gap-2"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Logout</span>
                    </button>
                  </div>
                </>
              )}
            </div>

          </div>

        </header>

        {/* Main Content Area */}
        <main id="main-content" className="relative mx-auto min-h-0 w-full max-w-[1440px] flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 lg:p-6">
          {children}
        </main>
      </div>

      {/* Gmail Inbox Drawer Compose Email overlay component */}
      <ComposeEmail />

      {/* Command Palette component */}
      <CommandPalette />

      {/* Toast Notifications container */}
      <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 left-4 z-50 ml-auto flex max-w-sm flex-col gap-2 sm:left-auto">
        {toasts.slice(-2).map(toast => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center justify-between gap-3 rounded-lg border bg-surface-app px-4 py-3 shadow-sm ${
              toast.type === 'success'
                ? 'border-success-app/40 text-success-app'
                : toast.type === 'error'
                ? 'border-danger-app/40 text-danger-app'
                : 'border-border-app text-text-primary'
            }`}
          >
            <span className="text-xs font-semibold">{toast.message}</span>
            <button type="button" aria-label="Dismiss notification" onClick={() => removeToast(toast.id)} className="ml-2 rounded p-1"><X size={16} /></button>
          </div>
        ))}
      </div>
    </div>
  );
};
