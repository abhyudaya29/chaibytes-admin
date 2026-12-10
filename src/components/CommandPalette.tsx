import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Dialog } from '@animate-ui/react/primitives/radix-ui/dialog';
import { CalendarDays, ContactRound, FileText, FolderOpen, House, Inbox, Mail, PenLine, Plug, Search, Settings, Users, X } from 'lucide-react';
import { useChai } from '../context/ChaiContext';

const destinations = [
  { name: 'Dashboard', label: 'Overview', icon: House },
  { name: 'Contact Leads', label: 'Leads', icon: Inbox },
  { name: 'Bookings', label: 'Bookings', icon: CalendarDays },
  { name: 'Clients', label: 'Clients', icon: ContactRound },
  { name: 'Team settings', label: 'Teams', keywords: 'team settings members therapists invitations', icon: Users },
  { name: 'Blogs', label: 'Content', keywords: 'articles blog publishing', icon: PenLine },
  { name: 'Assets', label: 'Assets', icon: FolderOpen },
  { name: 'Email Overview', label: 'Email overview', icon: Mail },
  { name: 'Subscribers', label: 'Subscribers', icon: Mail },
  { name: 'Email Templates', label: 'Email templates', icon: FileText },
  { name: 'Email Activity', label: 'Delivery activity', icon: Mail },
  { name: 'Settings', label: 'Settings', icon: Settings },
  { name: 'Integrations', label: 'Integrations', icon: Plug },
];

export function CommandPalette() {
  const { isCommandPaletteOpen, setCommandPaletteOpen, setActiveNav, setComposeOpen, setNewCampaignOpen, setNewBlogOpen } = useChai();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const listId = useId();

  useEffect(() => {
    function shortcut(event: globalThis.KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      setCommandPaletteOpen(!isCommandPaletteOpen);
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [isCommandPaletteOpen, setCommandPaletteOpen]);

  const query = search.trim().toLowerCase();
  const items = [
    ...destinations.map(item => ({ ...item, action: () => setActiveNav(item.name) })),
    { name: 'compose', label: 'Compose email', keywords: 'send email', icon: Mail, action: () => setComposeOpen(true) },
    { name: 'new-article', label: 'Create article', keywords: 'draft blog', icon: PenLine, action: () => {
      setActiveNav('Blogs');
      setNewBlogOpen(true);
    } },
    { name: 'new-campaign', label: 'Create campaign', keywords: 'draft newsletter', icon: Mail, action: () => {
      setActiveNav('Subscribers');
      setNewCampaignOpen(true);
    } },
  ].filter(item => `${item.label} ${item.keywords ?? ''}`.toLowerCase().includes(query));

  const optionId = (index: number) => `${listId}-${index}`;

  function select(index: number) {
    const item = items[index];
    if (!item) return;
    setCommandPaletteOpen(false);
    item.action();
  }

  function handleKeys(event: KeyboardEvent<HTMLInputElement>) {
    if (!items.length) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      select(selected);
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const offset = event.key === 'ArrowDown' ? 1 : -1;
      const next = (selected + offset + items.length) % items.length;
      setSelected(next);
      document.getElementById(optionId(next))?.scrollIntoView({ block: 'nearest' });
    }
  }

  return (
    <Dialog.Root open={isCommandPaletteOpen} onOpenChange={setCommandPaletteOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="portal-overlay" />
        <Dialog.Content
          className="portal-command"
          aria-describedby={undefined}
          onOpenAutoFocus={event => {
            event.preventDefault();
            previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
            setSearch('');
            setSelected(0);
            input.current?.focus();
          }}
          onCloseAutoFocus={event => {
            event.preventDefault();
            previousFocus.current?.focus();
          }}
        >
          <Dialog.Title className="sr-only">Search workspace</Dialog.Title>
          <div className="portal-command-input">
            <Search size={20} aria-hidden="true" />
            <input
              ref={input}
              role="combobox"
              aria-label="Search pages and actions"
              aria-expanded={items.length > 0}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={items[selected] ? optionId(selected) : undefined}
              placeholder="Search pages and actions"
              value={search}
              onChange={event => { setSearch(event.target.value); setSelected(0); }}
              onKeyDown={handleKeys}
            />
            <Dialog.Close asChild>
              <button type="button" className="portal-icon-button" aria-label="Close search"><X size={18} /></button>
            </Dialog.Close>
          </div>
          <ul id={listId} role="listbox" aria-label="Search results" className="portal-command-results" hidden={items.length === 0}>
            {items.map(({ name, label, icon: Icon }, index) => (
              <li id={optionId(index)} key={name} role="option" aria-selected={index === selected} onClick={() => select(index)}>
                <Icon size={18} aria-hidden="true" />
                {label}
              </li>
            ))}
          </ul>
          {!items.length && <p className="portal-command-empty" role="status">No matches. Try another search.</p>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
