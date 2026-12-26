import { describe, expect, it } from 'vitest';

import { warsaw } from '../cities/warsaw';
import type { Flight } from '../types';
import {
    formatFlightDate,
    formatFlightRoute,
    formatFlightTimes,
    getAirport,
    isValidFlightDate,
    sanitizeFlights,
    sortFlights,
    suggestTripDatesFromFlights,
} from './flights';

const incoming: Flight = {
    id: 'in-1',
    direction: 'incoming',
    flightNumber: 'LO 280',
    airport: 'WAW',
    city: 'London Heathrow (LHR)',
    date: '2027-01-06',
    departureTime: '13:10',
    arrivalTime: '16:35',
    notes: 'Terminal 1',
};

const outgoing: Flight = {
    id: 'out-1',
    direction: 'outgoing',
    flightNumber: 'W6 1235',
    airport: 'WMI',
    city: 'Gdańsk (GDN)',
    date: '2027-01-09',
    departureTime: '18:20',
};

describe('flight dates & formatting', () => {
    it('validates real calendar dates in YYYY-MM-DD form', () => {
        expect(isValidFlightDate('2027-01-06')).toBe(true);
        expect(isValidFlightDate('2028-02-29')).toBe(true);
        expect(isValidFlightDate('2027-02-29')).toBe(false);
        expect(isValidFlightDate('06-01-2027')).toBe(false);
        expect(isValidFlightDate('2027-1-6')).toBe(false);
    });

    it('formats dates without timezone drift and includes the weekday', () => {
        expect(formatFlightDate('2027-01-06')).toBe('Wed 6 Jan 2027');
        expect(formatFlightDate('2027-01-09')).toBe('Sat 9 Jan 2027');
        expect(formatFlightDate('2026-12-18')).toBe('Fri 18 Dec 2026');
        expect(formatFlightDate('not-a-date')).toBe('not-a-date');
    });

    it('describes routes from the traveller’s point of view', () => {
        expect(formatFlightRoute(incoming, warsaw.airports)).toBe('London Heathrow (LHR) → Warsaw Chopin Airport');
        expect(formatFlightRoute(outgoing, warsaw.airports)).toBe('Warsaw Modlin Airport → Gdańsk (GDN)');
        expect(getAirport(warsaw.airports, 'WAW')?.name).toBe('Warsaw Chopin Airport');
        expect(getAirport(warsaw.airports, 'WMI')?.name).toBe('Warsaw Modlin Airport');
    });

    it('formats departure and optional arrival times', () => {
        expect(formatFlightTimes(incoming)).toBe('Departs 13:10 · Arrives 16:35');
        expect(formatFlightTimes(outgoing)).toBe('Departs 18:20');
    });
});

describe('flight storage helpers', () => {
    it('sorts by date then departure time', () => {
        const later = { ...outgoing, id: 'later', date: '2027-01-10' };
        const earlier = { ...incoming, id: 'earlier', date: '2027-01-04' };
        expect(sortFlights([later, outgoing, earlier]).map(flight => flight.id)).toEqual(['earlier', 'out-1', 'later']);
    });

    it('suggests trip dates from earliest arrival to latest departure', () => {
        expect(suggestTripDatesFromFlights([])).toBeNull();
        expect(suggestTripDatesFromFlights([incoming])).toEqual({
            startDate: '2027-01-06',
            endDate: '2027-01-06',
        });
        expect(suggestTripDatesFromFlights([outgoing])).toEqual({
            startDate: '2027-01-09',
            endDate: '2027-01-09',
        });
        expect(suggestTripDatesFromFlights([incoming, outgoing])).toEqual({
            startDate: '2027-01-06',
            endDate: '2027-01-09',
        });
        expect(suggestTripDatesFromFlights([incoming, { ...outgoing, id: 'bad', date: 'not-a-date' }])).toEqual({
            startDate: '2027-01-06',
            endDate: '2027-01-06',
        });
        // Invalid ranges (departure before arrival or over 31 days) are not suggested.
        expect(suggestTripDatesFromFlights([{ ...incoming, date: '2027-01-10' }, outgoing])).toBeNull();
        expect(
            suggestTripDatesFromFlights([
                { ...incoming, id: 'early', date: '2027-01-01' },
                { ...outgoing, id: 'late', date: '2027-03-01' },
            ])
        ).toBeNull();
    });

    it('keeps valid flights, trims fields and drops junk or duplicates', () => {
        const cleaned = sanitizeFlights(
            [
                { ...incoming, flightNumber: '  LO 280  ', notes: '  Terminal 1  ' },
                { ...incoming, id: 'in-2' }, // duplicate place? ids differ, so kept below unless invalid
                { ...outgoing, id: 'in-1' }, // duplicate id
                { ...outgoing, id: 'bad-date', date: '2027-02-30' },
                { ...outgoing, id: 'bad-direction', direction: 'sideways' },
                { ...outgoing, id: 'bad-airport', airport: 'LHR' },
                { ...outgoing, id: 'bad-time', departureTime: '25:00' },
                { ...outgoing, id: 'no-city', city: '   ' },
                null,
                'nope',
                { ...outgoing, id: 'out-2', arrivalTime: 'not-a-time' },
            ],
            warsaw.airports
        );

        expect(cleaned).not.toBeNull();
        expect(cleaned?.map(flight => flight.id)).toEqual(['in-1', 'in-2', 'out-2']);
        expect(cleaned?.[0]).toMatchObject({ flightNumber: 'LO 280', notes: 'Terminal 1' });
        expect(cleaned?.[2]).not.toHaveProperty('arrivalTime');
        expect(sanitizeFlights({}, warsaw.airports)).toBeNull();
    });
});
