import { describe, expect, it } from 'vitest';

import { EUROPEAN_AIRPORTS } from '../data/airports';
import { getAirportByIata, popularAirports, searchAirports } from './airportSearch';

describe('European airport dataset', () => {
    it('contains a compact, unique and valid list of IATA airports', () => {
        expect(EUROPEAN_AIRPORTS.length).toBeGreaterThanOrEqual(500);
        expect(EUROPEAN_AIRPORTS.length).toBeLessThanOrEqual(800);

        const codes = new Set<string>();
        for (const [iata, name, city, country, large] of EUROPEAN_AIRPORTS) {
            expect(iata, name).toMatch(/^[A-Z]{3}$/);
            expect(codes.has(iata), `duplicate ${iata}`).toBe(false);
            codes.add(iata);
            expect(name.trim()).not.toBe('');
            expect(city.trim()).not.toBe('');
            expect(country.trim()).not.toBe('');
            expect([0, 1]).toContain(large);
        }
    });

    it('includes Warsaw Chopin, Warsaw Modlin and common European destinations', () => {
        expect(getAirportByIata('WAW')).toMatchObject({
            name: 'Warsaw Chopin Airport',
            country: 'Poland',
            label: 'Warsaw Chopin Airport (WAW)',
        });
        expect(getAirportByIata('wmi')).toMatchObject({
            name: 'Warsaw Modlin Airport',
            country: 'Poland',
        });
        expect(getAirportByIata('LHR')?.name).toBe('London Heathrow Airport');
        expect(getAirportByIata('IST')?.country).toBe('Turkey');
        expect(getAirportByIata('LCA')?.country).toBe('Cyprus');
        expect(getAirportByIata('ZZZ')).toBeUndefined();
    });
});

describe('airport autocomplete search', () => {
    it('shows a short popular list for an empty query', () => {
        const popular = popularAirports();
        expect(popular).toHaveLength(8);
        expect(popular[0]?.iata).toBe('LHR');
        expect(popular.every(airport => airport.label.endsWith(`(${airport.iata})`))).toBe(true);
        expect(searchAirports('  ')).toHaveLength(8);
        expect(searchAirports('', 3)).toHaveLength(3);
    });

    it('prioritises exact IATA codes', () => {
        expect(searchAirports('LHR')[0]?.iata).toBe('LHR');
        expect(searchAirports('lhr')[0]?.name).toBe('London Heathrow Airport');
        expect(searchAirports('waw')[0]?.name).toBe('Warsaw Chopin Airport');
        expect(searchAirports('WMI')[0]?.name).toBe('Warsaw Modlin Airport');
    });

    it('finds Polish cities without requiring diacritics', () => {
        const warsaw = searchAirports('warsaw');
        expect(warsaw[0]?.iata).toBe('WAW');
        expect(warsaw[1]?.iata).toBe('WMI');

        expect(searchAirports('gdansk')[0]?.iata).toBe('GDN');
        expect(searchAirports('krakow')[0]?.iata).toBe('KRK');

        const poland = searchAirports('poland', 10).map(airport => airport.iata);
        expect(poland).toEqual(expect.arrayContaining(['WAW', 'WMI', 'KRK', 'GDN']));
    });

    it('ranks major London airports first for a city query', () => {
        const london = searchAirports('london').map(airport => airport.iata);
        expect(london[0]).toBe('LHR');
        expect(london).toEqual(expect.arrayContaining(['LGW', 'STN', 'LTN']));
        expect(searchAirports('london', 3)).toHaveLength(3);
    });

    it('returns no suggestions for unknown text so manual entry can continue', () => {
        expect(searchAirports('zzzz nowhere')).toEqual([]);
        expect(searchAirports('london heathrow airport (lhr)')).toEqual([]);
        expect(searchAirports('(LHR)')[0]?.iata).toBe('LHR');
    });
});
