/**
 * A public calendar's coming events, from its iCal feed (a club's Google
 * Calendar, lib/club-sites.ts). Recurring events, their exceptions and time
 * zones are read with ical.js (Mozilla's, as in Thunderbird).
 */
import ICAL from "ical.js";

type Time = InstanceType<typeof ICAL.Time>;
type Event = InstanceType<typeof ICAL.Event>;

export type CalendarEvent = {
  title: string;
  /** For a timed event, the start as an ISO time; for an all-day one, its first day (YYYY-MM-DD). */
  start: string;
  /** The end, likewise; an all-day event's last day (not the day after, as iCal has it). */
  end: string | null;
  allDay: boolean;
  location: string | null;
};

/** Occurrences of one recurring event looked through, at most: a weekly one from long ago stops here. */
const MAX_STEPS = 2000;

const dayOf = (time: Time) => `${time.year}-${String(time.month).padStart(2, "0")}-${String(time.day).padStart(2, "0")}`;

function toEvent(title: string, location: string | null, start: Time, end: Time | null): CalendarEvent {
  if (start.isDate) {
    // iCal's end of an all-day event is the day after its last.
    const last = end ? end.clone() : null;
    if (last) last.adjust(-1, 0, 0, 0);
    return { title, start: dayOf(start), end: last && last.compare(start) > 0 ? dayOf(last) : null, allDay: true, location };
  }
  return { title, start: start.toJSDate().toISOString(), end: end ? end.toJSDate().toISOString() : null, allDay: false, location };
}

/** The events that end on or after `from` and start before `from` + `days`, earliest first, at most `max`. */
export function upcomingEvents(ics: string, from: Date, days: number, max = 50): CalendarEvent[] {
  const root = new ICAL.Component(ICAL.parse(ics));
  for (const zone of root.getAllSubcomponents("vtimezone")) ICAL.TimezoneService.register(zone);
  const until = new Date(from.getTime() + days * 86_400_000);
  const events: CalendarEvent[] = [];
  const components = root.getAllSubcomponents("vevent");
  const exceptions = components.filter((component) => component.hasProperty("recurrence-id"));

  // An all-day event lasts until midnight after its last day (the server's midnight: hours off at most).
  const inRange = (start: Time, end: Time | null) => {
    const startsAt = start.toJSDate();
    const endsAt = end ? end.toJSDate() : start.isDate ? new Date(startsAt.getTime() + 86_400_000) : startsAt;
    return startsAt < until && endsAt >= from;
  };

  for (const component of components) {
    if (component.hasProperty("recurrence-id")) continue;
    const event = new ICAL.Event(component);
    const uid = component.getFirstPropertyValue("uid");
    for (const exception of exceptions) if (exception.getFirstPropertyValue("uid") === uid) event.relateException(exception);
    const cancelled = (item: Event) => String(item.component.getFirstPropertyValue("status") ?? "").toUpperCase() === "CANCELLED";

    if (!event.isRecurring()) {
      if (!cancelled(event) && inRange(event.startDate, event.endDate)) events.push(toEvent(event.summary || "", event.location || null, event.startDate, event.endDate));
      continue;
    }
    const steps = event.iterator();
    for (let step = 0, next = steps.next(); next && step < MAX_STEPS; step++, next = steps.next()) {
      if (next.toJSDate() >= until) break;
      const occurrence = event.getOccurrenceDetails(next);
      if (cancelled(occurrence.item) || !inRange(occurrence.startDate, occurrence.endDate)) continue;
      events.push(toEvent(occurrence.item.summary || event.summary || "", occurrence.item.location || null, occurrence.startDate, occurrence.endDate));
    }
  }
  return events.sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title, "nb")).slice(0, max);
}

/**
 * The coming events of a calendar, fetched again at most every hour (Next's
 * data cache, shared by every visitor); null when the feed can't be read.
 */
export async function fetchUpcomingEvents(url: string, days = 120): Promise<CalendarEvent[] | null> {
  try {
    const response = await fetch(url, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return upcomingEvents(await response.text(), new Date(), days);
  } catch (error) {
    console.error("Calendar: could not read", url, error);
    return null;
  }
}
