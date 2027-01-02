/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { describe, expect, it } from 'vitest';

import { warsaw } from '../cities/warsaw';
import type { Flight } from '../types';
import { formatFlightDate } from './dates';
import {
    defaultFlightDate,
    flightDateTripNote,
    formatFlightRoute,
    formatFlightTimes,
    getAirport,
    getFlightPlanDate,
    nextFlightId,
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

    it('places incoming flights on their arrival day and rolls overnight arrivals forward', () => {
        expect(
            getFlightPlanDate({
                ...incoming,
                date: '2027-01-06',
                departureTime: '23:10',
                arrivalTime: '05:35',
            })
        ).toBe('2027-01-07');
        expect(
            getFlightPlanDate({
                ...incoming,
                date: '2027-01-06',
                departureTime: '13:10',
                arrivalTime: '16:35',
            })
        ).toBe('2027-01-06');
        expect(
            getFlightPlanDate({
                ...incoming,
                date: '2027-01-06',
                departureTime: '13:10',
                arrivalTime: '13:10',
            })
        ).toBe('2027-01-06');
        expect(
            getFlightPlanDate({
                direction: 'incoming',
                date: '2027-01-06',
                departureTime: '23:10',
            })
        ).toBe('2027-01-06');
        // Month, year and leap-day rollovers use UTC-safe date arithmetic.
        expect(
            getFlightPlanDate({
                ...incoming,
                date: '2027-01-31',
                departureTime: '22:40',
                arrivalTime: '05:55',
            })
        ).toBe('2027-02-01');
        expect(
            getFlightPlanDate({
                ...incoming,
                date: '2027-12-31',
                departureTime: '22:40',
                arrivalTime: '05:55',
            })
        ).toBe('2028-01-01');
        expect(
            getFlightPlanDate({
                ...incoming,
                date: '2028-02-28',
                departureTime: '22:40',
                arrivalTime: '05:55',
            })
        ).toBe('2028-02-29');
        // Outgoing flights stay on their departure date even with an overnight arrival time.
        expect(
            getFlightPlanDate({
                ...outgoing,
                date: '2027-01-31',
                departureTime: '22:40',
                arrivalTime: '05:55',
            })
        ).toBe('2027-01-31');
    });
});

describe('flight trip-date guidance', () => {
    const trip = { startDate: '2027-01-04', endDate: '2027-01-08' };

    it('defaults new flight dates from the trip range', () => {
        expect(defaultFlightDate('incoming', trip)).toBe('2027-01-04');
        expect(defaultFlightDate('outgoing', trip)).toBe('2027-01-08');
        expect(defaultFlightDate('incoming', null)).toBe('');
        expect(defaultFlightDate('outgoing', { startDate: '2027-01-08', endDate: '2027-01-04' })).toBe('');
    });

    it('warns gently when a flight falls outside the trip dates', () => {
        expect(flightDateTripNote('outgoing', '2027-01-03', trip)).toEqual({
            status: 'warning',
            message: 'This date is outside your trip dates (Mon 4 – Fri 8 Jan 2027). You can still save the flight.',
        });
        expect(flightDateTripNote('incoming', '2027-01-09', trip)?.status).toBe('warning');
        expect(flightDateTripNote('incoming', '2027-01-04', trip)).toEqual({
            status: 'aligned',
            message: 'Matches your trip start date (Mon 4 – Fri 8 Jan 2027) — arrival day.',
        });
        expect(flightDateTripNote('outgoing', '2027-01-08', trip)).toEqual({
            status: 'aligned',
            message: 'Matches your trip end date (Mon 4 – Fri 8 Jan 2027) — departure day.',
        });
        expect(flightDateTripNote('outgoing', '2027-01-04', trip)).toEqual({
            status: 'aligned',
            message: 'Matches your trip start date (Mon 4 – Fri 8 Jan 2027).',
        });
        expect(flightDateTripNote('incoming', '2027-01-06', trip)).toEqual({
            status: 'inside',
            message: 'Falls within your trip dates (Mon 4 – Fri 8 Jan 2027).',
        });
        const singleDay = { startDate: '2027-01-04', endDate: '2027-01-04' };
        expect(flightDateTripNote('incoming', '2027-01-04', singleDay)).toEqual({
            status: 'aligned',
            message: 'Matches your trip start date (Mon 4 Jan 2027) — arrival day.',
        });
        expect(flightDateTripNote('outgoing', '2027-01-04', singleDay)).toEqual({
            status: 'aligned',
            message: 'Matches your trip end date (Mon 4 Jan 2027) — departure day.',
        });
        expect(flightDateTripNote('incoming', '2027-01-06', null)).toBeNull();
        expect(flightDateTripNote('incoming', 'not-a-date', trip)).toBeNull();
    });
});

describe('flight storage helpers', () => {
    it('generates unique flight ids', () => {
        const first = nextFlightId();
        const second = nextFlightId();
        expect(first).not.toBe('');
        expect(first).not.toBe(second);
    });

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
        expect(suggestTripDatesFromFlights([{ ...incoming, id: 'bad', date: 'not-a-date' }])).toBeNull();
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

    it('picks the earliest arrival and latest departure among multiple flights', () => {
        const earlyIncoming = { ...incoming, id: 'in-early', date: '2027-01-02' };
        const lateIncoming = { ...incoming, id: 'in-late', date: '2027-01-08' };
        const earlyOutgoing = { ...outgoing, id: 'out-early', date: '2027-01-05' };
        const lateOutgoing = { ...outgoing, id: 'out-late', date: '2027-01-12' };

        expect(suggestTripDatesFromFlights([lateIncoming, earlyOutgoing, earlyIncoming, lateOutgoing])).toEqual({
            startDate: '2027-01-02',
            endDate: '2027-01-12',
        });
        expect(suggestTripDatesFromFlights([lateIncoming, earlyIncoming])).toEqual({
            startDate: '2027-01-02',
            endDate: '2027-01-08',
        });
        expect(suggestTripDatesFromFlights([lateOutgoing, earlyOutgoing])).toEqual({
            startDate: '2027-01-05',
            endDate: '2027-01-12',
        });
    });

    it('uses the overnight arrival day when suggesting trip dates', () => {
        const overnightIncoming = {
            ...incoming,
            id: 'in-overnight',
            date: '2027-01-31',
            departureTime: '22:40',
            arrivalTime: '05:55',
        };
        const outgoingAfter = { ...outgoing, id: 'out-after', date: '2027-02-04' };

        expect(suggestTripDatesFromFlights([overnightIncoming])).toEqual({
            startDate: '2027-02-01',
            endDate: '2027-02-01',
        });
        expect(suggestTripDatesFromFlights([overnightIncoming, outgoingAfter])).toEqual({
            startDate: '2027-02-01',
            endDate: '2027-02-04',
        });
        expect(suggestTripDatesFromFlights([overnightIncoming, { ...outgoing, date: '2027-01-31' }])).toBeNull();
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
