import { describe, expect, it } from 'vitest';

import { CATEGORY_ORDER } from '../lib/categories';
import { defineCity } from './defineCity';
import { CITY_REGISTRY, DEFAULT_CITY_ID, isKnownCityId } from './registry';

describe('city registry', () => {
    it('has unique ids and a registered default city', () => {
        const ids = CITY_REGISTRY.map(entry => entry.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(ids).toContain(DEFAULT_CITY_ID);
        expect(isKnownCityId(DEFAULT_CITY_ID)).toBe(true);
        expect(isKnownCityId('atlantis')).toBe(false);
    });

    it.each(CITY_REGISTRY)('loads a valid city pack for $id', async entry => {
        const city = await entry.load();

        expect(city.id).toBe(entry.id);
        expect(city.name).toBe(entry.name);
        expect(city.country).toBe(entry.country);
        expect(city.name.trim()).not.toBe('');
        expect(city.copy.tagline.trim()).not.toBe('');
        expect(city.heroArt).toBeTypeOf('function');

        const placeIds = city.places.map(place => place.id);
        expect(new Set(placeIds).size).toBe(placeIds.length);
        expect(Object.keys(city.placesById).sort()).toEqual([...placeIds].sort());

        for (const place of city.places) {
            expect(CATEGORY_ORDER).toContain(place.category);
            expect(place.lat).toBeGreaterThanOrEqual(city.map.bounds.south);
            expect(place.lat).toBeLessThanOrEqual(city.map.bounds.north);
            expect(place.lng).toBeGreaterThanOrEqual(city.map.bounds.west);
            expect(place.lng).toBeLessThanOrEqual(city.map.bounds.east);
        }

        for (const stop of city.defaultSchedule) {
            expect(city.placesById[stop.placeId], `${entry.id} schedule stop ${stop.placeId}`).toBeDefined();
        }
        for (const ideaId of city.optionalIdeas) {
            expect(city.placesById[ideaId], `${entry.id} optional idea ${ideaId}`).toBeDefined();
        }
        expect(city.defaultDayCount).toBeGreaterThanOrEqual(2);
        expect(city.getDayMeta(1).label).toBe('Day 1');
        expect(city.getDayMeta(99).label).toBe('Day 99');

        expect(city.essentials.tickets.length).toBeGreaterThan(0);
        expect(city.essentials.freeDays.length).toBeGreaterThan(0);
        expect(city.essentials.gettingAround.length).toBeGreaterThan(0);
        expect(city.essentials.arrivals.length).toBeGreaterThan(0);
        expect(city.essentials.phrases.length).toBeGreaterThan(0);
        expect(city.essentials.touristInfo.length).toBeGreaterThan(0);
        expect(city.essentials.sources.length).toBeGreaterThan(0);
        expect(city.copy.planNotes.freeWins.length).toBeGreaterThan(0);

        const airportCodes = city.airports.map(airport => airport.code);
        expect(new Set(airportCodes).size).toBe(airportCodes.length);
    });

    it('rejects a pack whose schedule points at a missing place', () => {
        expect(() =>
            defineCity({
                id: 'broken',
                name: 'Broken',
                country: 'Nowhere',
                map: {
                    center: [0, 0],
                    zoom: 12,
                    minZoom: 10,
                    bounds: { north: 1, south: -1, east: 1, west: -1 },
                },
                currency: { code: 'PLN', symbol: 'zł' },
                heroArt: () => null,
                heroArtAlt: 'Nothing',
                places: [],
                dayMeta: {},
                defaultSchedule: [{ id: 'seed', placeId: 'missing', day: 1, time: '09:00' }],
                optionalIdeas: [],
                airports: [],
                essentials: {
                    tickets: [],
                    freeDays: [],
                    gettingAround: [],
                    arrivals: [],
                    phrases: [],
                    touristInfo: [],
                    sources: [],
                },
                copy: {
                    tagline: '',
                    footer: '',
                    heroLede: '',
                    shapeLede: '',
                    extraDaysKicker: '',
                    shortlistLede: '',
                    hotelTip: '',
                    hotelSearchPlaceholder: '',
                    hotelQuickSearches: [],
                    planNotes: { freeWins: [], closedTraps: [] },
                    essentials: {
                        title: '',
                        lede: '',
                        gettingAroundLede: '',
                        ticketsLede: '',
                        ticketsCaption: '',
                        ticketsCallout: '',
                        arrivalsHeading: '',
                        freeDaysLede: '',
                        closureTraps: '',
                        phrasesLede: '',
                        sourcesCheckedOn: '',
                        sourcesNote: '',
                    },
                },
            })
        ).toThrow(/unknown place id "missing"/);
    });
});
