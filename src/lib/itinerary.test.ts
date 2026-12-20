import { describe, expect, it } from 'vitest';

import { warsaw } from '../cities/warsaw';

const DEFAULT_SCHEDULE = warsaw.defaultSchedule;
const PLACES_BY_ID = warsaw.placesById;
import type { Hotel } from '../types';
import { formatKm, getLeg, haversineKm } from './geo';
import { distanceFromHotel, summarizeDay, summarizePlan } from './itinerary';

const OLD_TOWN_HOTEL: Hotel = {
    name: 'Hotel Bristol',
    address: 'Krakowskie Przedmieście 42/44, Warszawa',
    lat: 52.2419,
    lng: 21.0155,
};

const LAZIENKI_HOTEL: Hotel = {
    name: 'Park hotel',
    address: 'Near Łazienki',
    lat: 52.2095,
    lng: 21.036,
};

describe('geo helpers', () => {
    it('returns zero distance for identical points and realistic city distances', () => {
        expect(haversineKm({ lat: 52.25, lng: 21.01 }, { lat: 52.25, lng: 21.01 })).toBe(0);
        const oldTownToLazienki = haversineKm({ lat: 52.2499, lng: 21.0114 }, { lat: 52.2147, lng: 21.0352 });
        expect(oldTownToLazienki).toBeGreaterThan(3.5);
        expect(oldTownToLazienki).toBeLessThan(4.5);
    });

    it('classifies legs as walkable only up to 2 km straight-line', () => {
        const shortLeg = getLeg(OLD_TOWN_HOTEL, { lat: 52.2499, lng: 21.0114 });
        expect(shortLeg.walkable).toBe(true);
        expect(shortLeg.routeKm).toBeGreaterThan(shortLeg.straightKm);
        expect(shortLeg.minutes).toBeGreaterThan(0);

        const longLeg = getLeg({ lat: 52.2147, lng: 21.0352 }, { lat: 52.22859, lng: 21.00864 });
        expect(longLeg.straightKm).toBeGreaterThan(2);
        expect(longLeg.walkable).toBe(false);
    });

    it('formats metres and kilometres', () => {
        expect(formatKm(0.456)).toBe('456 m');
        expect(formatKm(1.6)).toBe('1.6 km');
    });
});

describe('plan summaries', () => {
    it('summarises the curated 12-stop starter plan', () => {
        const summary = summarizePlan(DEFAULT_SCHEDULE, PLACES_BY_ID, null);

        expect(summary.stopCount).toBe(12);
        expect(summary.freeAlwaysCount).toBe(4);
        expect(summary.freeDayCount).toBe(3);
        expect(summary.tipCount).toBe(1);
        expect(summary.minCost).toBe(85);
        expect(summary.maxCost).toBe(274);

        expect(summary.perDay[1]!.stopCount).toBe(5);
        expect(summary.perDay[2]!.stopCount).toBe(7);
        expect(summary.perDay[1]!.transitHops).toBe(1);
        expect(summary.perDay[2]!.transitHops).toBe(2);
        expect(summary.perDay[1]!.walkKm).toBeCloseTo(5.34, 1);
        expect(summary.perDay[2]!.walkKm).toBeCloseTo(4.39, 1);
        expect(summary.walkKm).toBeCloseTo(9.73, 1);
        expect(summary.walkKm).toBeLessThan(9.8);
        expect(summary.walkMin).toBeGreaterThan(90);
    });

    it('adds door-to-door hotel legs when the hotel is close', () => {
        const withoutHotel = summarizePlan(DEFAULT_SCHEDULE, PLACES_BY_ID, null);
        const withHotel = summarizePlan(DEFAULT_SCHEDULE, PLACES_BY_ID, OLD_TOWN_HOTEL);

        expect(withHotel.perDay[1]!.startLeg?.walkable).toBe(true);
        expect(withHotel.perDay[1]!.endLeg?.walkable).toBe(true);
        expect(withHotel.perDay[2]!.startLeg?.walkable).toBe(true);
        expect(withHotel.perDay[2]!.endLeg?.walkable).toBe(true);
        expect(withHotel.walkKm).toBeGreaterThan(withoutHotel.walkKm + 3);
        expect(withHotel.stopCount).toBe(withoutHotel.stopCount);
        expect(withHotel.minCost).toBe(withoutHotel.minCost);
    });

    it('keeps far hotel legs out of the walking total but still reports them', () => {
        const withFarHotel = summarizePlan(DEFAULT_SCHEDULE, PLACES_BY_ID, LAZIENKI_HOTEL);
        const withoutHotel = summarizePlan(DEFAULT_SCHEDULE, PLACES_BY_ID, null);

        expect(withFarHotel.perDay[1]!.startLeg?.walkable).toBe(false);
        expect(withFarHotel.perDay[1]!.endLeg?.walkable).toBe(false);
        expect(withFarHotel.walkKm).toBeCloseTo(withoutHotel.walkKm, 5);
    });

    it('handles empty days and missing places gracefully', () => {
        const empty = summarizePlan([], PLACES_BY_ID, OLD_TOWN_HOTEL);
        expect(empty.stopCount).toBe(0);
        expect(empty.minCost).toBe(0);
        expect(empty.walkKm).toBe(0);
        expect(empty.perDay[1]!.startLeg).toBeNull();

        const broken = summarizePlan(
            [{ id: 'ghost', placeId: 'does-not-exist', day: 1, time: '10:00' }],
            PLACES_BY_ID,
            null
        );
        expect(broken.stopCount).toBe(0);
        expect(summarizeDay([], 2, PLACES_BY_ID, null).walkMin).toBe(0);
    });

    it('summarises extra days for longer trips', () => {
        const entries = [
            ...DEFAULT_SCHEDULE,
            { id: 'extra-1', placeId: 'wilanow-palace', day: 3, time: '09:00' },
            { id: 'extra-2', placeId: 'uprising-museum', day: 4, time: '10:00' },
        ];
        const summary = summarizePlan(entries, PLACES_BY_ID, OLD_TOWN_HOTEL, [1, 2, 3, 4]);

        expect(summary.stopCount).toBe(14);
        expect(summary.perDay[3]!.stopCount).toBe(1);
        expect(summary.perDay[4]!.stopCount).toBe(1);
        expect(summary.perDay[3]!.minCost).toBe(0);
        expect(summary.perDay[4]!.minCost).toBe(35);
    });

    it('describes distance from a hotel for cards and detail views', () => {
        expect(distanceFromHotel(null, PLACES_BY_ID['royal-castle']!)).toBeNull();
        const near = distanceFromHotel(OLD_TOWN_HOTEL, PLACES_BY_ID['royal-castle']!);
        expect(near?.walkable).toBe(true);
        expect(near?.km).toBeLessThan(1);

        const far = distanceFromHotel(OLD_TOWN_HOTEL, PLACES_BY_ID['lazienki']!);
        expect(far?.walkable).toBe(false);
        expect(far?.km).toBeGreaterThan(2);
    });
});
