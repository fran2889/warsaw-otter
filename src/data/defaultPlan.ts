import type { ScheduleEntry } from '../types';

/**
 * A curated, realistic two-day starting itinerary.
 * Users can edit, move or clear every stop; the app stores their version locally.
 * Days 1–2 are not tied to calendar weekdays: once trip dates are set they map
 * onto the first two dates, and the Plan page flags closures/free days for each
 * stop. Extra curated ideas below are for Day 3+ or any other day.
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

/**
 * Curated shortlist for longer stays. These are deliberately not in the default
 * two-day route; "Add to plan" lets the user choose any date in their trip.
 */
export const OPTIONAL_IDEAS: string[] = [
    'wilanow-palace',
    'uprising-museum',
    'copernicus',
    'museum-of-warsaw',
    'buw-garden',
    'praga-wander',
    'highline-warsaw',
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
