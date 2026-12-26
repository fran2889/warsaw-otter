import { describe, expect, it } from 'vitest';

import { warsaw } from '../cities/warsaw';
import { DEFAULT_EXCHANGE_RATE } from './currency';
import { matchesPlaceSearch } from './placeSearch';

const blikle = warsaw.placesById['blikle']!;
const lazienki = warsaw.placesById['lazienki']!;

describe('matchesPlaceSearch', () => {
    it('matches diacritic-insensitively across place fields', () => {
        expect(matchesPlaceSearch(blikle, 'paczki', 'PLN', DEFAULT_EXCHANGE_RATE)).toBe(true);
        expect(matchesPlaceSearch(lazienki, 'lazienki', 'PLN', DEFAULT_EXCHANGE_RATE)).toBe(true);
    });

    it('matches category labels and prices in the displayed currency', () => {
        expect(matchesPlaceSearch(blikle, 'food & drink', 'PLN', DEFAULT_EXCHANGE_RATE)).toBe(true);
        expect(matchesPlaceSearch(blikle, '€2.70', 'EUR', DEFAULT_EXCHANGE_RATE)).toBe(true);
        expect(matchesPlaceSearch(blikle, '€2.70', 'PLN', DEFAULT_EXCHANGE_RATE)).toBe(false);
    });

    it('treats blank queries as matching every place', () => {
        expect(matchesPlaceSearch(blikle, '', 'PLN', DEFAULT_EXCHANGE_RATE)).toBe(true);
        expect(matchesPlaceSearch(blikle, '   ', 'PLN', DEFAULT_EXCHANGE_RATE)).toBe(true);
    });
});
