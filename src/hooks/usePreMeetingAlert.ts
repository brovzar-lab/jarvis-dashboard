import { useEffect, useRef } from 'react';
import type { CalendarEvent } from '../services/integrations';

interface Options {
  events: CalendarEvent[];
  enabled: boolean;
  onAlert: (message: string) => Promise<void>;
}

// Fires a TTS brief 15 minutes before each calendar event.
// Tracks which event IDs have already been alerted this session.
export function usePreMeetingAlert({ events, enabled, onAlert }: Options) {
  const alertedRef = useRef<Set<string>>(new Set());
  const onAlertRef = useRef(onAlert);
  // eslint-disable-next-line react-hooks/refs
  onAlertRef.current = onAlert;

  useEffect(() => {
    if (!enabled || events.length === 0) return;

    const interval = setInterval(() => {
      const now = new Date();
      for (const event of events) {
        if (event.past) continue;
        if (alertedRef.current.has(event.id)) continue;

        // Parse the event time (formatted as "10:30 AM") — build a today Date object
        const [timePart, meridiem] = event.time.split(' ');
        const [hourStr, minuteStr] = timePart.split(':');
        let hours = parseInt(hourStr, 10);
        const minutes = parseInt(minuteStr ?? '0', 10);
        if (meridiem === 'PM' && hours !== 12) hours += 12;
        if (meridiem === 'AM' && hours === 12) hours = 0;

        const eventDate = new Date(now);
        eventDate.setHours(hours, minutes, 0, 0);

        const minsUntil = (eventDate.getTime() - now.getTime()) / 60000;

        // Alert between 14 and 16 minutes before the event
        if (minsUntil > 14 && minsUntil <= 16) {
          alertedRef.current.add(event.id);
          const durationStr = event.duration ? ` (${event.duration})` : '';
          const attendeeStr = event.attendees && event.attendees > 0 ? ` with ${event.attendees} attendees` : '';
          onAlertRef.current(
            `prep_meeting:${event.id}:${event.title}:${event.time}${durationStr}${attendeeStr}`
          );
        }
      }
    }, 60_000);

    return () => clearInterval(interval);
  }, [events, enabled]);
}
