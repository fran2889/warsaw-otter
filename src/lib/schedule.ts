import type { DayId, Place, ScheduleEntry } from '../types';
import { MAX_TRIP_DAYS } from './dates';

export const DEFAULT_START_TIME = '09:00';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidTime(value: string): boolean {
    return TIME_PATTERN.test(value);
}

/** Convert "HH:MM" to minutes since midnight. Throws on malformed input. */
export function timeToMinutes(time: string): number {
    if (!isValidTime(time)) {
        throw new RangeError(`Invalid time "${time}". Expected 24-hour HH:MM.`);
    }
    const [hours, minutes] = time.split(':').map(Number);
    return (hours ?? 0) * 60 + (minutes ?? 0);
}

/** Convert minutes since midnight to 24-hour "HH:MM"; wraps past midnight. */
export function minutesToTime(totalMinutes: number): string {
    const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
    const hours = Math.floor(wrapped / 60);
    const minutes = wrapped % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function entryStartMinutes(entry: ScheduleEntry): number {
    return timeToMinutes(entry.time);
}

export function entryEndMinutes(entry: ScheduleEntry, place: Place): number {
    return entryStartMinutes(entry) + place.durationMin;
}

export function formatTimeRange(entry: ScheduleEntry, place: Place): string {
    const end = entryEndMinutes(entry, place);
    const nextDay = end >= 1440 ? ' (+1 day)' : '';
    return `${entry.time}–${minutesToTime(end)}${nextDay}`;
}

/** Sort by day, then start time, then id for stable ordering. */
export function sortSchedule(entries: ScheduleEntry[]): ScheduleEntry[] {
    return [...entries].sort((a, b) => {
        if (a.day !== b.day) return a.day - b.day;
        const diff = entryStartMinutes(a) - entryStartMinutes(b);
        if (diff !== 0) return diff;
        return a.id.localeCompare(b.id);
    });
}

export function entriesForDay(entries: ScheduleEntry[], day: DayId): ScheduleEntry[] {
    return sortSchedule(entries.filter(entry => entry.day === day));
}

export interface ScheduleCandidate {
    id?: string;
    placeId: string;
    day: DayId;
    time: string;
}

/**
 * Returns stops on the same day whose time window overlaps the candidate.
 * An existing entry with the candidate's id is ignored (it is being edited).
 */
export function findConflicts(
    entries: ScheduleEntry[],
    candidate: ScheduleCandidate,
    placesById: Record<string, Place>
): ScheduleEntry[] {
    const candidatePlace = placesById[candidate.placeId];
    if (!candidatePlace || !isValidTime(candidate.time)) return [];
    const candidateStart = timeToMinutes(candidate.time);
    const candidateEnd = candidateStart + candidatePlace.durationMin;

    return entries.filter(entry => {
        if (entry.day !== candidate.day) return false;
        if (candidate.id && entry.id === candidate.id) return false;
        const place = placesById[entry.placeId];
        if (!place || !isValidTime(entry.time)) return false;
        const start = timeToMinutes(entry.time);
        const end = start + place.durationMin;
        return candidateStart < end && start < candidateEnd;
    });
}

/** Suggest the next free-feeling slot on a day: after the last stop, rounded to 15 minutes. */
export function getSuggestedTime(
    entries: ScheduleEntry[],
    day: DayId,
    placesById: Record<string, Place>,
    ignoreId?: string
): string {
    const dayEntries = entriesForDay(entries, day).filter(entry => entry.id !== ignoreId);
    if (dayEntries.length === 0) return DEFAULT_START_TIME;

    const latestEnd = Math.max(
        ...dayEntries.map(entry => {
            const place = placesById[entry.placeId];
            return place ? entryEndMinutes(entry, place) : entryStartMinutes(entry);
        })
    );
    const nextSlot = Math.ceil((latestEnd + 15) / 15) * 15;
    const earliest = timeToMinutes(DEFAULT_START_TIME);
    const latest = 21 * 60;
    return minutesToTime(Math.min(Math.max(nextSlot, earliest), latest));
}

/** Ids of entries on a day that overlap at least one other stop. */
export function findOverlappingEntryIds(
    entries: ScheduleEntry[],
    day: DayId,
    placesById: Record<string, Place>
): Set<string> {
    const dayEntries = entriesForDay(entries, day).filter(entry => Boolean(placesById[entry.placeId]));
    const overlapping = new Set<string>();

    for (let i = 0; i < dayEntries.length; i += 1) {
        const a = dayEntries[i];
        if (!a) continue;
        const aPlace = placesById[a.placeId];
        if (!aPlace) continue;
        const aStart = entryStartMinutes(a);
        const aEnd = aStart + aPlace.durationMin;

        for (let j = i + 1; j < dayEntries.length; j += 1) {
            const b = dayEntries[j];
            if (!b) continue;
            const bPlace = placesById[b.placeId];
            if (!bPlace) continue;
            const bStart = entryStartMinutes(b);
            if (bStart >= aEnd) break;
            const bEnd = bStart + bPlace.durationMin;
            if (bStart < aEnd && aStart < bEnd) {
                overlapping.add(a.id);
                overlapping.add(b.id);
            }
        }
    }

    return overlapping;
}

export function nextEntryId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `entry-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Validate schedule data coming from localStorage.
 * Returns null when the value is not a usable schedule at all.
 */
export function sanitizeSchedule(value: unknown, placesById: Record<string, Place>): ScheduleEntry[] | null {
    if (!Array.isArray(value)) return null;
    const seenIds = new Set<string>();
    const seenPlaces = new Set<string>();
    const cleaned: ScheduleEntry[] = [];

    for (const item of value) {
        if (typeof item !== 'object' || item === null) continue;
        const candidate = item as Partial<ScheduleEntry>;
        if (typeof candidate.id !== 'string' || typeof candidate.placeId !== 'string') continue;
        if (
            typeof candidate.day !== 'number' ||
            !Number.isInteger(candidate.day) ||
            candidate.day < 1 ||
            candidate.day > MAX_TRIP_DAYS
        ) {
            continue;
        }
        if (typeof candidate.time !== 'string' || !isValidTime(candidate.time)) continue;
        if (!placesById[candidate.placeId]) continue;
        if (seenIds.has(candidate.id) || seenPlaces.has(candidate.placeId)) continue;

        seenIds.add(candidate.id);
        seenPlaces.add(candidate.placeId);
        cleaned.push({
            id: candidate.id,
            placeId: candidate.placeId,
            day: candidate.day,
            time: candidate.time,
        });
    }

    return cleaned;
}

export function sanitizeFavourites(value: unknown, placesById: Record<string, Place>): string[] | null {
    if (!Array.isArray(value)) return null;
    const seen = new Set<string>();
    const cleaned: string[] = [];
    for (const item of value) {
        if (typeof item === 'string' && placesById[item] && !seen.has(item)) {
            seen.add(item);
            cleaned.push(item);
        }
    }
    return cleaned;
}

/** True when the user's schedule still matches a city's curated starting plan (ignoring ids/order). */
export function isCuratedPlan(entries: ScheduleEntry[], defaultSchedule: ScheduleEntry[]): boolean {
    if (entries.length !== defaultSchedule.length) return false;
    const signature = (list: ScheduleEntry[]) =>
        list
            .map(entry => `${entry.placeId}|${entry.day}|${entry.time}`)
            .sort()
            .join(';');
    return signature(entries) === signature(defaultSchedule);
}
