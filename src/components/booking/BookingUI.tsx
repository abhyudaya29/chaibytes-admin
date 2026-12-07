import { useEffect, useRef } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { navigateTo } from '../../utils/navigation';

export function BookingLink({ to, children, className, current }: { to: string; children: ReactNode; className?: string; current?: boolean }) {
  function follow(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    navigateTo(to);
  }
  return <a href={to} aria-current={current ? "page" : undefined} onClick={follow} className={className}>{children}</a>;
}

export function BookingError({ children, retry }: { children: ReactNode; retry?: () => void }) {
  return <div className="booking-error" role="alert">
    <p>{children}</p>
    {retry && <button type="button" className="booking-button" onClick={retry}>Try again</button>}
  </div>;
}

export function BookingSkeleton({ label }: { label: string }) {
  return <div role="status" className="booking-skeleton" aria-label={label}><span /><span /><span /></div>;
}

export function BookingDialog({ title, children, busy, onClose }: {
  title: string; children: ReactNode; busy: boolean; onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    const previousFocus = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, []);

  return <dialog ref={ref} className="booking-ui booking-dialog" aria-label={title} onCancel={event => {
    event.preventDefault();
    if (!busy) onClose();
  }}>
    <h2>{title}</h2>
    {children}
  </dialog>;
}
