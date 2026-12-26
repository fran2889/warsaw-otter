import { describe, expect, it } from 'vitest';

import { warsaw } from '../cities/warsaw';
import type { ExploreFilters } from '../types';
import { DEFAULT_EXCHANGE_RATE } from './currency';
import {
    countActiveFilters,
    DEFAULT_EXPLORE_FILTERS,
    filterPlaces,
    matchesPlaceQuery,
    type PlaceFilterContext,
} from './placeFilters';

const context: PlaceFilterContext = {
    favouriteIds: new Set(['royal-castle']),
    currency: 'PLN',
    exchangeRate: DEFAULT_EXCHANGE_RATE,
};

function filters(patch: Partial<ExploreFilters> = {}): ExploreFilters {
    return { ...DEFAULT_EXPLORE_FILTERS, ...patch };
}

describe('shared place filters', () => {
    it('matches queries without requiring Polish diacritics', () => {
        const paczki = warsaw.places.find(place => place.id === 'blikle');
        const lazienki = warsaw.places.find(place => place.id === 'lazienki');
        expect(paczki).toBeDefined();
        expect(lazienki).toBeDefined();
        expect(paczki && matchesPlaceQuery(paczki, 'paczki', context)).toBe(true);
        expect(lazienki && matchesPlaceQuery(lazienki, 'lazienki', context)).toBe(true);
        expect(lazienki && matchesPlaceQuery(lazienki, 'ŁAZIENKI', context)).toBe(true);
        expect(lazienki && matchesPlaceQuery(lazienki, 'royal castle', context)).toBe(false);
        expect(lazienki && matchesPlaceQuery(lazienki, '   ', context)).toBe(true);
    });

    it('combines category, free, favourites and search filters', () => {
        const paczki = filterPlaces(warsaw.places, filters({ query: 'paczki' }), context);
        expect(paczki.map(place => place.id)).toEqual(['blikle']);

        const freeOutdoors = filterPlaces(warsaw.places, filters({ category: 'outdoors', freeOnly: true }), context);
        expect(freeOutdoors).toHaveLength(6);
        expect(freeOutdoors.every(place => place.category === 'outdoors' && place.minCost === 0)).toBe(true);

        const favourites = filterPlaces(warsaw.places, filters({ favouritesOnly: true }), context);
        expect(favourites.map(place => place.id)).toEqual(['royal-castle']);

        expect(filterPlaces(warsaw.places, filters(), context)).toHaveLength(warsaw.places.length);
    });

    it('counts active filters consistently', () => {
        expect(countActiveFilters(filters())).toBe(0);
        expect(countActiveFilters(filters({ query: '  ' }))).toBe(0);
        expect(countActiveFilters(filters({ category: 'food', freeOnly: true, query: 'vegan' }))).toBe(3);
        expect(countActiveFilters(filters({ favouritesOnly: true }))).toBe(1);
    });
});
