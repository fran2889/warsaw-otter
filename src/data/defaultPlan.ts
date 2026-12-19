import type { ScheduleEntry } from '../types';

/**
 * A curated, realistic two-day starting itinerary.
 * Users can edit, move or clear every stop; the app stores their version locally.
 * Day 1 and Day 2 are not tied to calendar weekdays, so several starter stops
 * (Royal Castle, POLIN, Fotoplastikon, Łazienki buildings) can fall on closure
 * days — the Plan page warns users to check the calendar and swap stops.
 */
export const DEFAULT_SCHEDULE: ScheduleEntry[] = [
    // Day 1 — Old Town, properly
    { id: 'seed-d1-walk', placeId: 'walks', day: 1, time: '09:00' },
    { id: 'seed-d1-bar-mleczny', placeId: 'wegetarianski-bar-mleczny', day: 1, time: '12:00' },
    { id: 'seed-d1-castle', placeId: 'royal-castle', day: 1, time: '13:30' },
    { id: 'seed-d1-polin', placeId: 'polin', day: 1, time: '15:30' },
    { id: 'seed-d1-vistula', placeId: 'vistula', day: 1, time: '18:30' },

    // Day 2 — Gardens, skyline & neon
    { id: 'seed-d2-kanonia', placeId: 'kanonia', day: 2, time: '09:00' },
    { id: 'seed-d2-saxon', placeId: 'saxon-garden', day: 2, time: '09:50' },
    { id: 'seed-d2-palace', placeId: 'palace-of-culture', day: 2, time: '11:00' },
    { id: 'seed-d2-blikle', placeId: 'blikle', day: 2, time: '12:20' },
    { id: 'seed-d2-lazienki', placeId: 'lazienki', day: 2, time: '13:40' },
    { id: 'seed-d2-fotoplastikon', placeId: 'fotoplastikon', day: 2, time: '16:10' },
    { id: 'seed-d2-neon', placeId: 'neon-museum', day: 2, time: '17:00' },
];

/** True when the user's schedule still matches the curated starting plan (ignoring ids/order). */
export function isCuratedPlan(entries: ScheduleEntry[]): boolean {
    if (entries.length !== DEFAULT_SCHEDULE.length) return false;
    const signature = (list: ScheduleEntry[]) =>
        list
            .map(entry => `${entry.placeId}|${entry.day}|${entry.time}`)
            .sort()
            .join(';');
    return signature(entries) === signature(DEFAULT_SCHEDULE);
}
