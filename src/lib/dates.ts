import type { TripDates, Weekday } from '../types';

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Maximum trip length accepted by the date picker and sanitiser. */
export const MAX_TRIP_DAYS = 31;

export const WEEKDAY_SHORT: Record<Weekday, string> = {
    sun: 'Sun',
    mon: 'Mon',
    tue: 'Tue',
    wed: 'Wed',
    thu: 'Thu',
    fri: 'Fri',
    sat: 'Sat',
};

export const WEEKDAY_LONG: Record<Weekday, string> = {
    sun: 'Sunday',
    mon: 'Monday',
    tue: 'Tuesday',
    wed: 'Wednesday',
    thu: 'Thursday',
    fri: 'Friday',
    sat: 'Saturday',
};

const WEEKDAYS_BY_INDEX: Weekday[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export function isValidIsoDate(value: string): boolean {
    if (!ISO_DATE_PATTERN.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function isValidFlightDate(value: string): boolean {
    return isValidIsoDate(value);
}

function dateParts(value: string): { year: number; month: number; day: number } {
    const [year, month, day] = value.split('-').map(Number);
    return { year: year ?? 1970, month: month ?? 1, day: day ?? 1 };
}

function utcDate(value: string): Date {
    const { year, month, day } = dateParts(value);
    return new Date(Date.UTC(year, month - 1, day, 12));
}

/** Shift an ISO date by whole days in UTC so DST never changes the result. */
export function addDays(value: string, amount: number): string {
    const { year, month, day } = dateParts(value);
    const shifted = new Date(Date.UTC(year, month - 1, day + amount, 12));
    return shifted.toISOString().slice(0, 10);
}

/** Number of calendar days from start to end, both ends inclusive. */
export function daysBetweenInclusive(start: string, end: string): number {
    if (!isValidIsoDate(start) || !isValidIsoDate(end)) return 0;
    const startUtc = Date.parse(`${start}T12:00:00Z`);
    const endUtc = Date.parse(`${end}T12:00:00Z`);
    if (endUtc < startUtc) return 0;
    return Math.round((endUtc - startUtc) / 86_400_000) + 1;
}

export function listDatesBetween(start: string, end: string): string[] {
    const count = daysBetweenInclusive(start, end);
    if (count === 0) return [];
    return Array.from({ length: count }, (_, index) => addDays(start, index));
}

export function weekdayOf(date: string): Weekday {
    const index = utcDate(date).getUTCDay();
    return WEEKDAYS_BY_INDEX[index] ?? 'mon';
}

function formatParts(date: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormatPart[] {
    return new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).formatToParts(utcDate(date));
}

function part(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
    return parts.find(item => item.type === type)?.value ?? '';
}

/** "Sat 5 Jan" — short date for schedule labels and column headings. */
export function formatDayDate(date: string): string {
    if (!isValidIsoDate(date)) return date;
    const parts = formatParts(date, { weekday: 'short', day: 'numeric', month: 'short' });
    return `${part(parts, 'weekday')} ${part(parts, 'day')} ${part(parts, 'month')}`;
}

/** "Saturday 5 January 2027" — long date for warnings and accessible labels. */
export function formatDayDateLong(date: string): string {
    if (!isValidIsoDate(date)) return date;
    const parts = formatParts(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    return `${part(parts, 'weekday')} ${part(parts, 'day')} ${part(parts, 'month')} ${part(parts, 'year')}`;
}

/** "2027-01-06" → "Wed 6 Jan 2027" (UTC, so the calendar date never shifts). */
export function formatFlightDate(date: string): string {
    if (!isValidIsoDate(date)) return date;
    const parts = formatParts(date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    return `${part(parts, 'weekday')} ${part(parts, 'day')} ${part(parts, 'month')} ${part(parts, 'year')}`;
}

/** Concise display for a date range, e.g. "Sat 20 – Tue 23 Dec 2026". */
export function formatTripDateRange(start: string, end: string): string {
    if (!isValidIsoDate(start) || !isValidIsoDate(end)) return '';
    if (start === end) return formatFlightDate(start);

    const startParts = dateParts(start);
    const endParts = dateParts(end);
    if (startParts.year === endParts.year && startParts.month === endParts.month) {
        const month = part(formatParts(end, { month: 'short' }), 'month');
        return `${WEEKDAY_SHORT[weekdayOf(start)]} ${startParts.day} – ${WEEKDAY_SHORT[weekdayOf(end)]} ${endParts.day} ${month} ${endParts.year}`;
    }
    if (startParts.year === endParts.year) {
        return `${formatDayDate(start)} – ${formatDayDate(end)} ${endParts.year}`;
    }
    return `${formatDayDate(start)} ${startParts.year} – ${formatDayDate(end)} ${endParts.year}`;
}

export function formatTripLength(tripDates: TripDates): string {
    const days = daysBetweenInclusive(tripDates.startDate, tripDates.endDate);
    if (days === 0) return '';
    const nights = Math.max(0, days - 1);
    return `${days} ${days === 1 ? 'day' : 'days'} · ${nights} ${nights === 1 ? 'night' : 'nights'}`;
}

export function isValidTripDates(dates: TripDates): boolean {
    if (!isValidIsoDate(dates.startDate) || !isValidIsoDate(dates.endDate)) return false;
    const days = daysBetweenInclusive(dates.startDate, dates.endDate);
    return days >= 1 && days <= MAX_TRIP_DAYS;
}

/** Validate trip dates from localStorage. Returns null for missing or invalid values. */
export function sanitizeTripDates(value: unknown): TripDates | null {
    if (typeof value !== 'object' || value === null) return null;
    const candidate = value as Partial<TripDates>;
    if (typeof candidate.startDate !== 'string' || typeof candidate.endDate !== 'string') return null;
    const dates: TripDates = {
        startDate: candidate.startDate,
        endDate: candidate.endDate,
    };
    return isValidTripDates(dates) ? dates : null;
}

/**
 * Day numbers shown for a trip: the inclusive date range when dates are set,
 * otherwise the curated two-day fallback (extended if saved stops use more days).
 */
export function getDayIds(
    tripDates: TripDates | null,
    entries: Array<{ day: number }> = [],
    fallbackDays = 2
): number[] {
    if (tripDates && isValidTripDates(tripDates)) {
        return Array.from(
            { length: daysBetweenInclusive(tripDates.startDate, tripDates.endDate) },
            (_, index) => index + 1
        );
    }
    const highestEntryDay = entries.reduce((max, entry) => Math.max(max, entry.day), 0);
    const count = Math.max(fallbackDays, highestEntryDay);
    return Array.from({ length: count }, (_, index) => index + 1);
}

/** Calendar date for a 1-based trip day, or null when dates are not set. */
export function getDayDate(tripDates: TripDates | null, day: number): string | null {
    if (!tripDates || !isValidTripDates(tripDates) || day < 1) return null;
    const dayCount = daysBetweenInclusive(tripDates.startDate, tripDates.endDate);
    if (day > dayCount) return null;
    return addDays(tripDates.startDate, day - 1);
}

/** "Sat 5 Jan" with dates, otherwise "Day 1". */
export function formatDayReference(day: number, tripDates: TripDates | null): string {
    const date = getDayDate(tripDates, day);
    return date ? formatDayDate(date) : `Day ${day}`;
}

/** Day index for a date inside the trip, or null when the date is outside the range. */
export function dayForDate(tripDates: TripDates | null, date: string): number | null {
    if (!tripDates || !isValidTripDates(tripDates) || !isValidIsoDate(date)) return null;
    if (date < tripDates.startDate || date > tripDates.endDate) return null;
    return daysBetweenInclusive(tripDates.startDate, date);
}
