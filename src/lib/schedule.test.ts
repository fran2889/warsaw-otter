import { describe, expect, it } from 'vitest';

import { warsaw } from '../cities/warsaw';

const DEFAULT_SCHEDULE = warsaw.defaultSchedule;
const PLACES_BY_ID = warsaw.placesById;
import type { ScheduleEntry } from '../types';
import { normalizeSearchText } from './format';
import {
    entriesForDay,
    findConflicts,
    findNextFreeTime,
    findOverlappingEntryIds,
    formatTimeRange,
    getSuggestedDay,
    getSuggestedSlot,
    getSuggestedTime,
    isValidTime,
    minutesToTime,
    sanitizeFavourites,
    sanitizeSchedule,
    sortSchedule,
    timeToMinutes,
} from './schedule';

describe('time helpers', () => {
    it('validates and converts 24-hour times', () => {
        expect(isValidTime('09:00')).toBe(true);
        expect(isValidTime('23:59')).toBe(true);
        expect(isValidTime('24:00')).toBe(false);
        expect(isValidTime('9:00')).toBe(false);
        expect(isValidTime('')).toBe(false);
        expect(timeToMinutes('09:30')).toBe(570);
        expect(() => timeToMinutes('25:10')).toThrow(RangeError);
        expect(minutesToTime(0)).toBe('00:00');
        expect(minutesToTime(570)).toBe('09:30');
        expect(minutesToTime(1440 + 75)).toBe('01:15');
        expect(minutesToTime(-30)).toBe('23:30');
    });

    it('formats ranges and marks ranges that cross midnight', () => {
        const castle = { id: 'x', placeId: 'royal-castle', day: 1 as const, time: '13:30' };
        expect(formatTimeRange(castle, PLACES_BY_ID['royal-castle']!)).toBe('13:30–15:00');
        const lateNeon = { id: 'y', placeId: 'neon-museum', day: 2 as const, time: '23:30' };
        expect(formatTimeRange(lateNeon, PLACES_BY_ID['neon-museum']!)).toBe('23:30–00:15 (+1 day)');
    });
});

describe('sorting & conflicts', () => {
    it('sorts by day, then start time, then id', () => {
        const entries: ScheduleEntry[] = [
            { id: 'b', placeId: 'neon-museum', day: 2, time: '10:00' },
            { id: 'a', placeId: 'blikle', day: 2, time: '10:00' },
            { id: 'c', placeId: 'walks', day: 1, time: '09:00' },
        ];
        expect(sortSchedule(entries).map(entry => entry.id)).toEqual(['c', 'a', 'b']);
        expect(entriesForDay(entries, 2).map(entry => entry.id)).toEqual(['a', 'b']);
    });

    it('detects real overlaps but allows touching time slots', () => {
        const entries: ScheduleEntry[] = [
            { id: 'castle', placeId: 'royal-castle', day: 1, time: '13:30' }, // ends 15:00
            { id: 'museum', placeId: 'museum-of-warsaw', day: 1, time: '15:30' }, // ends 16:45
        ];

        expect(
            findConflicts(entries, { placeId: 'barbican', day: 1, time: '13:45' }, PLACES_BY_ID).map(e => e.id)
        ).toEqual(['castle']);
        // 15:00–15:30 slots exactly between the castle (ends 15:00) and museum (starts 15:30).
        expect(findConflicts(entries, { placeId: 'barbican', day: 1, time: '15:00' }, PLACES_BY_ID)).toEqual([]);
        expect(
            findConflicts(entries, { placeId: 'barbican', day: 1, time: '15:15' }, PLACES_BY_ID).map(e => e.id)
        ).toEqual(['museum']);
        expect(findConflicts(entries, { placeId: 'barbican', day: 2, time: '13:45' }, PLACES_BY_ID)).toEqual([]);

        // Editing the castle itself should not conflict with its own old slot.
        expect(
            findConflicts(entries, { id: 'castle', placeId: 'royal-castle', day: 1, time: '13:45' }, PLACES_BY_ID)
        ).toEqual([]);
    });

    it('finds every entry that overlaps another stop on the same day', () => {
        const entries: ScheduleEntry[] = [
            { id: 'lunch', placeId: 'wegetarianski-bar-mleczny', day: 1, time: '12:00' }, // 12:00–12:45
            { id: 'castle', placeId: 'royal-castle', day: 1, time: '13:30' }, // 13:30–15:00
            { id: 'museum', placeId: 'museum-of-warsaw', day: 1, time: '14:00' }, // 14:00–15:15
            { id: 'walks', placeId: 'walks', day: 2, time: '09:00' },
        ];
        const overlapping = findOverlappingEntryIds(entries, 1, PLACES_BY_ID);
        expect([...overlapping].sort()).toEqual(['castle', 'museum']);
        expect(findOverlappingEntryIds(DEFAULT_SCHEDULE, 1, PLACES_BY_ID).size).toBe(0);
        expect(findOverlappingEntryIds(DEFAULT_SCHEDULE, 2, PLACES_BY_ID).size).toBe(0);
    });

    it('suggests the next slot after the last stop, or 09:00 for an empty day', () => {
        expect(getSuggestedTime([], 1, PLACES_BY_ID)).toBe('09:00');
        // Day 1 starter plan ends with the Vistula walk at 19:15 → 19:30.
        expect(getSuggestedTime(DEFAULT_SCHEDULE, 1, PLACES_BY_ID)).toBe('19:30');
        // Day 2 starter plan ends with Neon Museum at 17:45 → 18:00.
        expect(getSuggestedTime(DEFAULT_SCHEDULE, 2, PLACES_BY_ID)).toBe('18:00');
        // Editing the last Day 1 stop ignores its own duration: POLIN ends 17:30 → 17:45.
        expect(getSuggestedTime(DEFAULT_SCHEDULE, 1, PLACES_BY_ID, 'seed-d1-vistula')).toBe('17:45');
    });
});

describe('suggested slots', () => {
    const tripDates = { startDate: '2027-01-04', endDate: '2027-01-06' };

    it('picks the least-loaded day, or a matching fixed event date', () => {
        const barbican = PLACES_BY_ID['barbican']!;
        const gurudev = PLACES_BY_ID['gurudev-masterclass']!;

        expect(getSuggestedDay(DEFAULT_SCHEDULE, null, barbican)).toBe(1);
        expect(getSuggestedDay(DEFAULT_SCHEDULE, null, barbican, 3)).toBe(3);

        // Fill day 3 so day 1 is the least loaded; the fixed event date still wins.
        const loadedDay3 = [
            ...DEFAULT_SCHEDULE,
            ...Array.from({ length: 10 }, (_, index) => ({
                id: `extra-${index}`,
                placeId: 'barbican',
                day: 3,
                time: '09:00',
            })),
        ];
        expect(getSuggestedDay(loadedDay3, tripDates, gurudev)).toBe(3);

        // A fixed date outside the trip falls back to the least-loaded day.
        expect(getSuggestedDay(DEFAULT_SCHEDULE, { startDate: '2027-01-04', endDate: '2027-01-05' }, gurudev)).toBe(1);
        // Without trip dates there is no fixed-date match to use.
        expect(getSuggestedDay(DEFAULT_SCHEDULE, null, gurudev)).toBe(1);
    });

    it('combines the suggested day with the preferred or next free time', () => {
        const barbican = PLACES_BY_ID['barbican']!;
        const gurudev = PLACES_BY_ID['gurudev-masterclass']!;
        const options = { placesById: PLACES_BY_ID };

        expect(getSuggestedSlot(DEFAULT_SCHEDULE, null, barbican, options)).toEqual({
            day: 1,
            time: '19:30',
        });
        expect(getSuggestedSlot(DEFAULT_SCHEDULE, tripDates, gurudev, options)).toEqual({
            day: 3,
            time: '11:00',
        });
        expect(
            getSuggestedSlot(DEFAULT_SCHEDULE, null, PLACES_BY_ID['vistula']!, {
                placesById: PLACES_BY_ID,
                ignoreId: 'seed-d1-vistula',
            })
        ).toEqual({ day: 1, time: '17:45' });
    });
});

describe('next free time', () => {
    it('advances past conflicting stops and finds a non-overlapping slot', () => {
        expect(findNextFreeTime(DEFAULT_SCHEDULE, { placeId: 'barbican', day: 1, time: '14:00' }, PLACES_BY_ID)).toBe(
            '15:00'
        );
        expect(findNextFreeTime(DEFAULT_SCHEDULE, { placeId: 'barbican', day: 1, time: '15:15' }, PLACES_BY_ID)).toBe(
            '17:30'
        );
        expect(findNextFreeTime(DEFAULT_SCHEDULE, { placeId: 'barbican', day: 1, time: '09:00' }, PLACES_BY_ID)).toBe(
            '11:30'
        );
        // No clash: keep the requested time.
        expect(findNextFreeTime(DEFAULT_SCHEDULE, { placeId: 'barbican', day: 1, time: '21:00' }, PLACES_BY_ID)).toBe(
            '21:00'
        );
    });

    it('walks past a chain of touching stops and rejects unavailable slots', () => {
        const chained: ScheduleEntry[] = [
            { id: 'a', placeId: 'kanonia', day: 2, time: '09:00' }, // ends 09:30
            { id: 'b', placeId: 'neon-museum', day: 2, time: '09:30' }, // ends 10:15
        ];
        expect(findNextFreeTime(chained, { placeId: 'barbican', day: 2, time: '09:00' }, PLACES_BY_ID)).toBe('10:15');

        // A conflict ending after midnight leaves no valid start time that day.
        const late = [{ id: 'late', placeId: 'neon-museum', day: 2, time: '23:30' }];
        expect(findNextFreeTime(late, { placeId: 'barbican', day: 2, time: '23:30' }, PLACES_BY_ID)).toBeNull();
        expect(findNextFreeTime([], { placeId: 'unknown', day: 1, time: '09:00' }, PLACES_BY_ID)).toBeNull();
        expect(findNextFreeTime([], { placeId: 'barbican', day: 1, time: '99:00' }, PLACES_BY_ID)).toBeNull();
    });
});

describe('sanitising stored data', () => {
    it('keeps valid schedule entries and drops junk or duplicates', () => {
        const stored = [
            { id: 'a', placeId: 'walks', day: 1, time: '09:00' },
            { id: 'a', placeId: 'blikle', day: 2, time: '10:00' }, // duplicate id
            { id: 'b', placeId: 'walks', day: 2, time: '10:00' }, // duplicate place
            { id: 'c', placeId: 'not-a-place', day: 1, time: '10:00' },
            { id: 'd', placeId: 'blikle', day: 3, time: '10:00' },
            { id: 'g', placeId: 'vege-kitchen', day: 0, time: '10:00' },
            { id: 'h', placeId: 'lokal-vegan-bistro', day: 32, time: '10:00' },
            { id: 'e', placeId: 'blikle', day: 2, time: '99:99' },
            null,
            'nope',
            { id: 'f', placeId: 'neon-museum', day: 2, time: '16:45' },
        ];
        expect(sanitizeSchedule(stored, PLACES_BY_ID)).toEqual([
            { id: 'a', placeId: 'walks', day: 1, time: '09:00' },
            { id: 'd', placeId: 'blikle', day: 3, time: '10:00' },
            { id: 'f', placeId: 'neon-museum', day: 2, time: '16:45' },
        ]);
        expect(sanitizeSchedule([], PLACES_BY_ID)).toEqual([]);
        expect(sanitizeSchedule({ nope: true }, PLACES_BY_ID)).toBeNull();
    });

    it('keeps only known favourite ids without duplicates', () => {
        expect(sanitizeFavourites(['walks', 'walks', 'unknown', 42, 'blikle'], PLACES_BY_ID)).toEqual([
            'walks',
            'blikle',
        ]);
        expect(sanitizeFavourites('walks', PLACES_BY_ID)).toBeNull();
    });
});

describe('search normalisation', () => {
    it('makes Polish diacritics optional', () => {
        expect(normalizeSearchText('Łazienki Królewskie')).toBe('lazienki krolewskie');
        expect(normalizeSearchText('pączki')).toBe('paczki');
        expect(normalizeSearchText('Ząbkowska')).toBe('zabkowska');
    });
});
