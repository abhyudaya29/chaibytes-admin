import { useEffect, useState } from 'react';
import type { CrmLead } from '../../services/api';
import { activeHold } from '../../utils/booking';

export function useActiveHold(lead: CrmLead) {
  const [now, setNow] = useState(() => Date.now());
  const expiry = Math.min(Date.parse(lead.booking_hold_until ?? ''), Date.parse(lead.requested_start_time ?? ''));

  useEffect(() => {
    if (!Number.isFinite(expiry)) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(0, expiry - Date.now()) + 1);
    return () => window.clearTimeout(timer);
  }, [expiry]);

  return activeHold(lead, now);
}
