import { describe, expect, it } from 'vitest';

import {
    addDays,
    dayForDate,
    daysBetweenInclusive,
    formatDayDate,
    formatDayDateLong,
    formatDayReference,
    formatFlightDate,
    formatTripDateRange,
    formatTripLength,
    getDayDate,
    getDayIds,
    isValidIsoDate,
    listDatesBetween,
    sanitizeTripDates,
    weekdayOf,
} from './dates';

describe('date helpers', () => {
    it('validates real ISO calendar dates', () => {
        expect(isValidIsoDate('2027-01-06')).toBe(true);
        expect(isValidIsoDate('2028-02-29')).toBe(true);
        expect(isValidIsoDate('2027-02-29')).toBe(false);
        expect(isValidIsoDate('06-01-2027')).toBe(false);
        expect(isValidIsoDate('2027-1-6')).toBe(false);
    });

    it('adds days in UTC and counts inclusive ranges', () => {
        expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
        expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
        expect(addDays('2027-01-02', -1)).toBe('2027-01-01');
        expect(daysBetweenInclusive('2027-01-04', '2027-01-06')).toBe(3);
        expect(daysBetweenInclusive('2027-01-04', '2027-01-04')).toBe(1);
        expect(daysBetweenInclusive('2027-01-06', '2027-01-04')).toBe(0);
        expect(listDatesBetween('2027-01-04', '2027-01-06')).toEqual(['2027-01-04', '2027-01-05', '2027-01-06']);
    });

    it('formats weekdays and trip ranges without timezone drift', () => {
        expect(weekdayOf('2027-01-06')).toBe('wed');
        expect(formatDayDate('2027-01-06')).toBe('Wed 6 Jan');
        expect(formatDayDateLong('2027-01-06')).toBe('Wednesday 6 January 2027');
        expect(formatFlightDate('2027-01-06')).toBe('Wed 6 Jan 2027');
        expect(formatTripDateRange('2027-01-04', '2027-01-09')).toBe('Mon 4 – Sat 9 Jan 2027');
        expect(formatTripDateRange('2027-01-30', '2027-02-02')).toBe('Sat 30 Jan – Tue 2 Feb 2027');
        expect(formatTripDateRange('2026-12-30', '2027-01-02')).toBe('Wed 30 Dec 2026 – Sat 2 Jan 2027');
        expect(formatTripDateRange('2027-01-06', '2027-01-06')).toBe('Wed 6 Jan 2027');
    });

    it('describes trip lengths in days and nights', () => {
        expect(formatTripLength({ startDate: '2027-01-04', endDate: '2027-01-09' })).toBe('6 days · 5 nights');
        expect(formatTripLength({ startDate: '2027-01-04', endDate: '2027-01-05' })).toBe('2 days · 1 night');
        expect(formatTripLength({ startDate: '2027-01-04', endDate: '2027-01-04' })).toBe('1 day · 0 nights');
    });

    it('sanitises stored trip dates', () => {
        expect(sanitizeTripDates({ startDate: '2027-01-04', endDate: '2027-01-09' })).toEqual({
            startDate: '2027-01-04',
            endDate: '2027-01-09',
        });
        expect(sanitizeTripDates({ startDate: '2027-01-09', endDate: '2027-01-04' })).toBeNull();
        expect(sanitizeTripDates({ startDate: '2027-01-01', endDate: '2027-03-01' })).toBeNull();
        expect(sanitizeTripDates({ startDate: 'nope', endDate: '2027-01-09' })).toBeNull();
        expect(sanitizeTripDates(null)).toBeNull();
    });

    it('derives day ids, calendar dates and references from a trip range', () => {
        const trip = { startDate: '2027-01-04', endDate: '2027-01-06' };
        expect(getDayIds(trip)).toEqual([1, 2, 3]);
        expect(getDayIds(null, [{ day: 1 }, { day: 4 }])).toEqual([1, 2, 3, 4]);
        expect(getDayIds(null)).toEqual([1, 2]);
        expect(getDayDate(trip, 1)).toBe('2027-01-04');
        expect(getDayDate(trip, 3)).toBe('2027-01-06');
        expect(getDayDate(trip, 4)).toBeNull();
        expect(getDayDate(null, 1)).toBeNull();
        expect(dayForDate(trip, '2027-01-05')).toBe(2);
        expect(dayForDate(trip, '2027-01-08')).toBeNull();
        expect(formatDayReference(2, trip)).toBe('Tue 5 Jan');
        expect(formatDayReference(2, null)).toBe('Day 2');
    });
});
