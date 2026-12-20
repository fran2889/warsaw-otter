import type { Place } from '../types';
import { formatDayDateLong, isValidIsoDate, WEEKDAY_LONG, weekdayOf } from './dates';

export type DateAdviceStatus = 'ok' | 'good' | 'warning' | 'closed';

export interface PlaceDateAdvice {
    status: DateAdviceStatus;
    messages: string[];
}

const EMPTY_ADVICE: PlaceDateAdvice = { status: 'ok', messages: [] };

/**
 * Check a place against a calendar date: weekday closures, date-range closures,
 * fixed-date events and free-entry weekdays. Warnings never block scheduling.
 */
export function getPlaceDateStatus(place: Place, date: string | null): PlaceDateAdvice {
    if (!date || !isValidIsoDate(date)) return EMPTY_ADVICE;

    const weekday = weekdayOf(date);

    if (place.closedRanges) {
        const range = place.closedRanges.find(item => date >= item.from && date <= item.to);
        if (range) {
            return {
                status: 'closed',
                messages: [range.note ?? `Closed on ${formatDayDateLong(date)}.`],
            };
        }
    }

    if (place.closedWeekdays?.includes(weekday)) {
        return {
            status: 'closed',
            messages: [place.closedNote ?? `Closed on ${WEEKDAY_LONG[weekday]}s.`],
        };
    }

    const messages: string[] = [];

    if (place.eventIsoDate && date !== place.eventIsoDate) {
        messages.push(
            `Fixed date is ${place.eventDate ?? formatDayDateLong(place.eventIsoDate)} — not ${formatDayDateLong(date)}.`
        );
        return { status: 'warning', messages };
    }

    if (place.freeWeekdays?.includes(weekday)) {
        messages.push(`Free entry on ${WEEKDAY_LONG[weekday]}s — good fit.`);
        return { status: 'good', messages };
    }

    return EMPTY_ADVICE;
}
