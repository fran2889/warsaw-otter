import type { Currency, ExchangeRate, ExploreFilters, Place } from '../types';
import { CATEGORY_LABELS } from './categories';
import { convertMoneyText } from './currency';
import { normalizeSearchText } from './format';

export const DEFAULT_EXPLORE_FILTERS: ExploreFilters = {
    category: 'all',
    freeOnly: false,
    favouritesOnly: false,
    query: '',
};

export interface PlaceFilterContext {
    favouriteIds: ReadonlySet<string>;
    currency: Currency;
    exchangeRate: ExchangeRate;
}

function searchHaystack(place: Place, currency: Currency, exchangeRate: ExchangeRate): string {
    return normalizeSearchText(
        [
            place.name,
            place.area,
            place.summary,
            place.why,
            place.tip,
            place.tags.join(' '),
            place.address,
            place.hours,
            place.eventDate ?? '',
            place.eventSchedule?.map(slot => `${slot.time} ${slot.label}`).join(' ') ?? '',
            CATEGORY_LABELS[place.category],
            place.costLabel,
            convertMoneyText(place.costLabel, currency, exchangeRate),
        ].join(' ')
    );
}

/** Diacritic-insensitive search shared by the Explore and Map views. */
export function matchesPlaceQuery(place: Place, query: string, context: Omit<PlaceFilterContext, 'favouriteIds'>) {
    const normalized = normalizeSearchText(query.trim());
    if (!normalized) return true;
    return searchHaystack(place, context.currency, context.exchangeRate).includes(normalized);
}

export function filterPlaces(places: readonly Place[], filters: ExploreFilters, context: PlaceFilterContext): Place[] {
    return places.filter(place => {
        if (filters.category !== 'all' && place.category !== filters.category) return false;
        if (filters.freeOnly && place.minCost !== 0) return false;
        if (filters.favouritesOnly && !context.favouriteIds.has(place.id)) return false;
        return matchesPlaceQuery(place, filters.query, context);
    });
}

export function countActiveFilters(filters: ExploreFilters): number {
    return (
        (filters.category !== 'all' ? 1 : 0) +
        (filters.freeOnly ? 1 : 0) +
        (filters.favouritesOnly ? 1 : 0) +
        (filters.query.trim() ? 1 : 0)
    );
}
