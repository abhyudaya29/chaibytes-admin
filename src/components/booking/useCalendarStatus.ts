import { useEffect, useState } from 'react';
import { api } from '../../services/api';
import type { GoogleCalendarStatus } from '../../services/api';
import { bookingError } from '../../utils/booking';

export function useCalendarStatus() {
  const [calendar, setCalendar] = useState<GoogleCalendarStatus | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    api.getGoogleCalendarStatus().then(status => {
      if (active) setCalendar(status);
    }).catch(reason => {
      if (active) setError(bookingError(reason, 'Could not check Google Calendar.'));
    });
    return () => { active = false; };
  }, [attempt]);

  return { calendar, setCalendar, error, retry: () => { setError(''); setCalendar(null); setAttempt(value => value + 1); } };
}
