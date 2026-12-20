import { describe, expect, it } from 'vitest';

import { warsaw } from '../cities/warsaw';

const PLACES_BY_ID = warsaw.placesById;
import { getPlaceDateStatus } from './dateStatus';

describe('place date advice', () => {
    it('flags weekday closures and free days', () => {
        const castle = PLACES_BY_ID['royal-castle']!;
        expect(getPlaceDateStatus(castle, '2027-01-04')).toEqual({
            status: 'closed',
            messages: ['Closed on Mondays.'],
        });
        expect(getPlaceDateStatus(castle, '2027-01-06')).toEqual({
            status: 'closed',
            messages: ['Closed on Epiphany (6 January).'],
        });
        expect(getPlaceDateStatus(castle, '2027-01-07').status).toBe('ok');
    });

    it('recognises free weekdays', () => {
        const polin = PLACES_BY_ID['polin']!;
        expect(getPlaceDateStatus(polin, '2027-01-05')).toEqual({
            status: 'closed',
            messages: ['Closed on Tuesdays.'],
        });
        expect(getPlaceDateStatus(polin, '2027-01-07')).toEqual({
            status: 'good',
            messages: ['Free entry on Thursdays — good fit.'],
        });
    });

    it('uses custom closure wording and date ranges', () => {
        const lazienki = PLACES_BY_ID['lazienki']!;
        expect(getPlaceDateStatus(lazienki, '2027-01-04').messages[0]).toContain('gardens stay open');
        expect(getPlaceDateStatus(lazienki, '2027-01-08').status).toBe('good');

        const wilanow = PLACES_BY_ID['wilanow-palace']!;
        expect(getPlaceDateStatus(wilanow, '2027-01-07').status).toBe('closed');
        expect(getPlaceDateStatus(wilanow, '2027-02-04')).toEqual({
            status: 'good',
            messages: ['Free entry on Thursdays — good fit.'],
        });
    });

    it('warns when a fixed-date event is scheduled on another date', () => {
        const gurudev = PLACES_BY_ID['gurudev-masterclass']!;
        expect(getPlaceDateStatus(gurudev, '2027-01-06')).toEqual({ status: 'ok', messages: [] });
        expect(getPlaceDateStatus(gurudev, '2027-01-08')).toEqual({
            status: 'warning',
            messages: ['Fixed date is Wed 6 Jan 2027 — not Friday 8 January 2027.'],
        });
        expect(getPlaceDateStatus(gurudev, null)).toEqual({ status: 'ok', messages: [] });
    });
});
