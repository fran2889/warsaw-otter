/**
 * SPDX-FileCopyrightText: 2027 Fran
 * SPDX-License-Identifier: GPL-3.0-only
 */

import { describe, expect, it } from 'vitest';

import { CATEGORY_ORDER } from '../lib/categories';
import { defineCity } from './defineCity';
import { CITY_REGISTRY, DEFAULT_CITY_ID, isKnownCityId } from './registry';
import { warsaw } from './warsaw';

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
        const recommendedDays = [...new Set(city.defaultSchedule.map(item => item.day))].sort((a, b) => a - b);
        expect(recommendedDays).toEqual(recommendedDays.map((_, index) => index + 1));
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

    it('rejects a recommended plan whose days do not start at Day 1', () => {
        expect(() =>
            defineCity({
                ...warsaw,
                defaultSchedule: [{ id: 'seed', placeId: 'walks', day: 2, time: '09:00' }],
            })
        ).toThrow(/contiguous starting at Day 1/);
    });

    it('pins Warsaw share codes so existing links stay valid', () => {
        expect(warsaw.shareCodes).toEqual({
            'old-town-market': 0,
            'royal-castle': 1,
            kanonia: 2,
            barbican: 3,
            'royal-route': 4,
            'palace-of-culture': 5,
            'highline-warsaw': 6,
            'wilanow-palace': 7,
            walks: 8,
            'orange-umbrella-old-town': 9,
            'museum-of-warsaw': 10,
            fotoplastikon: 11,
            'neon-museum': 12,
            'uprising-museum': 13,
            polin: 14,
            'national-museum': 15,
            copernicus: 16,
            'msn-museum-modern-art': 17,
            'gurudev-masterclass': 18,
            'warszawska-orkiestra-sentymentalna': 19,
            'meskie-brzmienia': 20,
            'orszak-trzech-kroli': 21,
            'wegetarianski-bar-mleczny': 22,
            blikle: 23,
            'manna-2': 24,
            'lokal-vegan-bistro': 25,
            'vege-kitchen': 26,
            'vege-miasto': 27,
            veganda: 28,
            'rau-la-vegan': 29,
            'hala-mirowska': 30,
            'nocny-market': 31,
            lazienki: 32,
            'buw-garden': 33,
            'magiczny-botaniczny': 34,
            vistula: 35,
            'poniatowka-beach': 36,
            'saxon-garden': 37,
            'krasinski-garden': 38,
            'praga-wander': 39,
        });
    });

    it('rejects missing, duplicate or out-of-range share codes', () => {
        expect(() =>
            defineCity({
                ...warsaw,
                shareCodes: Object.fromEntries(
                    Object.entries(warsaw.shareCodes).filter(([placeId]) => placeId !== 'barbican')
                ),
            })
        ).toThrow(/missing a share code/);
        expect(() =>
            defineCity({
                ...warsaw,
                shareCodes: { ...warsaw.shareCodes, barbican: warsaw.shareCodes['royal-castle'] ?? 0 },
            })
        ).toThrow(/reuses share code/);
        expect(() =>
            defineCity({
                ...warsaw,
                shareCodes: { ...warsaw.shareCodes, barbican: 256 },
            })
        ).toThrow(/integer from 0 to 255/);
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
                shareCodes: {},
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
